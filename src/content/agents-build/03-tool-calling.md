---
title: Tool calling
minutes: 35
summary: Give a model tools, with names, descriptions and input schemas; write the Python functions behind them for Ọja's orders, stock and delivery fees; scope them to the customer; and run the model's tool requests safely.
---

## The problem

A customer writes at 9:40pm: *"Good evening. My order OJ205876, has it left? And how much will delivery be if I order a JBL speaker to Festac?"*

To answer, the agent must look something up: the order's status and the delivery fee. The model can't open Ọja's order book; it only produces text. **Tool calling** is how it asks your code to do things for it. This is the single most important idea in agent building: the model chooses a tool and its arguments; **your code** decides whether to run it, runs it, and hands back the result.

## The concept

### How tool calling works

![A sequence diagram: the customer asks about an order; your code sends the message and tool definitions to the model; the model returns a tool_use request for find_order; your code checks and runs it, then sends the tool_result back; the model writes the reply, which your code sends to the customer.](/images/courses/agents-build/tool-calling.svg "The model asks. Your code checks, runs and reports back.")

1. You send the conversation **plus tool definitions**.
2. Instead of text, the model may reply with a **tool_use** block: a tool name and arguments, such as `find_order(order_id="OJ205876", phone="08049870741")`. The stop reason is `tool_use`.
3. Your code checks the request, runs the matching Python function, and sends back a **tool_result**.
4. The model reads the result and either asks for another tool or writes its reply.

### A tool definition

Each tool has three parts, and the model sees all three:

```python
FIND_ORDER = {
    "name": "find_order",
    "description": (
        "Look up one of the customer's Ọja orders by its order number. "
        "Use when the customer asks about an order's status or delivery date. "
        "Returns status (pending_payment, paid, dispatched, delivered, cancelled), "
        "product, amount and expected delivery date, or not_found."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "order_id": {"type": "string", "description": "OJ followed by 6 digits, such as OJ205876"},
        },
        "required": ["order_id"],
    },
}
```

- The **name** is how the model asks for it.
- The **description** is how the model decides **when** to use it. Write it like instructions for a new staff member: what it does, when to use it, what it returns.
- The **input schema** says which arguments it takes. Notice what's **missing**: the phone number. Your code takes it from the WhatsApp message's sender, so the model can never look up someone else's order by typing a different number.

### Design rules for tools

1. **Scope tools to the customer.** Identity comes from the session (the WhatsApp number), not from the model's arguments.
2. **Return only what's needed.** find_order returns status and dates, not the customer's address or other orders.
3. **Return errors as data.** `{"error": "not_found"}` lets the model say *"I can't find that order"*; a crash leaves the customer with nothing.
4. **Keep each tool narrow.** `check_stock` and `create_order` are separate tools with separate risk levels. Reading is low risk; anything that changes something needs more care (lesson 4 and the capstone).
5. **Rules live in the tool.** The delivery fee is computed by code from the fee table, never estimated by the model.

### A live call with tools (optional)

```python norun
response = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1000,
    system=INSTRUCTIONS,
    tools=[FIND_ORDER, CHECK_STOCK, DELIVERY_FEE],
    messages=[{"role": "user", "content": "My order OJ205876, has it left?"}],
)
for block in response.content:
    if block.type == "tool_use":
        print(block.name, block.input)   # find_order {'order_id': 'OJ205876'}
```

## Example

Load the data the tools read. Phone numbers are read as text so their leading 0 survives:

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
products = pd.read_csv(base + "products.csv")
orders = pd.read_csv(base + "orders.csv", dtype={"customer_phone": str})

def find_order(order_id, phone):
    """The customer's own order, or not_found. phone comes from the WhatsApp session, never from the model."""
    row = orders[(orders["order_id"] == order_id) & (orders["customer_phone"] == phone)]
    if row.empty:
        return {"error": "not_found"}
    r = row.iloc[0]
    product = products.loc[products["sku"] == r["sku"], "name"].iloc[0]
    return {"order_id": order_id, "product": product, "quantity": int(r["quantity"]),
            "amount_ngn": int(r["amount_ngn"]), "status": r["status"],
            "eta_date": None if pd.isna(r["eta_date"]) else r["eta_date"]}

print(find_order("OJ205876", "08049870741"))
print(find_order("OJ205876", "08030000000"))
```

```text
{'order_id': 'OJ205876', 'product': 'Itel A80', 'quantity': 1, 'amount_ngn': 98000, 'status': 'dispatched', 'eta_date': '2026-11-01'}
{'error': 'not_found'}
```

The same order number with a different phone returns `not_found`, exactly like an order that doesn't exist, so the agent can't be used to discover other people's orders. Now stock and delivery fees, with the fees from Ọja's help answer FAQ01:

```python
FEES = {"Ikeja": 2500, "Ogba": 3000, "Ojodu": 3000, "Yaba": 3500, "Surulere": 3500, "Gbagada": 3500,
        "Maryland": 3500, "Festac": 3500, "Magodo": 3500, "Ketu": 3500, "Lekki": 5000,
        "Victoria Island": 5000, "Ikoyi": 5000, "Ajah": 6000, "Ikorodu": 6000}

def check_stock(product):
    hits = products[products["name"].str.lower().str.contains(product.lower(), regex=False)]
    if hits.empty:
        return {"error": "not_stocked"}
    return [{"name": r["name"], "price_ngn": int(r["price_ngn"]), "in_stock": int(r["stock"]) > 0}
            for _, r in hits.iterrows()]

def delivery_fee(area, order_value_ngn):
    if area not in FEES:
        return {"error": "area_not_served", "note": "We deliver only within Lagos."}
    return {"area": area, "fee_ngn": 0 if order_value_ngn > 300000 else FEES[area]}

print(check_stock("JBL"))
print(delivery_fee("Festac", 56000))
print(delivery_fee("Ibadan", 56000))
```

```text
[{'name': 'JBL Go 4 speaker', 'price_ngn': 56000, 'in_stock': True}]
{'area': 'Festac', 'fee_ngn': 3500}
{'error': 'area_not_served', 'note': 'We deliver only within Lagos.'}
```

`check_stock` says whether an item is in stock, not how many units, which the customer doesn't need. Finally, the dispatcher that runs a model's tool request. It's the only place tools are run, so it's where you check and log everything:

```python
TOOLS = {"find_order": find_order, "check_stock": check_stock, "delivery_fee": delivery_fee}

def run_tool(name, args, session_phone):
    if name not in TOOLS:
        return {"error": "unknown_tool"}
    try:
        if name == "find_order":
            return find_order(args["order_id"], phone=session_phone)  # identity from the session
        return TOOLS[name](**args)
    except Exception as e:
        return {"error": "tool_failed", "detail": type(e).__name__}

# Tool requests the model made for the 9:40pm customer, as recorded:
requests = [("find_order", {"order_id": "OJ205876", "phone": "08011112222"}),
            ("check_stock", {"product": "JBL Go 4"}),
            ("delivery_fee", {"area": "Festac", "order_value_ngn": 56000})]
for name, args in requests:
    print(name, "->", run_tool(name, args, session_phone="08049870741"))
```

```text
find_order -> {'order_id': 'OJ205876', 'product': 'Itel A80', 'quantity': 1, 'amount_ngn': 98000, 'status': 'dispatched', 'eta_date': '2026-11-01'}
check_stock -> [{'name': 'JBL Go 4 speaker', 'price_ngn': 56000, 'in_stock': True}]
delivery_fee -> {'area': 'Festac', 'fee_ngn': 3500}
```

The model tried to pass a phone number to `find_order`; the dispatcher ignored it and used the session's number. That's tool scoping in practice.

## Walkthrough

1. Run the cells in Colab.
2. Call `run_tool` with a misspelt tool name and with a missing argument. Check you get an error, not a crash.
3. Write the definitions (name, description, input schema) for `check_stock` and `delivery_fee`.
4. Add a fourth tool, `faq_answer(topic)`, that returns the help answers for a topic from faqs.csv.
5. For each tool, write its **risk level**: read-only, changes something, or hands over.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["products", "orders", "faqs"]}
```

```answer
{
  "id": "abp-03-p1",
  "prompt": "Using `find_order`, what is the **status** of order **OJ205749** for the customer whose phone is **08062502931**?",
  "answer": "pending_payment",
  "format": "text",
  "dataset": "oja-agent",
  "files": ["orders", "products"],
  "pyVerify": "find_order('OJ205749', '08062502931')['status']",
  "hint": "Call find_order('OJ205749', '08062502931').",
  "explanation": "The order exists but hasn't been paid. A good agent offers to resend the payment link, which is a separate, higher-risk tool.",
  "required": true
}
```

```answer
{
  "id": "abp-03-p2",
  "prompt": "How many orders are **paid but not yet dispatched** (status **paid**)? These customers are the most likely to ask \"has my order left?\"",
  "answer": 44,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["orders"],
  "pyVerify": "int((orders['status'] == 'paid').sum())",
  "hint": "Count orders where status == 'paid'.",
  "required": true
}
```

```task
{
  "id": "abp-03-t1",
  "prompt": "Write the **tool definition** (name, description, input_schema) for a tool **create_payment_link** that makes a Paystack link for one of the customer's **pending_payment** orders. In the description, say **when** to use it and when **not** to. Then list **two checks** the Python function must make before creating the link.",
  "minutes": 10,
  "rows": 14,
  "placeholder": "{\n  \"name\": \"create_payment_link\",\n  \"description\": \"...\",\n  \"input_schema\": {...}\n}\nChecks:\n1. ...",
  "rules": [
    { "label": "Has name, description and input_schema", "pattern": "name[\\s\\S]*description[\\s\\S]*input_schema" },
    { "label": "Takes the order number", "pattern": "order_id" },
    { "label": "Says when not to use it (not, never, only…)", "pattern": "not |never|only" },
    { "label": "Checks the order belongs to the customer", "pattern": "belong|own|session|phone" },
    { "label": "Checks the order is pending payment", "pattern": "pending" },
    { "label": "Doesn't take an amount from the model (amount from the order, not an argument)", "pattern": "amount[\\s\\S]*(order|database|record|code)|(order|database|record|code)[\\s\\S]*amount" }
  ],
  "sample": "{\n  \"name\": \"create_payment_link\",\n  \"description\": \"Create a secure Paystack payment link for one of the customer's own orders that is pending_payment. Use only after the customer confirms they want to pay for that order. Do not use for new orders that haven't been created, for paid or cancelled orders, or to change an amount. Never ask for card details; the customer enters them on Paystack's page.\",\n  \"input_schema\": {\n    \"type\": \"object\",\n    \"properties\": {\"order_id\": {\"type\": \"string\", \"description\": \"OJ followed by 6 digits\"}},\n    \"required\": [\"order_id\"]\n  }\n}\nChecks:\n1. The order belongs to the session's phone number (the WhatsApp sender); otherwise return not_found.\n2. The order's status is pending_payment; otherwise return the status as an error. The amount comes from the order record in code, never from the model's arguments.",
  "note": "No amount argument: the model can't change what the customer pays. That's a rule enforced by the tool's shape.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Who runs a tool when a model asks for it?",
    "options": ["The model", "Your code, after checking the request", "The customer", "WhatsApp"],
    "answer": 1,
    "explanation": "The model only produces a request; your code decides and runs it."
  },
  {
    "prompt": "Why doesn't find_order take a phone number from the model?",
    "options": ["Phone numbers are long", "Identity comes from the WhatsApp session, so the model can't be tricked into reading another customer's order", "The model can't read numbers", "To save tokens"],
    "answer": 1,
    "explanation": "Scope tools to the customer in code."
  },
  {
    "prompt": "Which part of a tool definition most affects when the model chooses it?",
    "options": ["The function's Python code", "The description", "The order of the tools list", "The tool's file name"],
    "answer": 1,
    "explanation": "The model only sees name, description and schema; write the description like instructions."
  },
  {
    "prompt": "A tool can't find an order. What should it return?",
    "options": ["Raise an exception", "A result such as {\"error\": \"not_found\"} the model can explain", "An empty string", "A made-up order"],
    "answer": 1,
    "explanation": "Errors are information for the model."
  }
]
```
