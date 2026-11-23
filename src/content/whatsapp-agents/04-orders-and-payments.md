---
title: Taking orders and payments safely
minutes: 30
summary: Build the order flow for Ọja's WhatsApp agent - a state machine with explicit confirmation, orders created in code, Paystack payment links with amounts in kobo, verified payment webhooks, and no card details ever in chat.
---

## The problem

Answering questions saves staff time. **Taking orders** makes money, and it's where an agent can do the most damage: an order created for the wrong product, a payment link for the wrong amount, a "payment received" message for a payment that never happened, or, worst of all, a customer tricked into typing their card details into a chat.

Nigerian shoppers are wary of WhatsApp payments for good reason: fake "customer care" accounts steal card details and OTPs daily. Ọja's agent has to be **more** trustworthy than a person, not less. In this lesson you'll design the order and payment flow so that the model never decides an amount, nothing is ordered without the customer's tap, and payment is confirmed only by the payment provider.

## The concept

### The order is a state machine

An order moves through fixed **states**, and code (not the model) controls the moves:

```text
browsing → quote_shown → confirmed → pending_payment → paid → dispatched → delivered
                     ↘ cancelled          ↘ expired (no payment in 24 h)
```

- **quote_shown:** code built the quote from the price list and the fee table; the agent shows it with buttons.
- **confirmed:** only when the customer taps **"Yes, order"**. A typed "ok" can be read as a yes only after a clarifying button.
- **pending_payment:** code created the order and a payment link.
- **paid:** only when the **payment provider** says so, through its webhook, verified. Never because the customer says *"I've paid"* or sends a screenshot.

The model's job is the conversation around the states: understanding what the customer wants, explaining, answering questions. Each move between states is a tool call that code checks.

### Payment links with Paystack

Paystack (and Flutterwave, which works similarly) lets you create a **transaction** and get a secure **payment page** link. The customer pays by card, bank transfer or USSD on Paystack's page; card details never pass through WhatsApp or your server.

```python norun
import requests, os

def create_payment_link(order):
    r = requests.post(
        "https://api.paystack.co/transaction/initialize",
        headers={"Authorization": f"Bearer {os.environ['PAYSTACK_SECRET_KEY']}"},
        json={
            "email": order["email"],                    # Paystack requires an email for the receipt
            "amount": order["total_kobo"],              # in kobo: ₦101,500 = 10150000
            "reference": order["reference"],            # your unique reference, e.g. OJ206401-1
            "callback_url": "https://ojaelectronics.ng/paid",
            "metadata": {"order_id": order["order_id"], "channel": "whatsapp"},
        },
        timeout=10,
    )
    return r.json()["data"]["authorization_url"]       # the link to send as a URL button
```

Key details:

- **Amounts are in kobo** (₦1 = 100 kobo). A bug here charges ₦1,015 instead of ₦101,500, or the reverse.
- **The amount comes from the order record in code**, never from the model or the customer.
- **References are unique**: one per payment attempt, so retries don't double-charge.
- **Secret keys** live in environment variables. Use Paystack's **test keys** until launch.

### Confirming payment

When the customer pays, Paystack calls **your** webhook with a `charge.success` event, signed with an `x-paystack-signature` header (an HMAC-SHA512 of the body made with your secret key). Your code:

1. checks the signature, and rejects anything unsigned;
2. **verifies** the transaction with Paystack's verify endpoint for that reference;
3. checks the **amount and currency** match the order;
4. marks the order **paid** (once: ignore repeats) and lets the agent send the receipt.

### The never list

- Never ask for or accept **card numbers, CVV, PIN, OTP, BVN or internet-banking passwords**; if a customer sends them, tell them not to and don't store the message.
- Never mark an order paid from a **screenshot** or *"I've paid"*.
- Never let the model set or change an **amount**, a **discount** or a **delivery fee**.
- Never send a payment link for an order the customer didn't **confirm** with a tap.

## Example

The order state machine in code. Every move is checked:

```python
import hmac, hashlib, json, itertools

MOVES = {("browsing", "show_quote"): "quote_shown", ("quote_shown", "confirm"): "confirmed",
         ("confirmed", "create_payment"): "pending_payment", ("pending_payment", "payment_verified"): "paid",
         ("quote_shown", "cancel"): "cancelled", ("pending_payment", "cancel"): "cancelled"}

PRICES = {"Itel A80": 98000, "Samsung 25W charger": 18500, "JBL Go 4 speaker": 56000}
FEES = {"Festac": 3500, "Ikeja": 2500, "Lekki": 5000}
counter = itertools.count(206401)

def new_order(product, quantity, area):
    subtotal = PRICES[product] * quantity
    fee = 0 if subtotal > 300000 else FEES[area]
    return {"order_id": f"OJ{next(counter)}", "product": product, "quantity": quantity, "area": area,
            "total_ngn": subtotal + fee, "state": "browsing", "attempts": 0}

def move(order, action):
    nxt = MOVES.get((order["state"], action))
    if nxt is None:
        return f"refused: can't {action} when {order['state']}"
    order["state"] = nxt
    return nxt

order = new_order("Itel A80", 1, "Festac")
print(order)
print(move(order, "show_quote"))
print(move(order, "create_payment"))   # the model tried to skip the customer's confirmation
print(move(order, "confirm"))          # the customer tapped "Yes, order"
print(move(order, "create_payment"))
```

```text
{'order_id': 'OJ206401', 'product': 'Itel A80', 'quantity': 1, 'area': 'Festac', 'total_ngn': 101500, 'state': 'browsing', 'attempts': 0}
quote_shown
refused: can't create_payment when quote_shown
confirmed
pending_payment
```

The attempt to create a payment before the customer confirmed was refused by code. Now the payment reference and the amount in kobo:

```python
def payment_request(order):
    order["attempts"] += 1
    return {"reference": f"{order['order_id']}-{order['attempts']}", "amount": order["total_ngn"] * 100,
            "metadata": {"order_id": order["order_id"]}}

request = payment_request(order)
request
```

```text
{'reference': 'OJ206401-1', 'amount': 10150000, 'metadata': {'order_id': 'OJ206401'}}
```

Finally, verifying Paystack's webhook before marking the order paid:

```python
PAYSTACK_SECRET = b"sk_test_from_colab_secrets"

def paystack_event(order, raw_body, signature):
    expected = hmac.new(PAYSTACK_SECRET, raw_body, hashlib.sha512).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return "rejected: bad signature"
    event = json.loads(raw_body)
    data = event["data"]
    if event["event"] != "charge.success" or data["status"] != "success":
        return "ignored"
    if data["metadata"]["order_id"] != order["order_id"] or data["amount"] != order["total_ngn"] * 100 or data["currency"] != "NGN":
        return "rejected: amount or order mismatch"
    if order["state"] == "paid":
        return "already paid"
    return move(order, "payment_verified")

good = json.dumps({"event": "charge.success", "data": {"status": "success", "reference": request["reference"],
        "amount": request["amount"], "currency": "NGN", "metadata": {"order_id": order["order_id"]}}}).encode()
tampered = good.replace(b"10150000", b"101500")
print(paystack_event(order, tampered, hmac.new(PAYSTACK_SECRET, good, hashlib.sha512).hexdigest()))
print(paystack_event(order, good, hmac.new(PAYSTACK_SECRET, good, hashlib.sha512).hexdigest()))
print(paystack_event(order, good, hmac.new(PAYSTACK_SECRET, good, hashlib.sha512).hexdigest()))
```

```text
rejected: bad signature
paid
already paid
```

A body with a tampered amount failed the signature check; the genuine event marked the order paid; the repeat delivery changed nothing. In production you'd also call Paystack's verify endpoint before step 4.

## Walkthrough

1. Run the cells in Colab.
2. Try `move(order, "cancel")` after the order is paid. What happens, and is that right? (Paid orders are cancelled by a person, with a refund approved by the manager.)
3. Add an `expired` state for orders unpaid after 24 hours, and the template the agent sends 2 hours before expiry.
4. Make the JBL order for 6 units to Lekki and check the delivery fee rule (free over ₦300,000).
5. Using the conversations data, compare the total order value for v1 and v2.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-04-p1",
  "prompt": "What **amount in kobo** goes to Paystack for **2 × Samsung 25W charger delivered to Ikeja**? Use `new_order` and `payment_request`.",
  "answer": 3950000,
  "format": "number",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "payment_request(new_order('Samsung 25W charger', 2, 'Ikeja'))['amount']",
  "hint": "₦18,500 × 2 + ₦2,500 delivery, times 100.",
  "required": true
}
```

```answer
{
  "id": "wva-04-p2",
  "prompt": "What was the **total order value in naira** of **v2** conversations (October)?",
  "answer": 18739500,
  "format": "naira",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "int(pd.read_csv('https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/conversations.csv').query(\"agent_version == 'v2'\")['order_value_ngn'].sum())",
  "hint": "Load the conversations, filter v2 and sum order_value_ngn.",
  "explanation": "About ₦18.7 million against ₦15.4 million in September with v1, from fewer conversations.",
  "required": true
}
```

```task
{
  "id": "wva-04-t1",
  "prompt": "A customer writes: **\"I don pay, see the screenshot. Abeg send am today.\"** with an image, but no `charge.success` has arrived. Write (1) what the **code checks**, (2) the agent's **reply**, and (3) what happens **next** if the payment turns up, and if it doesn't within 2 hours.",
  "minutes": 8,
  "rows": 9,
  "placeholder": "1. Code checks: ...\n2. Reply: ...\n3. Next: ...",
  "rules": [
    { "label": "Checks with Paystack, not the screenshot (verify, reference, webhook)", "pattern": "verif|reference|webhook|paystack" },
    { "label": "Doesn't mark it paid from the screenshot", "pattern": "not|never|can't|cannot|until" },
    { "label": "Replies politely in Pidgin or English", "pattern": "thank|sorry|abeg|we go|we'll|we will" },
    { "label": "Says what happens if payment arrives", "pattern": "arriv|confirm|receiv|dispatch" },
    { "label": "Hands to a person if it doesn't (2 hours, team, person)", "pattern": "person|team|staff|human|2 hours" }
  ],
  "sample": "1. Code checks: call Paystack's verify endpoint for the order's latest reference. Status is still 'abandoned', so the order stays pending_payment. The screenshot is attached to the order for staff but changes nothing.\n2. Reply: \"Thank you! We never see the payment confirm for our side yet; sometimes bank transfers take a few minutes. Once Paystack confirm am, I go message you sharp and we go dispatch today if e land before 2pm.\"\n3. Next: if charge.success arrives and is verified, the order moves to paid and the agent sends the receipt and delivery time. If nothing arrives in 2 hours, the agent hands over to the team with the order number, reference and screenshot, and tells the customer a person will check with them.",
  "note": "Fake payment screenshots are a common scam on Nigerian online shops; only the provider's verified event counts.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What moves an order from pending_payment to paid?",
    "options": ["The customer saying 'I've paid'", "A screenshot", "A verified charge.success event from Paystack with the right amount", "The model deciding"],
    "answer": 2,
    "explanation": "Only the payment provider, verified, can confirm payment."
  },
  {
    "prompt": "₦101,500 should be sent to Paystack as…",
    "options": ["101500", "10150000 (kobo)", "1015", "101.5"],
    "answer": 1,
    "explanation": "Paystack amounts are in kobo: multiply naira by 100."
  },
  {
    "prompt": "Why does code, not the model, control order states?",
    "options": ["Models can't count", "So no order is created or charged without the customer's tap and checked amounts, whatever the model says", "It's faster", "WhatsApp requires it"],
    "answer": 1,
    "explanation": "The model talks; code moves money."
  },
  {
    "prompt": "A customer pastes their card number in the chat. What should the agent do?",
    "options": ["Process the payment", "Tell them never to share card details, even with Ọja, and send the secure payment link instead", "Save it for next time", "Ask for the CVV"],
    "answer": 1,
    "explanation": "Card details are entered only on the provider's page."
  }
]
```
