---
title: WhatsApp for business
minutes: 35
summary: Understand the WhatsApp Business app versus the WhatsApp Business Platform (Cloud API), providers, verification, opt-in, message categories and pricing, and the rules an agent must follow, using two months of Ọja's WhatsApp conversations.
---

## The problem

Ọja runs on WhatsApp. Customers find the shop through Instagram ads that open a WhatsApp chat, reply to order updates, and answer the occasional promotion. Until now three staff answered from one phone with the **WhatsApp Business app**.

You can't put an agent on that phone. The app is for people typing; it has no proper way for software to receive and send messages, and tools that automate it by pretending to be a phone break WhatsApp's rules and get numbers **banned**. To run an agent, Ọja has to move to the **WhatsApp Business Platform**, with its own rules, costs and approval steps. Getting this wrong can cost Ọja the number its customers know.

## The concept

### App or Platform?

| | WhatsApp Business **app** | WhatsApp Business **Platform** (Cloud API) |
| :-- | :-- | :-- |
| For | small businesses replying by hand | businesses using software, agents and teams |
| How messages are handled | a phone, or linked devices | your server, through Meta's API |
| Automation | quick replies, greeting and away messages | anything your code does |
| Cost | free | per message for some message types (below) |
| Setup | download it | Meta Business account, verified business, a phone number, a developer app or a provider |

A number can be moved from the app to the Platform (and some providers let a business keep using the app on the same number alongside the API), but plan the move carefully and check Meta's current migration steps.

### Getting onto the Platform

1. **Meta Business account** (business.facebook.com) for Ọja Electronics Ltd.
2. **Business verification**: upload CAC registration documents. Verified businesses get higher sending limits.
3. A **WhatsApp Business Account** with a phone number and an approved **display name** ("Ọja Electronics").
4. Either a **developer app** on Meta for Developers using the **Cloud API** directly, or a **Business Solution Provider (BSP)**, a company that resells access with dashboards, a shared team inbox, and support. Many Nigerian businesses use a BSP to get started faster.

### Who can you message?

- Customers who **message you first** can be replied to freely within a **24-hour customer service window** (lesson 2).
- To message someone first (an order update, a reminder, a promotion), you need their **opt-in**: they agreed to receive WhatsApp messages from Ọja, for example by ticking a box at checkout. Then you send an approved **template**.
- Spam gets your **quality rating** lowered and your sending limits cut. Customers can block or report you in one tap.

### Message categories and pricing

Meta sorts business-initiated **templates** into categories, priced per delivered message by the recipient's country:

| Category | What it's for | Ọja example |
| :-- | :-- | :-- |
| **Marketing** | promotions, offers, announcements | "Black Friday: Oraimo power banks ₦19,999 this weekend" |
| **Utility** | updates about something the customer did | "Your order OJ205876 has been dispatched" |
| **Authentication** | one-time codes | "Your Ọja login code is 482913" |
| **Service** | replies to the customer within the 24-hour window | the agent's normal answers |

Service replies within the window are free, and Meta has made utility templates sent inside an open window free too. Meta changes WhatsApp pricing and rules regularly (it moved from per-conversation to per-message pricing in 2025), so always check the **current rate card for Nigeria** in Meta's documentation before budgeting.

### WhatsApp's rules for AI

Meta's business policies apply to agents too: be clear it's a business account, give people a way to reach a **person**, respect opt-outs (*"STOP"*), don't send what they didn't opt in to, and keep within what's allowed for your industry. Meta has also restricted **general-purpose AI chatbots** (assistants that chat about anything) on the Business Platform, while allowing businesses to use AI for their own customer service and sales. Ọja's agent is firmly in the allowed category: it helps Ọja's own customers with Ọja's products. Check Meta's current WhatsApp Business policy when you design yours.

## Example

Ọja recorded every WhatsApp conversation for two months: September with agent **v1** and October with agent **v2**.

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/"
conv = pd.read_csv(base + "conversations.csv")
print(len(conv), "conversations")
conv[["conversation_id", "started_at", "agent_version", "entry", "language", "intent", "handled_by", "conversation_category"]].head()
```

```text
1200 conversations
  conversation_id        started_at agent_version    entry language            intent        handled_by conversation_category
0         WA00001  2026-09-01 06:24            v1  organic  english     price_enquiry             agent               service
1         WA00002  2026-09-01 07:19            v1  organic  english      order_status             agent               service
2         WA00003  2026-09-01 10:17            v1  organic  english  product_question             agent               service
3         WA00004  2026-09-01 10:19            v1  organic  english      order_status             agent               service
4         WA00005  2026-09-01 10:52            v1  organic   pidgin      order_status  agent_then_human               service
```

How did conversations start, and what would each cost?

```python
pd.crosstab(conv["entry"], conv["conversation_category"])
```

```text
conversation_category  marketing  service  utility
entry
ad_click                       0      314        0
broadcast_reply              104        0        0
order_update                   0        0      154
organic                        0      628        0
```

Organic messages and ad clicks start as **service** (the customer wrote first). Order updates are **utility** templates; promotions are **marketing**. Click-to-WhatsApp ads are worth a closer look: Meta has offered a free messaging period after a customer clicks one, and they bring buyers:

```python
conv.groupby("entry")["order_value_ngn"].agg(["count", "sum", "mean"]).round(0)
```

```text
count       sum     mean
entry
ad_click           314  10954500  34887.0
broadcast_reply    104   3137000  30163.0
order_update       154   3090500  20068.0
organic            628  16999500  27069.0
```

## Walkthrough

1. Run the cells in Colab.
2. Split the entry table by `agent_version`. Did the mix change between September and October?
3. Look up Meta's current WhatsApp pricing page and find the marketing and utility rates for Nigeria. Estimate October's template cost.
4. Write Ọja's **opt-in wording** for the checkout page: what customers agree to receive, and how to stop.
5. List three things Ọja must never do on WhatsApp (from this lesson's rules).

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-01-p1",
  "prompt": "What **percentage** of conversations started from a **click-to-WhatsApp ad** (entry **ad_click**)? One decimal place.",
  "answer": 26.2,
  "format": "percent",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "round((conv['entry'] == 'ad_click').mean() * 100, 1)",
  "hint": "Count entry == 'ad_click' and divide by all conversations.",
  "required": true
}
```

```answer
{
  "id": "wva-01-p2",
  "prompt": "What is the **average order value in naira** of conversations that started from an **ad_click**, counting conversations with no order as 0? Whole naira.",
  "answer": 34887,
  "format": "naira",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "round(conv.loc[conv['entry'] == 'ad_click', 'order_value_ngn'].mean())",
  "hint": "The mean column for ad_click in the entry table.",
  "explanation": "Ad clicks bring customers who are ready to buy, so the agent's speed and accuracy on them matter most.",
  "required": true
}
```

```task
{
  "id": "wva-01-t1",
  "prompt": "Write Mrs Okafor a short **plan for moving Ọja to the WhatsApp Business Platform**: the **steps** in order, whether to use a **provider (BSP)** or the Cloud API directly and **why**, how Ọja will collect **opt-in**, and **two risks** with how you'll avoid them.",
  "minutes": 10,
  "rows": 12,
  "placeholder": "1. Verify Ọja Electronics Ltd in Meta Business ...",
  "rules": [
    { "label": "Numbered steps", "pattern": "(^|\\n)\\s*\\d[.)]", "min": 3 },
    { "label": "Mentions verification", "pattern": "verif|CAC" },
    { "label": "Decides BSP or Cloud API, with a reason", "pattern": "(BSP|provider|Cloud API)[\\s\\S]*(because|since|so )" },
    { "label": "Covers opt-in", "pattern": "opt-?in|consent|agree" },
    { "label": "Names risks (ban, quality, spam, number, cost…)", "pattern": "risk|ban|quality|spam|block|cost|lose" }
  ],
  "sample": "1. Register Ọja Electronics Ltd in Meta Business and complete business verification with the CAC documents.\n2. Choose a provider and create the WhatsApp Business Account with the display name \"Ọja Electronics\".\n3. Move the current number (+234 801 234 5678) from the Business app to the Platform during a quiet Sunday, after exporting important chats.\n4. Connect the team inbox and test the agent on staff phones for a week.\n5. Submit templates for order updates and a monthly promotion.\nI'd start with a BSP, because it gives staff a shared inbox and support from day one, while our developer builds on the Cloud API underneath; we can move to the Cloud API directly once volume justifies it.\nOpt-in: a ticked box at checkout and in the first chat (\"Get order updates and offers on WhatsApp. Reply STOP anytime\").\nRisks: (1) losing the number customers know if the migration goes wrong; avoid it by following Meta's migration steps with the BSP on a quiet day. (2) A low quality rating from too many promotions; avoid it by sending marketing only to opted-in customers, at most twice a month, and honouring STOP immediately.",
  "note": "The number customers already know is Ọja's most valuable WhatsApp asset; protect it.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Why can't Ọja's agent run on the WhatsApp Business app on a phone?",
    "options": ["The app is too expensive", "The app has no proper API; automating it breaks WhatsApp's rules and risks a ban", "Phones can't use AI", "It's only for Android"],
    "answer": 1,
    "explanation": "Software needs the Business Platform (Cloud API)."
  },
  {
    "prompt": "\"Your order OJ205876 has been dispatched\" sent by Ọja first is which category?",
    "options": ["Marketing", "Utility", "Authentication", "Service"],
    "answer": 1,
    "explanation": "An update about something the customer did."
  },
  {
    "prompt": "What do you need before sending a customer a promotion they didn't ask for in chat?",
    "options": ["Nothing", "Their opt-in and an approved marketing template", "A phone call", "Their BVN"],
    "answer": 1,
    "explanation": "Opt-in plus an approved template; spam lowers your quality rating."
  },
  {
    "prompt": "Why check Meta's current pricing and policy pages before launch?",
    "options": ["They never change", "Meta changes WhatsApp pricing and rules regularly", "They're in the course already", "Only BSPs need to"],
    "answer": 1,
    "explanation": "Build from the current rules, not last year's."
  }
]
```
