---
title: Messages, webhooks, templates and the 24-hour window
minutes: 30
summary: Follow a WhatsApp message from a customer's phone to your server and back - verify the webhook, check the signature, parse the message, ignore duplicates, reply through the Cloud API, and use templates when the 24-hour window has closed.
---

## The problem

Ọja is on the Platform. Now the developer has to wire the agent to it. Three things went wrong on the first test day:

1. Some customers got **two replies** to one message.
2. A reply sent on Monday morning to a customer who wrote at 8pm on Saturday **failed** with an error about a "re-engagement message".
3. Someone found the webhook address and posted a **fake message** to it, and the agent replied to a number that never wrote.

Each is a well-known WhatsApp integration mistake with a well-known fix. In this lesson you'll learn how messages flow, and write the code that handles them correctly.

## The concept

![A customer's message goes to Meta's Cloud API, which posts it to your webhook; your server replies 200 OK at once, runs the agent with its tools, and calls the send-message API; Meta delivers the reply, and delivery and read receipts come back to the webhook. Within 24 hours of the customer's last message you can reply freely; after that only approved templates.](/images/courses/whatsapp-agents/whatsapp-flow.svg "One round trip, and the rule that governs it.")

### Webhooks: WhatsApp calls you

A **webhook** is a web address on your server that Meta calls whenever something happens: a new message, or a status update (sent, delivered, read, failed) for a message you sent. You give Meta the address once.

**Verification.** When you register the address, Meta sends a `GET` request with `hub.mode=subscribe`, a `hub.verify_token` (a secret you chose) and a `hub.challenge`. If the token matches, you reply with the challenge, proving the address is yours.

**Signatures.** Every message Meta posts carries a header `X-Hub-Signature-256`: a code made from the request body and your **app secret**. Your server recomputes it and **rejects** anything that doesn't match. That's the fix for problem 3: fake messages don't have a valid signature.

**Reply fast, work after.** Reply `200 OK` within a few seconds, then do the slow work (the agent) in the background. If you're slow, Meta assumes delivery failed and **retries**, which is one cause of problem 1.

**Deduplicate.** Every message has a unique ID (`wamid...`). Keep the IDs you've handled and skip repeats. Webhooks can be delivered more than once, so this is required, not optional.

### Sending: the Cloud API

To reply, your server sends a `POST` to Meta's Graph API with your **access token**:

```python norun
import requests, os

PHONE_NUMBER_ID = os.environ["WA_PHONE_NUMBER_ID"]
TOKEN = os.environ["WA_ACCESS_TOKEN"]          # never hard-code tokens

def send_text(to, body):
    return requests.post(
        f"https://graph.facebook.com/v21.0/{PHONE_NUMBER_ID}/messages",   # use the current API version
        headers={"Authorization": f"Bearer {TOKEN}"},
        json={"messaging_product": "whatsapp", "to": to, "type": "text", "text": {"body": body}},
        timeout=10,
    )
```

### The 24-hour window

When a customer messages you, a **customer service window** opens for **24 hours** from their **latest** message. Inside it you can send any reply (text, images, buttons). Outside it, you can only send an approved **template**. That's problem 2: the customer wrote at 8pm on Saturday, the reply was queued for Monday morning when staff could check it, and by then the window had closed.

So an agent must check the window before sending, and if it's closed, use a template such as:

```text
Template: order_followup (utility, English)
"Hello {{1}}, this is Ọja Electronics about your message on {{2}}. Reply to this message and we'll continue."
```

### Templates

Templates are written in advance, submitted to Meta, and approved per **category** (marketing, utility, authentication). They have **variables** (`{{1}}`), and may include buttons. Rules of thumb: utility templates must be about a transaction the customer made; don't slip promotions into them, or Meta may re-categorise or reject them.

## Example

Here is a real-shaped webhook body for a text message, as Meta posts it:

```python
import json, hmac, hashlib

body = json.dumps({
  "object": "whatsapp_business_account",
  "entry": [{"id": "1029384756", "changes": [{"field": "messages", "value": {
      "messaging_product": "whatsapp",
      "metadata": {"display_phone_number": "2348012345678", "phone_number_id": "PNID123"},
      "contacts": [{"profile": {"name": "Tunde"}, "wa_id": "2348049870741"}],
      "messages": [{"from": "2348049870741", "id": "wamid.HBgN001", "timestamp": "1793474400",
                    "type": "text", "text": {"body": "Has my order OJ205876 left?"}}]}}]}]
}).encode()

APP_SECRET = b"test-secret-from-colab-secrets"
signature = "sha256=" + hmac.new(APP_SECRET, body, hashlib.sha256).hexdigest()

def valid_signature(raw_body, header):
    expected = "sha256=" + hmac.new(APP_SECRET, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header or "")

print("genuine:", valid_signature(body, signature))
print("forged:", valid_signature(body.replace(b"Tunde", b"Hacker"), signature))
```

```text
genuine: True
forged: False
```

Changing one word breaks the signature, so a forged or altered message is rejected. Now parse the messages out of a body, skipping status updates and duplicates:

```python
from datetime import datetime, timezone

handled = set()

def incoming_messages(raw_body):
    data = json.loads(raw_body)
    out = []
    for entry in data.get("entry", []):
        for change in entry.get("changes", []):
            for m in change["value"].get("messages", []):  # status updates have "statuses" instead
                if m["id"] in handled:
                    continue
                handled.add(m["id"])
                text = m["text"]["body"] if m["type"] == "text" else f"[{m['type']}]"
                sent = datetime.fromtimestamp(int(m["timestamp"]), tz=timezone.utc)
                out.append({"from": m["from"], "id": m["id"], "text": text, "sent_utc": sent})
    return out

print(incoming_messages(body))
print(incoming_messages(body))  # the same webhook delivered again
```

```text
[{'from': '2348049870741', 'id': 'wamid.HBgN001', 'text': 'Has my order OJ205876 left?', 'sent_utc': datetime.datetime(2026, 10, 31, 19, 20, tzinfo=datetime.timezone.utc)}]
[]
```

The retry produced nothing, so the customer gets one reply. Finally, the window check the agent runs before every send:

```python
from datetime import timedelta

def window_open(last_customer_message_utc, now_utc):
    return now_utc - last_customer_message_utc < timedelta(hours=24)

last = datetime(2026, 10, 31, 19, 0, tzinfo=timezone.utc)     # 8pm in Lagos (UTC+1)
for hours_later in [1, 13, 23.5, 24.5]:
    now = last + timedelta(hours=hours_later)
    print(f"{hours_later:>5} h later: {'free-form reply' if window_open(last, now) else 'template only'}")
```

```text
1 h later: free-form reply
   13 h later: free-form reply
 23.5 h later: free-form reply
 24.5 h later: template only
```

## Walkthrough

1. Run the cells in Colab.
2. Write a body with an **image** message and a **status** update (`"statuses": [{"id": "wamid...", "status": "read"}]`). Check `incoming_messages` handles both without crashing.
3. Write the `GET` verification handler: given `mode`, `token` and `challenge`, return the challenge only when the token matches your secret.
4. Write a template for "payment received" and decide its category.
5. Using the conversations data, find the median `first_response_seconds` for v1 and v2.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-02-p1",
  "prompt": "How many conversations were started by Ọja with a **utility** template (order updates)?",
  "answer": 154,
  "format": "number",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "int((pd.read_csv('https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/conversations.csv')['conversation_category'] == 'utility').sum())",
  "hint": "Load conversations.csv and count conversation_category == 'utility'.",
  "required": true
}
```

```answer
{
  "id": "wva-02-p2",
  "prompt": "What was the **median first response time in seconds** for agent **v2**?",
  "answer": 5,
  "format": "number",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "pd.read_csv('https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/conversations.csv').query(\"agent_version == 'v2'\")['first_response_seconds'].median()",
  "hint": "Filter agent_version == 'v2' and take the median of first_response_seconds.",
  "explanation": "Five seconds, any hour of the day, against the hours customers waited for staff after closing time in the Foundations inbox.",
  "required": true
}
```

```task
{
  "id": "wva-02-t1",
  "prompt": "Write the **webhook handling checklist** for Ọja's developer, covering: **verification**, **signatures**, **replying fast**, **duplicates**, **status updates**, the **24-hour window**, and where **tokens and secrets** are kept.",
  "minutes": 8,
  "rows": 10,
  "placeholder": "1. Verification: ...\n2. Signatures: ...",
  "rules": [
    { "label": "Verification (hub.challenge, verify token)", "pattern": "verif|challenge" },
    { "label": "Signature check", "pattern": "signature|hmac|sha256" },
    { "label": "Reply 200 fast and process in the background", "pattern": "200|fast|background|queue|seconds" },
    { "label": "Duplicates handled by message ID", "pattern": "duplicat|dedup|wamid|message id|already" },
    { "label": "24-hour window and templates", "pattern": "24|window" },
    { "label": "Secrets kept out of code", "pattern": "secret|environment|env|vault|never hard" }
  ],
  "sample": "1. Verification: answer Meta's GET with hub.challenge only when hub.verify_token matches our secret.\n2. Signatures: recompute X-Hub-Signature-256 with the app secret over the raw body; reject with 401 if it doesn't match (compare with hmac.compare_digest).\n3. Speed: return 200 within a second and put the message on a queue; the agent runs in the background.\n4. Duplicates: store each wamid we've handled for 7 days and skip repeats.\n5. Status updates: record sent, delivered, read and failed against our message IDs; alert staff on failed sends.\n6. Window: before sending, check the customer's last message was under 24 hours ago; otherwise send the approved order_followup template.\n7. Secrets: the access token, app secret and verify token live in environment variables or a secrets manager, never in code or Git, and the token is rotated if anyone leaves.",
  "note": "Each item maps to one of the three first-day failures, or a quieter one waiting to happen.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Customers sometimes get two replies to one message. What's the most likely fix?",
    "options": ["A faster model", "Deduplicate by message ID and reply 200 quickly so Meta doesn't retry", "Shorter replies", "A new phone number"],
    "answer": 1,
    "explanation": "Webhooks can be delivered more than once."
  },
  {
    "prompt": "What does checking X-Hub-Signature-256 protect against?",
    "options": ["Slow replies", "Forged or altered webhook requests that didn't come from Meta", "Spam from customers", "High prices"],
    "answer": 1,
    "explanation": "Only Meta knows your app secret's signature for the body."
  },
  {
    "prompt": "The customer's last message was 26 hours ago. What can you send?",
    "options": ["Any text", "Only an approved template", "Nothing ever again", "An image only"],
    "answer": 1,
    "explanation": "Outside the 24-hour window, templates only."
  },
  {
    "prompt": "Where should the WhatsApp access token live?",
    "options": ["In the Python file", "In environment variables or a secrets manager", "In a WhatsApp message to the developer", "In the template"],
    "answer": 1,
    "explanation": "Never in code or version control."
  }
]
```
