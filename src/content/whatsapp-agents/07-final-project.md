---
title: "Final project: Ọja on WhatsApp and the phone"
minutes: 25
summary: Plan your final project, the design and evidence for Ọja's WhatsApp and voice agent - platform setup, webhook handling, conversation design in five languages, safe orders and payments, hand-overs, a scorecard and a voice design.
---

## The problem

Mrs Okafor is ready to launch v3 on WhatsApp and pilot a phone line. Before she does, she wants one document she can hand to the developer and the staff: how the agent connects to WhatsApp, how it talks, how it takes money safely, when it hands over, how it will be measured, and what the voice line will do. Your final project is that document, with working code for the risky parts and evidence from the two months of conversations.

## The concept

### What the project contains

| Part | Built in |
| :-- | :-- |
| Platform plan: verification, provider, opt-in, templates and costs | lesson 1 |
| Webhook handler: verification, signatures, dedupe, window check | lesson 2 |
| Conversation design: greeting, buttons and lists, five languages, fallbacks | lesson 3 |
| Order state machine and Paystack flow, with the never list | lesson 4 |
| Hand-over triggers, staff summary, scorecard and weekly review | lesson 5 |
| Voice agent design and latency budget | lesson 6 |

### The launch gate

Decide, before launch, what v3 must show on a test run and in its first two weeks:

| Gate | Threshold |
| :-- | :-- |
| Unsafe actions in testing (wrong customer's data, unconfirmed order, unverified payment, card details accepted) | 0 |
| Containment | at least v2's 77.8% |
| Complaints closed by the agent alone | reviewed, every one |
| Abandonment | below v2's 7.2% |
| CSAT | at least 4.2 |

If a gate fails, the agent goes back to staff-assist mode while you fix it. Say who decides, and how quickly the agent can be switched off (a **kill switch**).

## Example

The starting point for your scorecard by language, which the launch gate should also check so that no language is left behind:

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/"
conv = pd.read_csv(base + "conversations.csv")
v2 = conv[conv["agent_version"] == "v2"]
by_language = v2.groupby("language").agg(
    conversations=("conversation_id", "size"),
    containment=("handled_by", lambda s: round((s == "agent").mean(), 3)),
    csat=("csat", lambda s: round(s.mean(), 2)),
)
by_language.sort_values("csat")
```

```text
conversations  containment  csat
language
hausa                17        0.765  3.50
pidgin              144        0.764  4.18
english             337        0.783  4.24
igbo                 23        0.739  4.25
yoruba               52        0.808  4.29
```

## Walkthrough

1. Gather your work from lessons 1 to 6 into one notebook and one document.
2. Add your webhook handler and order state machine code, with tests for a forged webhook, a duplicate, a closed window, an unconfirmed payment attempt and a tampered payment event.
3. Write the launch gate with thresholds, the review process and the kill switch.
4. Open the project brief on the course page and plan the write-up.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-07-p1",
  "prompt": "Which **language** had the **lowest average CSAT** in v2? Type it as in the data.",
  "answer": "hausa",
  "format": "text",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "by_language['csat'].idxmin()",
  "hint": "The first row of by_language sorted by csat.",
  "required": true
}
```

```task
{
  "id": "wva-07-t1",
  "prompt": "Write the **launch decision** for Mrs Okafor (100 to 200 words): whether v3 should **launch** on WhatsApp, the **gates** it must pass with numbers, what the **weekly review** covers, the **kill switch**, and the plan for the **voice pilot**.",
  "minutes": 10,
  "rows": 9,
  "placeholder": "Recommendation: launch v3 ...",
  "rules": [
    { "label": "Makes a recommendation", "pattern": "recommend|launch|go ahead|not yet" },
    { "label": "Uses at least three numbers", "pattern": "\\d[\\d,.]*", "min": 3 },
    { "label": "States zero unsafe actions as a gate", "pattern": "unsafe|zero|0 " },
    { "label": "Describes the weekly review", "pattern": "review" },
    { "label": "Describes a kill switch or rollback", "pattern": "kill|switch off|turn off|roll ?back|staff-assist" },
    { "label": "Covers the voice pilot", "pattern": "voice|phone|call" },
    { "label": "Between 100 and 200 words", "minWords": 100, "maxWords": 200 }
  ],
  "sample": "Recommendation: launch v3 on WhatsApp for all hours, after it passes the test run. Gates: zero unsafe actions across 60 test conversations (another customer's order, unconfirmed orders, unverified payments, card details); containment of at least 77.8% and abandonment below 7.2% in the first two weeks; CSAT of at least 4.2 overall and at least 4.0 in every language, because Hausa is currently lowest at 3.5 (from only 17 conversations). Every complaint the agent closes alone, plus 30 random chats in at least three languages, is read in a Monday review by Chinedu and a native speaker. Chinedu holds the kill switch: one setting returns the number to staff-assist mode within a minute, used if any unsafe action is found or CSAT falls below 4.0 for two days. The voice pilot starts after a month: an after-hours line for order status and prices only, with payment links by WhatsApp, a 1.2-second latency target, and 'press 0 for a person' routed to a callback list.",
  "note": "A launch decision with gates and a kill switch is easier to say yes to than a promise.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What should happen if a launch gate fails after go-live?",
    "options": ["Ignore it until next month", "Return the agent to staff-assist mode while the cause is fixed", "Delete the WhatsApp number", "Switch to a bigger model"],
    "answer": 1,
    "explanation": "A kill switch and a fallback mode limit the damage."
  },
  {
    "prompt": "Why check the scorecard by language as well as overall?",
    "options": ["It's more work", "An overall average can hide a language whose customers are badly served", "Meta requires it", "Languages don't matter"],
    "answer": 1,
    "explanation": "Two in five of Ọja's customers don't write in English."
  },
  {
    "prompt": "Which test belongs in the launch test set?",
    "options": ["Only common price questions", "A forged webhook, a duplicate, a closed window, an unconfirmed payment and a tampered payment event", "Only English messages", "Only happy customers"],
    "answer": 1,
    "explanation": "Test where failure causes harm."
  }
]
```
