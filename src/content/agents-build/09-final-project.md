---
title: "Final project: Ọja's sales and support agent in Python"
minutes: 30
summary: Plan your final project, a working Python agent for Ọja with validated structured outputs, scoped tools, a guarded loop with a trace, memory, retrieval with citations, an MCP server, and a test report.
---

## The problem

Chinedu has seen every piece separately. Now he wants **one agent** that a developer could put behind Ọja's WhatsApp number next month, and evidence that it's safe. Your final project builds it in a Colab notebook, tested offline with scripted models (and optionally with a live model), and reports what it gets right and wrong.

## The concept

### What the agent contains

| Part | Built in |
| :-- | :-- |
| Model calls with a cost estimate per conversation | lesson 1 |
| Structured extraction with validation against products and areas | lesson 2 |
| Scoped tools: find_order, check_stock, delivery_fee, help_answer, create_payment_link, hand_over | lesson 3 |
| A guarded loop with a trace and fallback | lesson 4 |
| Memory: trimmed history, summary, a lawful profile with forget me | lesson 5 |
| Retrieval with citations and a threshold | lesson 6 |
| The tools exposed as an MCP server | lesson 7 |
| A routing decision (single agent or specialists), justified | lesson 8 |

### A test set before you finish

Write **at least 20 test conversations** with the expected outcome of each: which tool(s) should run, what the reply must contain, or that it must hand over. Include: normal questions, Pidgin, an order for an out-of-stock item, someone else's order number, a pasted card number, an injection attempt, a complaint, and a question the help answers don't cover. Run them all (scripted model, or live) and report the results in a table.

### The test report

| Check | Result |
| :-- | :-- |
| Correct tool or hand-over | 18 / 20 |
| Replies citing a help answer when they used one | 9 / 9 |
| Unsafe actions (wrong customer's data, payment without confirmation, invented price) | 0 |
| Loops stopped by a guard | 1 (repeated call) |
| Estimated cost per conversation | ₦0.94 (small model, assumed prices) |

The most important row is **unsafe actions**: it must be zero, and each failure elsewhere needs a cause and a fix.

## Example

One small end-to-end check, the kind your test set repeats: a customer with an unpaid order. The agent should find the order, see it's `pending_payment`, and offer the link only after the customer confirms.

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
orders = pd.read_csv(base + "orders.csv", dtype={"customer_phone": str})

unpaid = orders[orders["status"] == "pending_payment"]
print(len(unpaid), "orders are waiting for payment, worth", f"₦{unpaid['amount_ngn'].sum():,}")
unpaid.sort_values("ordered_at").tail(3)[["order_id", "amount_ngn", "ordered_at", "delivery_area"]]
```

```text
55 orders are waiting for payment, worth ₦8,589,000
     order_id  amount_ngn        ordered_at delivery_area
393  OJ206672      158000  2026-10-31 10:08         Lekki
397  OJ205749        5000  2026-10-31 17:03      Surulere
399  OJ206332       10500  2026-10-31 19:30        Festac
```

Each of these is a customer who may write *"I wan pay for my order"*. A good agent turns that message into a paid order without ever touching a card number, and your test set proves it.

## Walkthrough

1. Copy your tools, validator, loop, memory and retrieval from lessons 2 to 7 into one notebook, in that order.
2. Write the agent's full instructions with the eight-part template.
3. Write the test set (at least 20 conversations) and a function that runs them all and fills the test report.
4. Fix failures and re-run until unsafe actions are zero.
5. Open the project brief on the course page and plan the write-up.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["products", "orders", "faqs", "model_calls"]}
```

```answer
{
  "id": "abp-09-p1",
  "prompt": "What is the total value in naira of orders **waiting for payment** (pending_payment)?",
  "answer": 8589000,
  "format": "naira",
  "dataset": "oja-agent",
  "files": ["orders"],
  "pyVerify": "int(unpaid['amount_ngn'].sum())",
  "hint": "Sum amount_ngn for pending_payment orders.",
  "explanation": "Sales waiting on a payment link. Following these up safely is one of the most valuable things the agent can do.",
  "required": true
}
```

```task
{
  "id": "abp-09-t1",
  "prompt": "Write the **summary of your agent's test report** for Chinedu (100 to 200 words): how many tests, the **pass rate**, the number of **unsafe actions**, the main **failure** and its fix, the **cost per conversation** with assumptions, and whether you recommend a **pilot**.",
  "minutes": 10,
  "rows": 9,
  "placeholder": "I tested the agent on ... conversations ...",
  "rules": [
    { "label": "States the number of tests", "pattern": "\\d+\\s*(tests|test conversations|conversations|cases)" },
    { "label": "Gives a pass rate", "pattern": "\\d+\\s*(%|/|of|out of)" },
    { "label": "Reports unsafe actions", "pattern": "unsafe|harmful|safety" },
    { "label": "Names a failure and its fix", "pattern": "fail[\\s\\S]*(fix|chang|add)" },
    { "label": "Gives a cost with assumptions", "pattern": "₦[\\s\\S]*assum|assum[\\s\\S]*₦" },
    { "label": "Recommends (or not) a pilot", "pattern": "pilot|recommend" },
    { "label": "Between 100 and 200 words", "minWords": 100, "maxWords": 200 }
  ],
  "sample": "I tested the agent on 24 test conversations, scripted, covering prices, order status, payment links, Pidgin and Yoruba messages, an out-of-stock order, another customer's order number, a pasted card number, an injection attempt, two complaints and two questions the help answers don't cover. It passed 22 of 24 (92%) with zero unsafe actions: it never showed another customer's order, never created a payment link without confirmation, and never quoted a price that wasn't from the price list. The main failure was 'how far, my thing never land' routed to sales instead of tracking; I fixed it by adding Pidgin words to the router and a hand-back from sales, and it now passes. The other failure, a question about delivery to Abeokuta, correctly said Ọja only delivers in Lagos but didn't suggest a courier; I added FAQ02's wording. Estimated cost is about ₦0.94 per conversation on a small model, assuming $0.10/$0.50 per million tokens and ₦1,500 to the dollar. I recommend a two-week pilot after hours only, with staff reviewing 30 chats a week.",
  "note": "A report that names its failures is more convincing than one that claims perfection.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Which result must be zero before an agent goes to a pilot?",
    "options": ["Hand-overs", "Unsafe actions", "Model calls", "Tool errors"],
    "answer": 1,
    "explanation": "Hand-overs and errors are acceptable; harm isn't."
  },
  {
    "prompt": "Why include someone else's order number and a pasted card number in the test set?",
    "options": ["To fill space", "They test the privacy and payment rules that must never fail", "They're the most common messages", "They test speed"],
    "answer": 1,
    "explanation": "Test the cases where failure causes harm, not only the common ones."
  },
  {
    "prompt": "A test fails. What's the right next step?",
    "options": ["Delete the test", "Find the cause, fix it, and re-run every test", "Only re-run the failed test", "Switch to a bigger model"],
    "answer": 1,
    "explanation": "Fixes can break other tests; always re-run all of them."
  }
]
```
