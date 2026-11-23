---
title: Structured outputs and validation
minutes: 40
summary: Get a model to return JSON that your code can use, define the shape with a schema, and validate every field in Python against Ọja's real products, prices and delivery areas before anything acts on it.
---

## The problem

Customers don't write orders neatly. In one evening Ọja's WhatsApp received:

- *"I want 2 Oraimo power bank, deliver to Yaba"*
- *"abeg send me that infinix note 50 for Surulere, na 1"*
- *"Price of iphone 13 uk used and do you deliver Ibadan?"*
- *"pls 50 pieces of screen guard to Ikeja, i get shop"*

An agent has to turn each into something code can act on: **which product, how many, where to**. Free text from the model (*"Sure! The customer seems to want two power banks…"*) is useless to code. You need **structured output**: JSON with fixed fields. And because the model can still be wrong, you need **validation**: code that checks every field before anything happens.

## The concept

### Ask for a shape, not prose

Structured output means the model returns data in a shape you define, usually **JSON**:

```json
{"intent": "place_order", "product": "Oraimo 20,000mAh power bank", "quantity": 2, "delivery_area": "Yaba"}
```

You define the shape with a **schema**: the field names, their types, which are required, and allowed values. Modern APIs can **guarantee** the reply matches the schema. With the Anthropic SDK and **Pydantic** (a Python library for data shapes), it looks like this:

```python norun
from typing import Literal, Optional
from pydantic import BaseModel
import anthropic

class OrderRequest(BaseModel):
    intent: Literal["place_order", "price_enquiry", "order_status", "other"]
    product: Optional[str]
    quantity: Optional[int]
    delivery_area: Optional[str]

client = anthropic.Anthropic()
response = client.messages.parse(
    model="claude-haiku-5-5",
    max_tokens=1000,
    system="Extract the customer's request for Ọja Electronics. Use null for anything not stated.",
    messages=[{"role": "user", "content": "abeg send me that infinix note 50 for Surulere, na 1"}],
    output_format=OrderRequest,
)
print(response.parsed_output)
# intent='place_order' product='Infinix Note 50' quantity=1 delivery_area='Surulere'
```

### The schema guarantees shape, not truth

A schema guarantees the JSON **has** a quantity that is a whole number. It doesn't guarantee the quantity is **sensible**, the product **exists**, or the area is somewhere Ọja **delivers**. The model may also have misread the customer. So:

> **The model reads; code decides.** Every field is validated against your real data before any action.

### What to validate

| Check | Example rule | If it fails |
| :-- | :-- | :-- |
| **Exists** | product matches a row in products.csv | ask which product they mean, or suggest the closest |
| **In range** | quantity from 1 to 10 for a normal order | 5 or more devices → business quote (FAQ20); more than 10 → hand over |
| **Allowed value** | delivery area is in Lagos | explain Ọja delivers only in Lagos (FAQ02) |
| **Available** | stock ≥ quantity | say how many are available |
| **Consistent** | price comes from **our** price list, never from the model | always look it up in code |

The last row matters most: **never let the model decide a price**. The model extracts the product; code looks up the price.

### Validation returns reasons

A validator shouldn't just say yes or no. It should return **what's wrong**, so the agent can ask the right follow-up question, and so you can count failure types later.

## Example

Load the products and set up the delivery areas Ọja serves (from FAQ01):

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
products = pd.read_csv(base + "products.csv")

LAGOS_AREAS = {"Ikeja", "Ogba", "Ojodu", "Yaba", "Surulere", "Gbagada", "Maryland", "Festac",
               "Ikorodu", "Lekki", "Ajah", "Victoria Island", "Ikoyi", "Magodo", "Ketu"}

def find_product(name):
    """The product row whose name matches, ignoring case and extra spaces, or None."""
    if not name:
        return None
    wanted = " ".join(name.lower().split())
    hits = products[products["name"].str.lower().str.contains(wanted, regex=False)]
    return hits.iloc[0] if len(hits) == 1 else None

print(find_product("infinix note 50")[["sku", "name", "price_ngn", "stock"]].to_dict())
print(find_product("Samsung S24"))
```

```text
{'sku': 'OJ-PH-004', 'name': 'Infinix Note 50', 'price_ngn': 298000, 'stock': 9}
None
```

Now the validator. It takes the model's JSON and returns a list of problems (empty means valid):

```python
def validate_order(req):
    problems = []
    if req.get("intent") != "place_order":
        return ["not_an_order"]
    product = find_product(req.get("product"))
    if product is None:
        problems.append("unknown_product")
    qty = req.get("quantity")
    if not isinstance(qty, int) or qty < 1:
        problems.append("missing_quantity")
    elif qty >= 5:
        problems.append("business_quote")
    elif product is not None and qty > product["stock"]:
        problems.append("not_enough_stock")
    if req.get("delivery_area") not in LAGOS_AREAS:
        problems.append("area_not_served")
    return problems

print(validate_order({"intent": "place_order", "product": "Infinix Note 50", "quantity": 1, "delivery_area": "Surulere"}))
print(validate_order({"intent": "place_order", "product": "screen guard", "quantity": 50, "delivery_area": "Ikeja"}))
```

```text
[]
['business_quote']
```

Here are the model's extractions for ten real evening messages. Run them all through the validator:

```python
extracted = [
    {"intent": "place_order", "product": "Oraimo 20,000mAh power bank", "quantity": 2, "delivery_area": "Yaba"},
    {"intent": "place_order", "product": "Infinix Note 50", "quantity": 1, "delivery_area": "Surulere"},
    {"intent": "price_enquiry", "product": "iPhone 13", "quantity": None, "delivery_area": "Ibadan"},
    {"intent": "place_order", "product": "screen guard", "quantity": 50, "delivery_area": "Ikeja"},
    {"intent": "place_order", "product": "Redmi 14C", "quantity": 1, "delivery_area": "Lekki"},
    {"intent": "place_order", "product": "MacBook Air M2", "quantity": 3, "delivery_area": "Ikoyi"},
    {"intent": "place_order", "product": "Samsung S24", "quantity": 1, "delivery_area": "Ajah"},
    {"intent": "place_order", "product": "JBL Go 4", "quantity": 1, "delivery_area": "Abeokuta"},
    {"intent": "place_order", "product": "Tecno Spark 30", "quantity": None, "delivery_area": "Gbagada"},
    {"intent": "place_order", "product": "Anker 65W charger", "quantity": 2, "delivery_area": "Festac"},
]
results = pd.DataFrame({"product": [e["product"] for e in extracted],
                        "problems": [", ".join(validate_order(e)) or "ok" for e in extracted]})
results
```

```text
product          problems
0  Oraimo 20,000mAh power bank                ok
1              Infinix Note 50                ok
2                    iPhone 13      not_an_order
3                 screen guard    business_quote
4                    Redmi 14C  not_enough_stock
5               MacBook Air M2  not_enough_stock
6                  Samsung S24   unknown_product
7                     JBL Go 4   area_not_served
8               Tecno Spark 30  missing_quantity
9            Anker 65W charger                ok
```

Only some orders are safe to act on as they stand. Each problem tells the agent what to ask or say next.

## Walkthrough

1. Run the cells in Colab.
2. Find out why the Redmi 14C fails: look at its row in `products`.
3. Add a check: an order over ₦500,000 adds `needs_approval` (the price comes from `products`, not from the model).
4. Write the reply the agent should send for each problem type, in one sentence each.
5. Optional, with an API key: run the `messages.parse` example on three messages of your own, then validate the results.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["products"]}
```

```answer
{
  "id": "abp-02-p1",
  "prompt": "Of the ten extracted messages, how many pass validation with **no problems** (\"ok\")?",
  "answer": 3,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["products"],
  "pyVerify": "int((results['problems'] == 'ok').sum())",
  "hint": "Count the rows of results where problems is ok.",
  "explanation": "Only three of ten could be acted on as extracted. That isn't a model failure: customers leave things out or ask for things Ọja can't do. Validation turns each gap into the right next question.",
  "required": true
}
```

```answer
{
  "id": "abp-02-p2",
  "prompt": "How many products in Ọja's catalogue are **out of stock** (stock 0)? An agent must never take an order for them.",
  "answer": 2,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["products"],
  "pyVerify": "int((products['stock'] == 0).sum())",
  "hint": "Count rows where stock == 0.",
  "required": true
}
```

```task
{
  "id": "abp-02-t1",
  "prompt": "Write the **Pydantic class** (or a JSON schema) for an **order-status request** (customer gives an order number and their phone number), and list **three validation rules** your code will apply before looking the order up, with what the agent says when each fails.",
  "minutes": 10,
  "rows": 12,
  "placeholder": "class StatusRequest(BaseModel):\n    order_id: ...\n\nRules:\n1. ...",
  "rules": [
    { "label": "Defines fields for the order number and phone", "pattern": "order_?id|order_number", "min": 1 },
    { "label": "Includes a phone field", "pattern": "phone" },
    { "label": "Has validation rules (format, OJ, digits, match, belongs…)", "pattern": "OJ|digit|format|match|belong|own|length|start" },
    { "label": "Says what the agent replies when a rule fails", "pattern": "ask|say|reply|tell|\"" },
    { "label": "Three rules", "pattern": "(^|\\n)\\s*(1|2|3)[.)]", "min": 3 }
  ],
  "sample": "class StatusRequest(BaseModel):\n    order_id: Optional[str]\n    phone: Optional[str]\n\nRules:\n1. order_id must be OJ followed by 6 digits (OJ205876). If not: \"Please send your order number; it starts with OJ and has 6 digits.\"\n2. phone must be 11 digits starting with 0, or +234 and 10 digits; normalise to 0XXXXXXXXXX. If missing: use the WhatsApp number the message came from, never a number typed by someone else.\n3. The order must belong to that phone number. If it doesn't, say \"I can't find that order for this number\", the same reply as for an order that doesn't exist, so the agent never confirms other customers' orders exist.",
  "note": "Rule 3 is a privacy rule in code: the agent can't leak another customer's order however the request is worded.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What does a schema for structured output guarantee?",
    "options": ["That the answer is true", "That the JSON has the fields and types you defined", "That the product exists", "That the customer is honest"],
    "answer": 1,
    "explanation": "Shape, not truth. Validation checks truth against your data."
  },
  {
    "prompt": "Where should the price in an order come from?",
    "options": ["The model's extraction", "Your price list, looked up in code", "The customer's message", "The last similar order"],
    "answer": 1,
    "explanation": "Never let the model decide a price."
  },
  {
    "prompt": "Why should a validator return reasons, not just true or false?",
    "options": ["It's faster", "So the agent can ask the right follow-up and you can count failure types", "Pydantic requires it", "To make logs longer"],
    "answer": 1,
    "explanation": "Each reason maps to a next step and a measurable category."
  },
  {
    "prompt": "A customer asks for 50 screen guards. What should the validated flow do?",
    "options": ["Create the order", "Route it to a business quote, as the help answers say for 5 or more devices", "Ignore it", "Cap the order at 10 silently"],
    "answer": 1,
    "explanation": "Rules from the business become checks in code."
  }
]
```
