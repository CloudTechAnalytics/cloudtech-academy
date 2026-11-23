---
title: Handing over to people, and measuring
minutes: 40
summary: Design hand-overs that customers don't notice as failures - clear triggers, a summary for staff, an honest wait time - and measure a WhatsApp agent with containment, resolution, satisfaction, speed, abandonment and sales, comparing v1 and v2.
---

## The problem

Mrs Okafor asks the question every owner asks: *"Is the agent actually working?"* Chinedu says *"It handles 78% of chats now!"* That sounds good, but it's one number. An agent can "handle" chats by refusing to hand over angry customers, or by answering quickly and wrongly. Meanwhile staff complain that when the agent does hand over, they have to read 20 messages to find out what the customer wants.

A WhatsApp agent is only as good as its **hand-overs** and only as trustworthy as its **measures**. This lesson designs both.

## The concept

### A good hand-over

![Triggers on the left (asks for a human, complaint or refund, payment problem, unsure twice, order over ₦500,000, sounds angry) lead to the handover in the middle (the agent stops, writes a summary, tells the customer when a person will reply) and to the team inbox on the right, where a person picks it up within the target time and hands it back when done.](/images/courses/whatsapp-agents/handoff.svg "The customer never repeats themselves and never waits without being told how long.")

**Triggers** are written down and enforced in code where possible: complaints, refunds, payment problems, explicit requests for a person, low confidence twice, high-value orders, and signs of anger or distress.

**The hand-over itself:**

1. The agent **stops replying** (it doesn't keep talking over the person).
2. It writes a **summary** for staff: who, what they want, order number, what was tried, why it's handed over.
3. It tells the customer **who** will reply and **when**: *"A member of our team will reply within 30 minutes"* (or *"from 9am"* outside hours).
4. Staff reply in the **team inbox** (a BSP inbox, or your own dashboard), and **hand back** to the agent when done.

A hand-over is not a failure. A complaint handled by a calm person in 20 minutes keeps a customer; an agent arguing with them loses one, publicly.

### What to measure

| Measure | What it means | Watch out |
| :-- | :-- | :-- |
| **Containment** | share handled by the agent alone | high containment with low satisfaction means it's refusing to hand over |
| **Resolution** | share where the customer's need was met | needs a definition: order placed, question answered, issue fixed |
| **Hand-over rate and reasons** | why people were needed | rising *low_confidence* means a knowledge gap |
| **Abandonment** | customer left before resolution | the silent failure |
| **First response time** | seconds to first reply | |
| **CSAT** | satisfaction score (1–5) from a one-tap survey | only some customers answer; compare like with like |
| **Sales** | order value from conversations | the reason the shop is doing this |

And always: a **weekly review** of a sample of chats, read by a person, for wrong or harmful answers. Numbers can't see a rude reply.

### Compare fairly

v1 ran in September and v2 in October. Months differ (paydays, promotions, school resumption), so when you compare, look at the **same kinds of conversation** (by intent and language), not only totals.

## Example

The v1 and v2 scorecard from Ọja's two months:

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/"
conv = pd.read_csv(base + "conversations.csv")

def scorecard(df):
    return pd.Series({
        "conversations": len(df),
        "containment": round((df["handled_by"] == "agent").mean(), 3),
        "handed_over": round((df["handled_by"] == "agent_then_human").mean(), 3),
        "abandoned": round((df["handled_by"] == "abandoned").mean(), 3),
        "resolved": round((df["resolved"] == "yes").mean(), 3),
        "csat": round(df["csat"].mean(), 2),
        "median_first_response_s": df["first_response_seconds"].median(),
        "sales_ngn": int(df["order_value_ngn"].sum()),
    })

conv.groupby("agent_version").apply(scorecard)
```

```text
conversations  containment  handed_over  abandoned  resolved  csat  median_first_response_s   sales_ngn
agent_version
v1                     627.0        0.628        0.306      0.065     0.837  4.09                      6.0  15442000.0
v2                     573.0        0.778        0.150      0.072     0.862  4.20                      5.0  18739500.0
```

v2 contained more, resolved more, scored higher and sold more. But abandonment didn't fall; that's the next thing to investigate. Now the reasons for hand-overs:

```python
pd.crosstab(conv["handoff_reason"], conv["agent_version"])
```

```text
agent_version    v1  v2
handoff_reason
asked_for_human  51  25
complaint        42  20
low_confidence   49  13
out_of_scope     11   5
payment_issue    22  11
refund_request   17  12
```

**low_confidence** hand-overs fell most: v2's better knowledge and clarifying questions fixed gaps. **Complaints** fell too, but those should still go to people; the right question is whether complaints were *handed over*, not whether there were fewer of them:

```python
complaints = conv[conv["intent"] == "complaint"]
pd.crosstab(complaints["agent_version"], complaints["handled_by"])
```

```text
handled_by     abandoned  agent  agent_then_human
agent_version
v1                     1      1                34
v2                     2     12                16
```

Here is the hidden cost of v2's higher containment: it closed **12** complaints on its own, against 1 for v1. Each of those needs reading in the weekly review: was it a simple question about a late delivery, answered well, or a real complaint the agent should have passed on?

## Walkthrough

1. Run the cells in Colab.
2. Run `scorecard` for each **intent** and version. Which intent has the lowest containment in v2, and is that a problem?
3. Find conversations that were **resolved = no** but handled by the agent alone. What intents are they?
4. Write the **staff summary** the agent should produce for a payment-issue hand-over, with every field.
5. Decide Ọja's **targets** for v3: containment, abandonment, CSAT and first response, and say why.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-05-p1",
  "prompt": "What was **v2's containment** (handled by the agent alone), as a percentage? One decimal place.",
  "answer": 77.8,
  "format": "percent",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "round((conv.loc[conv['agent_version'] == 'v2', 'handled_by'] == 'agent').mean() * 100, 1)",
  "hint": "The containment value in the v2 row.",
  "required": true
}
```

```answer
{
  "id": "wva-05-p2",
  "prompt": "How many **v2 complaint** conversations were handled by the **agent alone**?",
  "answer": 12,
  "format": "number",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "int(((conv['intent'] == 'complaint') & (conv['agent_version'] == 'v2') & (conv['handled_by'] == 'agent')).sum())",
  "hint": "The v2 row, agent column of the complaints table.",
  "explanation": "Each one goes into the weekly review: a complaint closed by an agent is either a quick win or a hidden problem.",
  "required": true
}
```

```task
{
  "id": "wva-05-t1",
  "prompt": "Write the **monthly WhatsApp agent report** for Mrs Okafor (100 to 200 words) comparing v1 and v2: at least **four measures** with numbers, **one concern** the numbers show, **what the weekly review should check**, and **one change** for v3.",
  "minutes": 10,
  "rows": 9,
  "placeholder": "In October, agent v2 ...",
  "rules": [
    { "label": "Uses at least four numbers", "pattern": "\\d[\\d,.]*\\s*(%|s|seconds|₦|million)?", "min": 4 },
    { "label": "Mentions containment or handled alone", "pattern": "contain|alone|without a person" },
    { "label": "Names a concern (abandon, complaint…)", "pattern": "concern|abandon|worr|but|however" },
    { "label": "Says what the weekly review checks", "pattern": "review" },
    { "label": "Proposes a change for v3", "pattern": "v3|next|change|propos|recommend" },
    { "label": "Between 100 and 200 words", "minWords": 100, "maxWords": 200 }
  ],
  "sample": "In October, agent v2 handled 77.8% of 573 WhatsApp conversations without a person, up from 62.8% with v1 in September, and resolved 86.2% (v1: 83.7%). Satisfaction rose from 4.10 to 4.20 out of 5, and the median first reply is 5 seconds. Conversations brought in ₦18.7 million in orders, against ₦15.4 million. Hand-overs for low confidence fell from 49 to 13, so the new help answers and clarifying questions worked. The concern is abandonment: 7.2% of customers still left before their issue was resolved, no better than v1. Also, 12 complaints were closed by the agent alone, against 1 in September. The weekly review should read all 12 of those, plus 30 random chats, checking for wrong answers, missed hand-overs and tone in Pidgin and Yoruba. For v3, I recommend finding where abandoned chats stop (usually after a long reply or a payment step) and adding a gentle follow-up template two hours later.",
  "note": "One concern, clearly named, makes the good numbers believable.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Containment rises but satisfaction falls. What's the likely problem?",
    "options": ["The agent is too fast", "It's keeping customers who needed a person", "Customers like it too much", "Nothing"],
    "answer": 1,
    "explanation": "High containment must come with good satisfaction and resolution."
  },
  {
    "prompt": "What should the agent give staff at a hand-over?",
    "options": ["Nothing; they can read the chat", "A summary: who, what they want, order number, what was tried, why handed over", "The customer's card details", "Its instructions"],
    "answer": 1,
    "explanation": "So staff act at once and the customer doesn't repeat themselves."
  },
  {
    "prompt": "Why compare v1 and v2 by intent and language, not only totals?",
    "options": ["It's more numbers", "The months had different mixes of customers and requests, which can hide real changes", "Totals are always wrong", "It's required by Meta"],
    "answer": 1,
    "explanation": "Compare like with like."
  },
  {
    "prompt": "Which measure can only a person reading chats provide?",
    "options": ["First response time", "Whether replies were wrong, harmful or rude", "Containment", "Sales"],
    "answer": 1,
    "explanation": "The weekly review catches what numbers can't."
  }
]
```
