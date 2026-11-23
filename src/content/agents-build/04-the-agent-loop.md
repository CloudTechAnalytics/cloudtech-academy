---
title: The agent loop
minutes: 30
summary: Write the loop that turns tool calling into an agent, with a step limit, repeated-call detection, a fallback to a person and a trace of every step, and test it offline with a scripted model.
---

## The problem

Tool calling gives you one round: the model asks, your code answers. But real requests need several rounds. *"Is the JBL speaker in stock, how much to Festac, and can you send me a payment link?"* needs a stock check, a fee, an order, a link, and a reply, with the model deciding each step from the last result.

That loop is what makes an agent an agent, and it's also where agents go wrong: they loop forever on a failing tool, repeat the same call, or run up cost while the customer waits. In this lesson you'll write the loop properly, with the guards every production agent needs.

## The concept

### The loop in code

```text
messages = [customer's message]
repeat up to MAX_STEPS times:
    response = call the model with instructions, tools and messages
    if response is a final answer: return it
    for each tool request in response:
        check it, run it, record it in the trace
    add the request and the results to messages
if we get here: hand over to a person
```

### The guards

| Guard | What it stops | Ọja's setting |
| :-- | :-- | :-- |
| **Step limit** | endless loops, runaway cost | 6 model calls per customer message |
| **Repeated-call detection** | the same failing call again and again | stop if the same tool with the same arguments is requested twice |
| **Tool errors as data** | crashes | every tool returns `{"error": ...}` instead of raising |
| **Fallback** | a customer left in silence | *"Let me pass you to our team; they'll reply shortly"* and a note for staff |
| **Trace** | not knowing what happened | every step recorded: step, tool, arguments, result, tokens, time |

### Testing without a model

You don't need an API key to test a loop. A **scripted model** returns pre-written responses in order, like a recording. It lets you check the loop's logic (does it stop? does it fall back? is the trace right?) quickly, for free, and the same way every time. Once the logic is right, you swap in the real model.

### The real thing (optional)

With the Anthropic SDK, the same loop looks like this. The SDK also has a **tool runner** helper that writes this loop for you; writing it yourself first means you understand what it does.

```python norun
def run_agent(user_message, session_phone, max_steps=6):
    messages = [{"role": "user", "content": user_message}]
    for step in range(max_steps):
        response = client.messages.create(model="claude-haiku-5-5", max_tokens=1000,
                                          system=INSTRUCTIONS, tools=TOOL_DEFINITIONS, messages=messages)
        if response.stop_reason == "end_turn":
            return next(b.text for b in response.content if b.type == "text")
        messages.append({"role": "assistant", "content": response.content})
        results = []
        for block in response.content:
            if block.type == "tool_use":
                output = run_tool(block.name, block.input, session_phone)
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(output)})
        messages.append({"role": "user", "content": results})
    return FALLBACK
```

## Example

Set up the tools from lesson 3 (each lesson stands alone, so they're repeated here in short form):

```python
import json
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
products = pd.read_csv(base + "products.csv")
orders = pd.read_csv(base + "orders.csv", dtype={"customer_phone": str})
FEES = {"Ikeja": 2500, "Yaba": 3500, "Surulere": 3500, "Festac": 3500, "Lekki": 5000, "Ajah": 6000}

def find_order(order_id, phone):
    row = orders[(orders["order_id"] == order_id) & (orders["customer_phone"] == phone)]
    return {"error": "not_found"} if row.empty else {"status": row.iloc[0]["status"], "eta_date": row.iloc[0]["eta_date"]}

def check_stock(product):
    hits = products[products["name"].str.lower().str.contains(product.lower(), regex=False)]
    return {"error": "not_stocked"} if hits.empty else {"name": hits.iloc[0]["name"], "price_ngn": int(hits.iloc[0]["price_ngn"]), "in_stock": bool(hits.iloc[0]["stock"] > 0)}

def delivery_fee(area, order_value_ngn):
    return {"error": "area_not_served"} if area not in FEES else {"fee_ngn": 0 if order_value_ngn > 300000 else FEES[area]}

def run_tool(name, args, session_phone):
    tools = {"find_order": find_order, "check_stock": check_stock, "delivery_fee": delivery_fee}
    if name not in tools:
        return {"error": "unknown_tool"}
    try:
        return find_order(args["order_id"], session_phone) if name == "find_order" else tools[name](**args)
    except Exception as e:
        return {"error": "tool_failed", "detail": type(e).__name__}
```

Now the loop, with every guard. `model` is any function that takes the messages so far and returns either a final answer or a list of tool requests:

```python
FALLBACK = "Let me pass you to our team; they'll reply shortly."

def run_agent(model, user_message, session_phone, max_steps=6):
    messages = [{"role": "user", "content": user_message}]
    trace, seen = [], set()
    for step in range(1, max_steps + 1):
        response = model(messages)
        if response["type"] == "answer":
            trace.append({"step": step, "tool": "(reply)", "args": "", "result": response["text"]})
            return response["text"], pd.DataFrame(trace)
        results = []
        for call in response["calls"]:
            key = (call["name"], json.dumps(call["args"], sort_keys=True))
            if key in seen:  # the same call twice: stop and hand over
                trace.append({"step": step, "tool": call["name"], "args": key[1], "result": "repeated call: handed over"})
                return FALLBACK, pd.DataFrame(trace)
            seen.add(key)
            output = run_tool(call["name"], call["args"], session_phone)
            trace.append({"step": step, "tool": call["name"], "args": key[1], "result": json.dumps(output)})
            results.append(output)
        messages += [{"role": "assistant", "content": response["calls"]}, {"role": "user", "content": results}]
    trace.append({"step": max_steps, "tool": "(limit)", "args": "", "result": "step limit: handed over"})
    return FALLBACK, pd.DataFrame(trace)
```

A scripted model replays a recorded conversation, so you can test the loop offline:

```python
def scripted(responses):
    replies = iter(responses)
    return lambda messages: next(replies)

good = scripted([
    {"type": "calls", "calls": [{"name": "check_stock", "args": {"product": "JBL Go 4"}}]},
    {"type": "calls", "calls": [{"name": "delivery_fee", "args": {"area": "Festac", "order_value_ngn": 56000}}]},
    {"type": "answer", "text": "Yes, the JBL Go 4 is in stock at ₦56,000. Delivery to Festac is ₦3,500. Shall I set up the order?"},
])
reply, trace = run_agent(good, "JBL speaker in stock? How much to Festac?", "08049870741")
print(reply)
trace
```

```text
Yes, the JBL Go 4 is in stock at ₦56,000. Delivery to Festac is ₦3,500. Shall I set up the order?
   step          tool                                          args                                             result
0     1   check_stock                       {"product": "JBL Go 4"}  {"name": "JBL Go 4 speaker", "price_ngn": 5600...
1     2  delivery_fee  {"area": "Festac", "order_value_ngn": 56000}                                  {"fee_ngn": 3500}
2     3       (reply)                                                Yes, the JBL Go 4 is in stock at ₦56,000. Deli...
```

Now a model that gets stuck, asking for the same order again and again because the customer mistyped it:

```python
stuck = scripted([{"type": "calls", "calls": [{"name": "find_order", "args": {"order_id": "OJ20587"}}]}] * 10)
reply, trace = run_agent(stuck, "where is my order OJ20587", "08049870741")
print(reply)
trace
```

```text
Let me pass you to our team; they'll reply shortly.
   step        tool                     args                      result
0     1  find_order  {"order_id": "OJ20587"}      {"error": "not_found"}
1     2  find_order  {"order_id": "OJ20587"}  repeated call: handed over
```

The loop stopped at the second identical call instead of burning ten model calls, and the customer was handed to a person. A better agent would have asked the customer to check the number after the first `not_found`; the guard catches it when the model doesn't.

## Walkthrough

1. Run the cells in Colab.
2. Write a scripted model that asks for a different tool every step forever (cycle through three calls with changing arguments). Check the **step limit** catches it.
3. Add a `seconds` column to the trace using `time.perf_counter()` around each tool call.
4. Load `model_calls.csv` and count how many recorded calls stopped with `tool_use`. Each one is a turn of the loop.
5. Optional, with an API key: run the real loop from "The concept" on three messages and print each trace.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["products", "orders", "model_calls"]}
```

```answer
{
  "id": "abp-04-p1",
  "prompt": "In the **stuck** example, how many rows does the trace have?",
  "answer": 2,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["orders"],
  "pyVerify": "len(trace)",
  "hint": "Run the stuck example and look at the trace.",
  "explanation": "One real call and one blocked repeat. Without the guard there would have been six calls, the step limit, before the handover.",
  "required": true
}
```

```answer
{
  "id": "abp-04-p2",
  "prompt": "In the recorded **model_calls**, how many **conversations** needed **5 model calls** (the most in the recording)?",
  "answer": 3,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "int((pd.read_csv(base + 'model_calls.csv').groupby('conversation_id')['step'].max() == 5).sum())",
  "hint": "Group by conversation_id, take the largest step, and count conversations where it is 5.",
  "explanation": "Most conversations take 2 to 4 calls. A step limit of 6 leaves room for real work while stopping runaway loops.",
  "required": true
}
```

```task
{
  "id": "abp-04-t1",
  "prompt": "Write the **guards** for Ọja's loop as a short spec a developer could implement: the **step limit** (and why that number), **repeated-call** rule, what happens on a **tool error**, the **fallback** message to the customer, and what the **note to staff** contains.",
  "minutes": 8,
  "rows": 10,
  "placeholder": "Step limit: 6 model calls per message, because ...\nRepeated calls: ...",
  "rules": [
    { "label": "Sets a step limit with a number", "pattern": "\\d+\\s*(steps|calls|model calls)" },
    { "label": "Gives a reason for the number", "pattern": "because|since|most|recorded|leaves room|cost" },
    { "label": "Has a repeated-call rule", "pattern": "repeat|same (tool|call)|twice" },
    { "label": "Handles tool errors", "pattern": "error" },
    { "label": "Has a fallback message to the customer", "pattern": "fallback|team|person|\"" },
    { "label": "Says what the staff note contains (summary, trace, order, tried…)", "pattern": "summary|trace|tried|order|note" }
  ],
  "sample": "Step limit: 6 model calls per customer message, because the recorded conversations need at most 5, so 6 leaves room for real work but stops runaway loops before cost or waiting time grows.\nRepeated calls: if the model requests the same tool with the same arguments twice, stop and hand over.\nTool errors: tools never raise; they return {\"error\": ...}. After two errors in one conversation, hand over.\nFallback to the customer: \"Let me pass you to our team; they'll reply within 30 minutes during opening hours.\" (Outside hours: \"from 9am\".)\nStaff note: the customer's message, a one-line summary, the order number if given, the tools tried with their results (from the trace), and why it was handed over.",
  "note": "The staff note means the customer never has to repeat themselves.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What ends a healthy agent loop?",
    "options": ["The customer closing WhatsApp", "The model giving a final answer instead of a tool request", "A timer of 1 minute", "The first tool call"],
    "answer": 1,
    "explanation": "When the model stops asking for tools, it has its answer."
  },
  {
    "prompt": "Why test a loop with a scripted model?",
    "options": ["Scripted models are smarter", "It's free, fast and repeatable, so you can check the loop's logic and guards", "Real models can't use tools", "It's required by the SDK"],
    "answer": 1,
    "explanation": "Test the logic offline; then swap in the real model."
  },
  {
    "prompt": "The model asks for find_order with the same wrong number twice. What should the loop do?",
    "options": ["Keep trying until it works", "Stop and hand over to a person with a note", "Guess the right number", "Delete the order"],
    "answer": 1,
    "explanation": "Repeated-call detection stops wasted calls and silence."
  },
  {
    "prompt": "What is the trace for?",
    "options": ["Billing customers", "Debugging, evaluating and auditing what the agent did, step by step", "Training the model", "Showing the customer"],
    "answer": 1,
    "explanation": "Without a trace you can't tell why an agent did something."
  }
]
```
