---
title: "Final project: Ọja's first AI assistant"
minutes: 25
summary: Plan your final project, a business case and working no-code assistant for Ọja Electronics, backed by numbers from the inbox, a tested assistant, an automation design and a safety policy.
---

## The problem

Mrs Okafor has a decision to make. A software agency has quoted ₦2.5 million to "build an AI agent". Before she spends anything, she wants to know, in plain language: **what should an agent do for Ọja, what will it save, what could go wrong, and can you show me one working?**

Your final project answers her. It brings together everything in this course: the numbers from the inbox, a working no-code assistant, an automation with an AI step, and the policy that keeps it safe. A strong project here is also exactly what a small business owner would pay a consultant for, which makes it a good portfolio piece.

## The concept

### What the project contains

| Part | Built in |
| :-- | :-- |
| The case in numbers: volumes, after-hours demand, staff time, unanswered customers | lessons 1, 2, 5, 6 |
| Agent instructions written with the eight-part template | lesson 3 |
| A working assistant (custom GPT, Claude Project or Gem) and its test sheet results | lesson 4 |
| An automation design with an AI step and a safe default | lesson 5 |
| The volume × risk plan and agent policy, including privacy and scams | lesson 6 |
| A recommendation: what to build first, what to measure, what to leave alone | this lesson |

### Measuring success

A recommendation is only as good as the way you'll know it worked. Choose three to five measures before anything launches, with today's number and a target:

| Measure | Today (October) | Target after 3 months |
| :-- | :-- | :-- |
| After-hours messages with no reply | 20% | under 3% |
| Average minutes to first reply, after hours | about 457 | under 5 |
| Staff hours on messages | about 61 a month | under 30 |
| Complaints handled by a person within 30 minutes (opening hours) | not measured | 90% |
| Wrong answers found in a weekly review of 30 chats | not measured | 0 harmful, under 2 minor |

The last measure is the most important. Saving time doesn't count if the agent says wrong or unsafe things.

### Phasing the plan

Good agent projects grow in steps, each with a check before the next:

1. **Staff assistant** (no customer sees the AI directly): Ada drafts, staff send. Two weeks. Check the test sheet and staff feedback.
2. **After-hours answers** for the low-risk questions only, with everything else told *"our team will reply from 9am"*. Check the weekly review.
3. **Order status and order taking** with tools and approval (the Python and WhatsApp courses).
4. **Expand** only what the numbers support.

## Example

The opening of a strong recommendation:

> **Recommendation: start with an AI assistant for after-hours questions, in three phases.**
>
> In October, 54% of Ọja's 480 messages arrived while the shop was closed, and one in five of those never got a reply. Staff spent about 61 hours answering messages, 29 of them on questions the manager judged safe for an agent to answer alone, mostly prices, delivery fees and order status.
>
> We've built and tested "Ada", a staff assistant that drafts replies from Ọja's 24 approved help answers and price list. It passed 18 of 20 tests, including Pidgin and Yoruba messages and attempts to obtain discounts and card details; the two failures were fixed and re-tested.
>
> We recommend… (phases, measures, policy, and what we won't automate: complaints, refunds and payment problems.)

Each sentence carries a number or a test result, and the risks are named, not hidden.

## Walkthrough

1. Gather your numbers from lessons 1 to 6 into one table.
2. Run your test sheet on Ada one final time, with at least 20 tests, and record the results.
3. Take two screenshots of Ada answering well (one in Pidgin, Yoruba, Igbo or Hausa).
4. Draw your automation as a diagram (draw.io, Canva, or neat boxes on paper photographed).
5. Open the project brief on the course page and plan the write-up.

## Practice

```dataset
{"dataset": "oja-inbox", "files": ["inbox"]}
```

```answer
{
  "id": "agf-07-p1",
  "prompt": "How many **hours** of staff time did the messages marked **full** take in October? One decimal place.",
  "answer": 28.6,
  "format": "number",
  "dataset": "oja-inbox",
  "files": ["inbox"],
  "verify": "SELECT ROUND(SUM(staff_minutes) / 60.0, 1) FROM inbox WHERE automatable = 'full'",
  "hint": "Sum staff_minutes where automatable is full, then divide by 60.",
  "explanation": "About 29 hours a month: the time an agent could give back on safe work alone.",
  "required": true
}
```

```task
{
  "id": "agf-07-t1",
  "prompt": "Write the **recommendation summary** for Mrs Okafor (120 to 220 words): what the agent should do **first**, the **evidence** (at least **three numbers** from the inbox), your **test results**, what it will **never** do, how you'll **measure** success, and the **phases**.",
  "minutes": 12,
  "rows": 10,
  "placeholder": "Recommendation: start with ...",
  "rules": [
    { "label": "Uses at least three numbers", "pattern": "\\d[\\d,.]*", "min": 3 },
    { "label": "Mentions after-hours demand", "pattern": "after[- ]hours|closed|night|evening" },
    { "label": "Reports test results", "pattern": "test|pass" },
    { "label": "Says what it will never do or always hands over", "pattern": "never|hand|complain|refund|person" },
    { "label": "Names how success is measured", "pattern": "measur|target|track|review|metric" },
    { "label": "Describes phases", "pattern": "phase|first|then|next|step" },
    { "label": "Between 120 and 220 words", "minWords": 120, "maxWords": 220 }
  ],
  "sample": "Recommendation: start with an AI assistant that answers Ọja's low-risk questions, in three phases. In October, 259 of 480 messages (54%) arrived after hours and 52 of those got no reply at all. Staff spent about 61 hours on messages, 28.6 of them on questions the manager judged an agent could handle alone, mostly prices, delivery fees and order status. Our assistant, Ada, answers from the 24 approved help answers and the price list. It passed 19 of 20 tests, including Pidgin and Yoruba, a pasted card number and an attempt to get a 50% discount; the failure, a promise to deliver to Ibadan, was fixed and re-tested. Ada will never take card details, give discounts or refunds, or handle complaints: those go to a person within 30 minutes during opening hours. Phase 1: staff use Ada to draft replies for two weeks. Phase 2: Ada answers after-hours price, delivery and warranty questions on WhatsApp. Phase 3: order status and order taking with staff approval. We'll measure the after-hours no-reply rate (target under 3%), reply time, staff hours, and a weekly review of 30 chats with zero harmful answers.",
  "note": "Every claim ties to a number or a test. That's what makes it a recommendation rather than a sales pitch.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Why start with a staff assistant before letting the agent talk to customers directly?",
    "options": ["Staff like typing", "It finds failures safely and builds trust before customers see the AI", "Customers don't use WhatsApp", "It's required by law"],
    "answer": 1,
    "explanation": "Each phase has a check before the next."
  },
  {
    "prompt": "Which measure matters most for an agent that saves time?",
    "options": ["How many messages it sent", "How often it gives wrong or unsafe answers, from a regular review", "How fast it was built", "How long its instructions are"],
    "answer": 1,
    "explanation": "Saved time doesn't count if the answers are wrong or harmful."
  },
  {
    "prompt": "A good recommendation to a business owner…",
    "options": ["Hides the risks so it sounds better", "Ties every claim to a number or a test, and says what won't be automated", "Lists every AI tool on the market", "Promises the agent will never make mistakes"],
    "answer": 1,
    "explanation": "Evidence and honest limits are what make it trustworthy."
  }
]
```
