---
title: Conversation design for WhatsApp
minutes: 40
summary: Design conversations that work on a phone - greetings and disclosure, short messages, buttons and lists, English, Pidgin, Yoruba, Igbo and Hausa, clarifying questions and fallbacks - and see from real data which customers the first agent failed.
---

## The problem

Agent v1 answered correctly most of the time, yet customers abandoned it or asked for a person. Reading the chats, Chinedu found:

- replies of 150 words with bullet points, on a phone screen;
- three questions in one message (*"Which model, which colour, and where should we deliver?"*);
- replies in English to customers who wrote in Pidgin or Hausa;
- *"I didn't understand that"* three times in a row, then nothing.

The agent's **brain** was fine. Its **conversation design** wasn't. On WhatsApp, how something is said, and how many taps it takes, decides whether a customer buys.

## The concept

### Write for a phone

- **Short.** Under 60 words; one idea per message. Split long answers into two messages, or offer *"Want the details?"*
- **One question at a time.** Ask the next one after the answer.
- **No tables or markdown headings**; WhatsApp shows *single asterisks* as bold and that's about it.
- **Prices the Nigerian way:** ₦189,000, not NGN 189000.00.
- **Greet and disclose:** *"Good evening! I'm Ada, Ọja's virtual assistant. I can help with prices, orders and delivery, or get you a person."*

### Buttons and lists

WhatsApp's **interactive messages** reduce typing and mistakes:

| Type | Limits | Use for |
| :-- | :-- | :-- |
| **Reply buttons** | up to 3 buttons, short titles | yes/no, confirm order, choose delivery or pickup |
| **List message** | a button that opens up to 10 rows | choosing a product or area |
| **Call-to-action URL button** | 1 link | "Pay securely" (the Paystack link) |
| **WhatsApp Flows** | multi-screen forms | longer forms such as a business quote request |

```python norun
interactive = {
  "messaging_product": "whatsapp", "to": "2348049870741", "type": "interactive",
  "interactive": {"type": "button",
    "body": {"text": "Itel A80, ₦98,000, delivery to Festac ₦3,500. Total ₦101,500. Shall I create the order?"},
    "action": {"buttons": [{"type": "reply", "reply": {"id": "confirm_order", "title": "Yes, order"}},
                           {"type": "reply", "reply": {"id": "change_order", "title": "Change"}},
                           {"type": "reply", "reply": {"id": "talk_to_person", "title": "Talk to a person"}}]}}}
```

Button taps arrive at your webhook with the button's `id`, so code knows exactly what was chosen, with no guessing from free text. Use them for anything that commits money.

### Languages

About four in ten of Ọja's conversations aren't in English. Rules:

1. **Reply in the customer's language**, and keep it if they switch mid-chat.
2. **Pidgin** is natural for many customers; models handle it well, but test your instructions with real Pidgin, not textbook phrases.
3. **Yoruba, Igbo and Hausa**: models are weaker, especially with tone marks and less common words. Keep messages simple, use buttons more, and have a native speaker review a sample of chats every week.
4. **Prices, order numbers and dates** stay in digits in every language.
5. Never fake a language: if the agent isn't confident, offer English or a person who speaks it.

### Clarify, then fall back

When a message is unclear:

1. **Ask one clarifying question**, offering options: *"Do you mean the Oraimo FreePods 4 (₦28,500) or the Oraimo Watch 5 (₦42,000)?"* (buttons).
2. If still unclear, **hand over**: *"Let me get a member of our team to help. They'll reply within 30 minutes."*

Never loop *"I didn't understand"*. Two misses, then a person.

### Voice notes and images

Many Nigerian customers send **voice notes** and **photos** (*"this is the charger I want"*). Your webhook receives them as media with an ID; download them with the API, then transcribe voice notes with speech-to-text (lesson 6) and describe images with a vision-capable model, or route them to a person until you support them. Don't ignore them.

## Example

How did v1 and v2 do for each language? *Containment* here means the agent handled the whole conversation without a person:

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/"
conv = pd.read_csv(base + "conversations.csv")
conv["agent_alone"] = conv["handled_by"] == "agent"

table = conv.pivot_table(index="language", columns="agent_version", values="agent_alone", aggfunc="mean").round(3)
table["conversations"] = conv["language"].value_counts()
table.sort_values("conversations", ascending=False)
```

```text
agent_version     v1     v2  conversations
language
english        0.678  0.783            713
pidgin         0.572  0.764            310
yoruba         0.562  0.808            100
igbo           0.565  0.739             46
hausa          0.286  0.765             31
```

v1 struggled most with **Hausa** and the Nigerian languages generally. v2 added replies in the customer's language, buttons for confirmations, and clearer fallbacks, and the gap almost closed. Now the length of conversations:

```python
conv.groupby("agent_version")["messages"].mean().round(2)
```

```text
agent_version
v1    8.47
v2    7.20
Name: messages, dtype: float64
```

Fewer messages per conversation in v2: buttons and one-question-at-a-time replies get customers to an answer faster.

## Walkthrough

1. Run the cells in Colab.
2. Compare satisfaction (`csat`) by language and version. Where is it still lowest?
3. Rewrite this v1 reply for WhatsApp, in Pidgin: *"Thank you for your enquiry. The Samsung Galaxy A16 is available at a price of NGN 245,000.00. We offer delivery to all areas within Lagos State at varying costs. Please let us know your preferred delivery location, colour preference, and whether you would like to proceed."*
4. Design a **list message** for choosing a delivery area, grouped so it fits in 10 rows.
5. Write the agent's **greeting** in English, Pidgin, Yoruba, Igbo and Hausa, and mark which ones a native speaker should check.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-03-p1",
  "prompt": "For **v1**, what share of **Hausa** conversations did the agent handle alone, as a percentage? One decimal place.",
  "answer": 28.6,
  "format": "percent",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "round(table.loc['hausa', 'v1'] * 100, 1)",
  "hint": "The hausa row, v1 column of the table.",
  "required": true
}
```

```answer
{
  "id": "wva-03-p2",
  "prompt": "What percentage of all conversations were **not in English**? One decimal place.",
  "answer": 40.6,
  "format": "percent",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "round((conv['language'] != 'english').mean() * 100, 1)",
  "hint": "Count language != 'english' and divide by all conversations.",
  "explanation": "Two in five customers. An English-only agent fails a large part of Ọja's market.",
  "required": true
}
```

```task
{
  "id": "wva-03-t1",
  "prompt": "Design the conversation for a customer who writes **\"abeg i wan buy charger\"**: write each message the agent sends and what the customer taps or types, until the order is confirmed or handed over. Use at least one **button or list**, ask **one question at a time**, reply in **Pidgin**, and include the **fallback** if the customer's answer is unclear twice.",
  "minutes": 12,
  "rows": 14,
  "placeholder": "Agent: ...\n[Buttons: ...]\nCustomer taps: ...",
  "rules": [
    { "label": "Several turns (at least 6 lines)", "minLines": 6 },
    { "label": "Uses buttons or a list", "pattern": "button|list|tap|\\[" },
    { "label": "Uses Pidgin (abeg, wan, dey, na, una, sharp…)", "pattern": "abeg|wan|dey|una|na |sharp|wetin|fit" },
    { "label": "Shows a price in naira", "pattern": "₦\\s?\\d" },
    { "label": "Includes the fallback to a person", "pattern": "person|team|human|staff" }
  ],
  "sample": "Agent: Good evening! I be Ada, Ọja virtual assistant. Which kind charger you dey find?\n[List: Samsung 25W ₦18,500 · Anker 65W (laptop/phone) ₦39,500 · Type-C cable ₦3,500 · Something else]\nCustomer taps: Samsung 25W ₦18,500\nAgent: Correct choice! E dey for stock. Where we go deliver am?\n[List of areas: Ikeja · Yaba/Surulere · Lekki/VI · Ajah · Other area]\nCustomer taps: Yaba/Surulere\nAgent: Delivery na ₦3,500, so total na ₦22,000. Make I create the order?\n[Buttons: Yes, order · Change · Talk to a person]\nCustomer taps: Yes, order\nAgent: Done! Order OJ206401 don create. I go send you secure Paystack link to pay. We no go ever ask for your card details for chat. 🙏\nFallback: if the customer types something unclear twice (e.g. 'the one for my phone' with no model), Agent: 'Make I bring person from our team to help you. Dem go reply within 30 minutes.' and hands over with a note.",
  "note": "Every money step is a button tap, which code can read exactly.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Which reply suits WhatsApp best?",
    "options": ["A 150-word reply with a table", "A short message with one question and buttons for the choices", "Three questions at once to save time", "A PDF attachment"],
    "answer": 1,
    "explanation": "Short, one question, tap instead of type."
  },
  {
    "prompt": "Why use a reply button for 'confirm order' rather than reading 'yes' from free text?",
    "options": ["Buttons look nicer", "The button's ID tells code exactly what was chosen, with no guessing", "Free text is charged extra", "Customers can't type"],
    "answer": 1,
    "explanation": "Anything that commits money should be unambiguous."
  },
  {
    "prompt": "A customer writes in Hausa and the agent isn't confident in Hausa. What should it do?",
    "options": ["Reply in English without saying anything", "Reply simply, use buttons, and offer a person who speaks Hausa or English", "Ignore the message", "Translate badly"],
    "answer": 1,
    "explanation": "Don't fake a language; make it easy to reach a person."
  },
  {
    "prompt": "The agent hasn't understood two messages in a row. What next?",
    "options": ["Say 'I didn't understand' again", "Hand over to a person with a note", "End the chat", "Send the price list"],
    "answer": 1,
    "explanation": "Two misses, then a person."
  }
]
```
