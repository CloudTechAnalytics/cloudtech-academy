---
title: Memory
minutes: 40
summary: Give an agent the three kinds of memory (the conversation, a running summary and long-term facts), keep long chats affordable by trimming, and store customer facts lawfully, with deletion on request.
---

## The problem

Mrs Bello is shopping for a laptop for her daughter's first year at UNILAG. Over two evenings she sends 30 messages: budget, brand, *"she does a lot of Excel"*, a question about UK-used, a delivery area, then *"okay, the Lenovo you mentioned, how much again?"*

Two things go wrong with a naive agent:

1. **It forgets.** If the code only sends the last message, *"the Lenovo you mentioned"* means nothing.
2. **It gets expensive and slow.** If the code sends all 30 messages every time, each call carries thousands of tokens, most of them irrelevant.

And when Mrs Bello comes back next month for a phone, should the agent remember she lives in Yaba and prefers Lenovo? Only if that's **lawful and expected**, and she can ask for it to be forgotten.

## The concept

![Three kinds of memory: short-term (the conversation, sent each call, trimmed to the last messages), a running summary (the gist in a few lines), and long-term facts in a database, looked up with a tool and deletable on request.](/images/courses/agents-build/memory.svg "Within one chat, across a long chat, across chats weeks apart.")

### 1. Short-term memory: the conversation

The messages you send with each call. The model "remembers" exactly what's in them and nothing else. Keep it to what matters by **trimming**: send the last *N* messages (say 10). Always keep the instructions; they're separate from the messages.

### 2. A running summary

When a chat grows long, replace the older messages with a short **summary**, written by the model in a separate cheap call:

> *"Customer: Mrs Bello, Yaba. Wants a laptop for her daughter (university, heavy Excel). Budget up to ₦700,000. Prefers new over UK-used. Shown: Lenovo IdeaPad Slim 3 (₦668,000), HP 15 (₦715,000, over budget)."*

Send: instructions + summary + the last few messages. The agent keeps the gist at a fraction of the tokens. The cost is detail: anything not in the summary is gone, so the summary prompt must say what to keep (names, products, prices quoted, decisions, open questions).

### 3. Long-term memory: facts in a database

Facts that should survive between conversations go in a **database** (even a table), keyed by the customer's phone number, and the agent reads them with a tool such as `get_customer_profile`. Write only facts that help the customer and that they'd expect a shop to keep: name, delivery area, language preference, past orders. Never save card details, ID numbers or anything sensitive the task doesn't need.

### Memory and the law

Under the **Nigeria Data Protection Act 2023**, long-term memory is personal data. The habits from Foundations lesson 6 apply in code:

- **Purpose and notice:** tell customers you remember their details to serve them (Ọja's FAQ23 says exactly this).
- **Minimisation:** a fixed list of fields; nothing else is written.
- **Retention:** delete chat logs after a set period, such as 90 days.
- **Rights:** a `forget_me` path that really deletes the profile, which staff can trigger and the agent can offer.

### Choosing the memory you need

| Situation | Memory |
| :-- | :-- |
| Most chats: under 10 messages | short-term only |
| Long sales conversations | short-term (last 10) + running summary |
| Returning customers | + long-term profile read by a tool |

## Example

Here is Mrs Bello's conversation so far, 24 messages long. We'll estimate tokens with the rule of thumb **one token ≈ 4 characters** (a real tokenizer is more exact; providers offer token-counting endpoints).

```python
import pandas as pd

chat = [
    ("user", "Good evening, I need a laptop for my daughter, she's starting at UNILAG"),
    ("assistant", "Congratulations to her! What's your budget, and what will she use it for most?"),
    ("user", "Up to 700k. She studies accounting so a lot of Excel"),
    ("assistant", "For Excel, a Core i5 or Ryzen 5 with 8GB RAM is ideal. Within ₦700,000 we have the Lenovo IdeaPad Slim 3 (Ryzen 5) at ₦668,000 and the Dell Latitude 5420 (UK used) at ₦455,000."),
    ("user", "Is UK used okay? I'm scared of fake ones"),
    ("assistant", "Our UK-used laptops are tested on 20 points, graded A, and come with Ọja's 3-month warranty. New laptops carry the 12-month manufacturer warranty."),
    ("user", "Hmm I prefer new"),
    ("assistant", "Then the Lenovo IdeaPad Slim 3 at ₦668,000 is the best fit within your budget."),
    ("user", "What about HP?"),
    ("assistant", "The HP 15 (Core i5, 8GB, 512GB) is ₦715,000, slightly over your budget."),
    ("user", "Okay. Do you deliver to Yaba?"),
    ("assistant", "Yes, delivery to Yaba is ₦3,500, next working day if paid before 2pm."),
    ("user", "Can I pay small small?"),
    ("assistant", "Yes, through CDcare: 40% now and the rest over three months, subject to approval."),
    ("user", "Let me ask her father"),
    ("assistant", "Of course! I'm here when you're ready."),
    ("user", "Good morning, I'm back"),
    ("assistant", "Good morning! Welcome back."),
    ("user", "Her father said ok"),
    ("assistant", "Wonderful! Shall I prepare the order?"),
    ("user", "Does it come with a bag?"),
    ("assistant", "It doesn't include a bag, but we have accessories; would you like a mouse too? The Logitech M185 is ₦14,500."),
    ("user", "No just the laptop"),
    ("user", "Okay, the Lenovo you mentioned, how much again?"),
]

def tokens(text):
    return max(1, len(text) // 4)

INSTRUCTIONS_TOKENS = 900  # Ada's instructions and tool definitions (measured once)

full = INSTRUCTIONS_TOKENS + sum(tokens(t) for _, t in chat)
print("messages:", len(chat), "| input tokens, full history:", full)
```

```text
messages: 24 | input tokens, full history: 1217
```

Trim to the last 10 messages, and see what the agent would no longer know:

```python
def trimmed(chat, keep=10):
    return chat[-keep:]

last10 = trimmed(chat)
print("input tokens, last 10:", INSTRUCTIONS_TOKENS + sum(tokens(t) for _, t in last10))
print("does the trimmed chat mention the Lenovo's price?", any("668,000" in t for _, t in last10))
```

```text
input tokens, last 10: 986
does the trimmed chat mention the Lenovo's price? False
```

Trimming alone lost the answer to the customer's question. A summary of the older messages fixes it:

```python
summary = ("Customer: Mrs Bello, delivery to Yaba (₦3,500). Laptop for daughter (UNILAG, accounting, heavy Excel). "
           "Budget up to ₦700,000. Prefers new over UK-used. Shown: Lenovo IdeaPad Slim 3 (Ryzen 5) ₦668,000 (recommended); "
           "HP 15 ₦715,000 (over budget). Asked about instalments: CDcare, 40% now. Father has approved.")
with_summary = INSTRUCTIONS_TOKENS + tokens(summary) + sum(tokens(t) for _, t in chat[-6:])
print("input tokens, summary + last 6:", with_summary)
print("saving vs full history:", f"{1 - with_summary / full:.0%}")
```

```text
input tokens, summary + last 6: 1037
saving vs full history: 15%
```

Finally, long-term memory as a small table with a fixed set of fields, and a delete that really deletes:

```python
ALLOWED = {"name", "area", "language", "last_order"}
profiles = {}

def remember(phone, **facts):
    unknown = set(facts) - ALLOWED
    if unknown:
        raise ValueError(f"not allowed to store: {unknown}")
    profiles.setdefault(phone, {}).update(facts)

def forget_me(phone):
    return profiles.pop(phone, None) is not None

remember("08031234567", name="Mrs Bello", area="Yaba", language="english")
print(profiles)
try:
    remember("08031234567", card_number="5399...")
except ValueError as e:
    print("blocked:", e)
print("deleted:", forget_me("08031234567"), profiles)
```

```text
{'08031234567': {'name': 'Mrs Bello', 'area': 'Yaba', 'language': 'english'}}
blocked: not allowed to store: {'card_number'}
deleted: True {}
```

## Walkthrough

1. Run the cells in Colab.
2. Change `keep` to 4, 10 and 16, and print the tokens for each. Plot tokens against `keep`.
3. Write the **summary prompt**: the instruction you'd give the model to summarise older messages. List what it must always keep.
4. Add `preferred_brand` to `ALLOWED` and store it. Then explain in one sentence whether a customer would expect a shop to remember it.
5. Optional, with an API key: ask a small model to summarise `chat[:-6]` with your prompt, and compare its summary with the one above.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["model_calls"]}
```

```answer
{
  "id": "abp-05-p1",
  "prompt": "Using the summary plus the last 6 messages, what **percentage of input tokens** is saved compared with sending the full history? Whole number.",
  "answer": 15,
  "format": "percent",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "round((1 - with_summary / full) * 100)",
  "hint": "The 'saving vs full history' line.",
  "explanation": "15% at 24 messages, and the saving grows with every message: the instructions are fixed, but the history keeps growing until you summarise it..",
  "required": true
}
```

```answer
{
  "id": "abp-05-p2",
  "prompt": "In the recorded **model_calls**, what is the **average input tokens** of calls at **step 4**? Whole number. Compare it with step 1.",
  "answer": 2200,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "round(pd.read_csv('https://academy.cloudtechanalytics.com/datasets/oja-agent/model_calls.csv').query('step == 4')['input_tokens'].mean())",
  "hint": "Filter step == 4 and average input_tokens.",
  "explanation": "About 2,200 against about 965 at step 1: history and tool results pile up within one conversation, too.",
  "required": true
}
```

```task
{
  "id": "abp-05-t1",
  "prompt": "Design Ọja's **memory policy**: (1) how many recent messages are sent, (2) when a **summary** is made and what it must keep, (3) the **long-term fields** stored and why each helps the customer, (4) how long chats are **kept**, and (5) how **forget me** works.",
  "minutes": 10,
  "rows": 12,
  "placeholder": "1. Last 10 messages ...\n2. Summary when ...\n3. Fields: ...\n4. Retention: ...\n5. Forget me: ...",
  "rules": [
    { "label": "Says how many messages are sent", "pattern": "\\d+\\s*(recent )?messages" },
    { "label": "Says when a summary is made and what it keeps", "pattern": "summar[\\s\\S]*(keep|name|product|price|decision)" },
    { "label": "Lists long-term fields", "pattern": "name|area|language|order" },
    { "label": "Sets a retention period", "pattern": "\\d+\\s*(days|months|weeks)" },
    { "label": "Explains forget me / deletion", "pattern": "delet|forget|remove|eras" },
    { "label": "Mentions the law or customer expectation (NDPA, consent, expect, notice…)", "pattern": "ndpa|law|consent|expect|notice|privacy" }
  ],
  "sample": "1. Send the last 10 messages with the instructions on every call.\n2. When a chat passes 16 messages, a small model summarises everything except the last 6. The summary must keep the customer's name, area, products and prices quoted, decisions made, and open questions.\n3. Long-term fields: name (to greet them), delivery area (to quote delivery without asking again), language preference (to reply in Pidgin or Yoruba if they used it), and last order number (for after-sales questions). Nothing else is stored.\n4. Chat logs are deleted after 90 days; profiles after 2 years without an order.\n5. Forget me: if a customer asks, the agent confirms and a tool deletes their profile and chat logs at once, then confirms. Staff can also trigger it. This follows the NDPA: customers are told in our privacy notice (FAQ23) what we keep and that they can ask us to delete it.",
  "note": "Every stored field should pass the test: would the customer expect a shop to remember this, and does it help them?",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "The model 'forgets' what the customer said 20 messages ago. Why?",
    "options": ["Models have bad memory", "Those messages weren't in what your code sent on this call", "WhatsApp deleted them", "The model is too small"],
    "answer": 1,
    "explanation": "The model only knows what you send it."
  },
  {
    "prompt": "What is the trade-off of a running summary?",
    "options": ["It costs more than the full history", "It's much cheaper but anything left out of the summary is lost", "It only works in English", "It needs a database"],
    "answer": 1,
    "explanation": "Tell the summariser what it must always keep."
  },
  {
    "prompt": "Which fact should an agent never store in long-term memory?",
    "options": ["Delivery area", "Language preference", "Card number", "Last order number"],
    "answer": 2,
    "explanation": "Store only what helps and is expected; never payment details."
  },
  {
    "prompt": "A customer says 'delete my details'. What should happen?",
    "options": ["Nothing; it's only a chat", "A real deletion of their profile and logs, confirmed to them", "Mark them as 'do not contact' but keep everything", "Ask them to visit the shop"],
    "answer": 1,
    "explanation": "The right to deletion must work in practice, not just in a policy."
  }
]
```
