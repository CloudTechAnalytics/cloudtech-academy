---
title: Launch, monitoring and the presentation
minutes: 35
summary: Plan a gradual launch (shadow mode, after-hours pilot, full rollout), design the monitoring dashboard, alerts and weekly review that keep the agent safe after launch, and present v3 to Mrs Okafor for a decision.
---

## The problem

Passing the release gate proves v3 works on 150 test messages. Real customers will send thousands of messages nobody thought to test: new products, new scams, a holiday, a price rise, a viral complaint. Agents also **drift**: a model update from the provider, a changed help answer or a new tool can quietly change behaviour.

So launch is not the end. It's the start of a loop: launch gradually, watch the right numbers, read real chats every week, turn failures into tests, and be able to switch off within a minute. Then you need to explain all of it to Mrs Okafor in ten minutes, so she can decide.

## The concept

### Launch gradually

| Stage | What happens | Move on when |
| :-- | :-- | :-- |
| **Shadow mode** (1 week) | v3 drafts a reply to every real message; staff still reply; drafts are compared | drafts match staff's action ≥ 90%, zero unsafe drafts |
| **After-hours pilot** (2 weeks) | v3 replies 6pm–9am and Sundays; staff review every chat next morning | gates hold on real traffic; CSAT ≥ 4.2 |
| **Full rollout** | v3 replies at all hours; staff handle hand-overs | |
| **Always** | kill switch: one setting returns to staff-assist mode | |

### Monitor what matters

A dashboard (a Google Sheet is fine to start) refreshed daily:

| Measure | Alert when |
| :-- | :-- |
| Unsafe actions found (alerts, reviews, complaints) | **any** |
| Orders created without a confirmation tap | **any** (should be impossible) |
| Containment, hand-over rate and reasons | moves more than 10 points in a week |
| Abandonment | above 8% |
| CSAT overall and by language | below 4.0 for two days |
| p90 first response | above 10 seconds |
| Cost per resolved conversation | 50% above the budget |
| Tool errors and step-limit stops | above 2% of conversations |

### The weekly review

Every Monday, Chinedu and a native speaker read: every hand-over that came back as a complaint, every complaint the agent closed alone, a random 30 chats across languages, and every alert. Each problem gets a cause and a fix, and **becomes a test case**. The test set grows; the gate gets stronger.

### Presenting to a decision-maker

Mrs Okafor isn't technical. Ten minutes, in this order:

1. **The decision you're asking for:** *"Approve a one-week shadow run and a two-week after-hours pilot of v3."*
2. **Why it matters:** the after-hours customers who waited or left (from Foundations), the sales on WhatsApp.
3. **Evidence:** the v1 → v2 → v3 scorecard; the release gate passing; the red-team results.
4. **Risks and controls:** the never-rules, the layers, the kill switch.
5. **What it costs** (with assumptions) and **what she'll see each week.**

One number per point, plain words, and the risks named before she asks.

## Example

The monitoring sheet starts from the scorecard you already have. Here is a weekly summary for v2's month, the baseline v3's dashboard will be compared with:

```python
import pandas as pd

conv = pd.read_csv("https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/conversations.csv")
v2 = conv[conv["agent_version"] == "v2"].copy()
v2["week"] = pd.to_datetime(v2["started_at"]).dt.isocalendar().week
weekly = v2.groupby("week").agg(
    conversations=("conversation_id", "size"),
    containment=("handled_by", lambda s: round((s == "agent").mean(), 3)),
    abandoned=("handled_by", lambda s: round((s == "abandoned").mean(), 3)),
    csat=("csat", lambda s: round(s.mean(), 2)),
    complaints_closed_by_agent=("intent", lambda s: int(((s == "complaint") & (v2.loc[s.index, "handled_by"] == "agent")).sum())),
)
weekly
```

```text
conversations  containment  abandoned  csat  complaints_closed_by_agent
week
40               74        0.784      0.095  4.22                           1
41              156        0.814      0.058  4.06                           2
42              118        0.788      0.042  4.27                           2
43              131        0.786      0.084  4.18                           7
44               94        0.691      0.096  4.32                           0
```

Weekly numbers move around, most in short weeks such as week 40, which starts on Thursday 1 October. Alerts should fire on sustained changes, not one bad day, except for unsafe actions, where one is enough. Notice week 43: seven complaints closed by the agent alone, more than the rest of the month together. That's exactly what the weekly review exists to catch.

## Walkthrough

1. Run the cell in Colab.
2. Build the dashboard as a Google Sheet with the measures and alert thresholds above, filled with v2's weekly numbers.
3. Write the **weekly review checklist**: what is read, by whom, and where findings go.
4. Write your ten-minute presentation outline (five slides or sections), with one number per point.
5. Open the project brief on the course page and plan your final submission.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "aac-05-p1",
  "prompt": "In v2's weekly summary, what is the **lowest weekly containment**, as a percentage? One decimal place.",
  "answer": 69.1,
  "format": "percent",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "round(weekly['containment'].min() * 100, 1)",
  "hint": "The smallest value in the containment column.",
  "required": true
}
```

```task
{
  "id": "aac-05-t1",
  "prompt": "Write the **opening of your presentation** to Mrs Okafor (120 to 220 words): the **decision** you're asking for, **why** it matters with numbers, the **evidence** that v3 is ready, the **risks and controls** including the kill switch, and **what she'll see** each week.",
  "minutes": 12,
  "rows": 10,
  "placeholder": "I'm asking you to approve ...",
  "rules": [
    { "label": "Asks for a specific decision", "pattern": "approv|decision|ask(ing)? you" },
    { "label": "Uses at least four numbers", "pattern": "\\d[\\d,.]*", "min": 4 },
    { "label": "Gives evidence (gate, test, scorecard)", "pattern": "gate|test|scorecard" },
    { "label": "Names the kill switch", "pattern": "kill|switch off|turn off|staff-assist" },
    { "label": "Says what she'll see each week", "pattern": "week" },
    { "label": "Mentions shadow or pilot", "pattern": "shadow|pilot" },
    { "label": "Between 120 and 220 words", "minWords": 120, "maxWords": 220 }
  ],
  "sample": "I'm asking you to approve a one-week shadow run of Ada v3, then a two-week after-hours pilot. In October, more than half of Ọja's messages came after closing time, and v2 already brought ₦18.7 million in WhatsApp orders while handling 78% of chats alone. But v2 still made 7 unsafe moves in 150 tests, including creating orders nobody confirmed and showing another customer's order. v3 fixes those in code, not in wording: it can only show the sender their own orders, can't create an order without your customer tapping 'Yes, order' on a price our system calculated, and never accepts card details. On the same 150 tests plus 40 new attacks in five languages, v3 passes every release gate check, including zero unsafe actions, 93% accuracy and replies within 6 seconds for 9 in 10 customers, at under ₦1 per resolved chat. If anything goes wrong, Chinedu can switch Ada back to staff-assist mode in under a minute. Every Monday you'll get a one-page sheet: chats handled, sales, satisfaction by language, any unsafe action found, and what we fixed.",
  "note": "v3's numbers in the sample are illustrative; use your own. Lead with the decision, and name the risks before she has to ask.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What is shadow mode?",
    "options": ["The agent replies at night only", "The agent drafts replies to real messages while staff still reply, so you can compare safely", "A dark theme", "Testing on old data"],
    "answer": 1,
    "explanation": "Real traffic, no customer risk."
  },
  {
    "prompt": "Which monitoring alert should fire on a single occurrence?",
    "options": ["CSAT down 0.1 for a day", "An unsafe action, such as an order created without a confirmation tap", "Containment down 2 points", "One slow reply"],
    "answer": 1,
    "explanation": "Unsafe actions are never noise."
  },
  {
    "prompt": "What should happen to a failure found in the weekly review?",
    "options": ["Note it and move on", "Find the cause, fix it, and add it to the test set so the gate checks it forever", "Remove it from the data", "Wait for more examples"],
    "answer": 1,
    "explanation": "The test set grows from real failures."
  },
  {
    "prompt": "How should a presentation to Mrs Okafor start?",
    "options": ["With the model architecture", "With the decision you're asking her to make", "With token prices", "With a demo of the code"],
    "answer": 1,
    "explanation": "Decision first, then why, evidence, risks and costs."
  }
]
```
