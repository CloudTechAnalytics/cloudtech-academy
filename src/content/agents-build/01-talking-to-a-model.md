---
title: Talking to a model from Python
minutes: 35
summary: Call a language model from Python, understand messages, roles, tokens, stop reasons and cost, and work out what Ọja's agent conversations really cost from recorded model calls.
---

## The problem

In AI Agents Foundations you built Ada without code. Ọja's manager Chinedu now wants the real thing: an agent that runs on its own, reads live orders and stock, and replies on WhatsApp. That needs code, and every agent, however clever, is built from one simple operation: **sending a list of messages to a model and getting a reply back**.

Before writing an agent, Chinedu also wants to know what it will **cost**. A model is paid for by the token, and an agent may call the model several times per customer. In this lesson you'll learn how a model call works and price Ọja's recorded agent conversations.

You'll work in **Google Colab** (colab.research.google.com): free Python in your browser. Every example in this course runs without an API key, on recorded data. Where a live model call is shown, it's marked as optional and you can run it if you have a key.

## The concept

### A model call

![A request holds a system message and a list of user and assistant messages; it goes to the model as input tokens; the response comes back as an assistant message with a stop reason and token counts. Cost is input tokens times the input price plus output tokens times the output price.](/images/courses/agents-build/messages-tokens.svg "Every agent is built from this one operation.")

You send:

- a **system** prompt: the instructions from Foundations lesson 3;
- **messages**: a list of turns, each with a **role** (`user` or `assistant`) and **content**;
- settings such as the **model** name and **max_tokens** (the longest reply you'll accept).

You get back:

- **content**: the reply (text, or a request to use a tool, lesson 3);
- **stop_reason**: why the model stopped: `end_turn` (finished), `tool_use` (wants a tool), `max_tokens` (cut off by your limit);
- **usage**: how many **input** and **output tokens** were used.

### The model doesn't remember

The API is **stateless**: each call is independent. To hold a conversation, you send the **whole history** every time. Message 10 of a chat sends messages 1 to 9 again. That's why long conversations get more expensive with each turn, and why memory (lesson 5) matters.

### Tokens

Models read and write **tokens**, pieces of words. In English a token is roughly ¾ of a word; Pidgin, Yoruba, Igbo and Hausa usually take **more** tokens per word, because the tokenizer saw less of them in training. Everything is counted: instructions, history, tool definitions, tool results, and the reply.

### Cost

**Cost = input tokens × input price + output tokens × output price.** Prices are quoted in US dollars per million tokens and change often; always check the provider's pricing page. In this course we use these **assumed** prices:

| Model size | Input ($ per million) | Output ($ per million) | Example |
| :-- | --: | --: | :-- |
| small | 0.10 | 0.50 | a "Haiku"-class model: fast, cheap, good at simple jobs |
| large | 4.00 | 20.00 | an "Opus"-class model: slower, stronger reasoning |

and an assumed rate of **₦1,500 to the dollar**. Output tokens cost more than input, but agents send far more input than they write, so input usually dominates.

### A live call (optional)

With the Anthropic Python SDK, one call looks like this. In Colab, store your key with the **🔑 Secrets** panel as `ANTHROPIC_API_KEY`, never in the notebook itself.

```python norun
!pip install anthropic
import anthropic
from google.colab import userdata

client = anthropic.Anthropic(api_key=userdata.get("ANTHROPIC_API_KEY"))

response = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1000,
    system="You are Ada, the WhatsApp assistant for Ọja Electronics, Computer Village, Ikeja. Be brief.",
    messages=[
        {"role": "user", "content": "How much is Tecno Spark 30?"},
        {"role": "assistant", "content": "It's ₦189,000 and in stock."},
        {"role": "user", "content": "Can you deliver to Yaba?"},
    ],
)
print(response.content[0].text)
print(response.stop_reason, response.usage.input_tokens, response.usage.output_tokens)
```

Other providers (OpenAI, Google) work the same way with different names; the ideas in this course carry over.

## Example

Ọja's developer recorded every model call across 40 test conversations. Load them:

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
calls = pd.read_csv(base + "model_calls.csv")
print(len(calls), "calls in", calls["conversation_id"].nunique(), "conversations")
calls.head(6)
```

```text
125 calls in 40 conversations
  call_id conversation_id  step      purpose  model  input_tokens  output_tokens  latency_ms stop_reason
0   C0001          CONV01     1     classify  small          1115             37         659    end_turn
1   C0002          CONV01     2   answer_faq  small          1785            251        2913    end_turn
2   C0003          CONV01     3  final_reply  small          2509            218        2130    end_turn
3   C0004          CONV02     1     classify  small           652             30         470    end_turn
4   C0005          CONV02     2   answer_faq  small          1516            108        1461    end_turn
5   C0006          CONV02     3  final_reply  small          1781            179        1964    end_turn
```

Each conversation makes several calls: one to **classify** the message, then calls to decide on a tool, answer from the help answers, and write the **final reply**. Price each call with the assumed prices:

```python
PRICES = {"small": (0.10, 0.50), "large": (4.00, 20.00)}  # $ per million tokens (assumed)
NAIRA_PER_DOLLAR = 1500  # assumed

def call_cost_naira(row):
    price_in, price_out = PRICES[row["model"]]
    dollars = row["input_tokens"] / 1e6 * price_in + row["output_tokens"] / 1e6 * price_out
    return dollars * NAIRA_PER_DOLLAR

calls["cost_naira"] = calls.apply(call_cost_naira, axis=1)
per_conversation = calls.groupby(["conversation_id", "model"])["cost_naira"].sum().reset_index()
per_conversation.groupby("model")["cost_naira"].mean().round(2)
```

```text
model
large    37.85
small     0.94
Name: cost_naira, dtype: float64
```

A conversation costs about ₦1 on the small model and nearly ₦38 on the large one, about 40 times more. Both are far below the cost of a staff member's time, but at 10,000 conversations a month, the difference adds up.

Now look at why input grows:

```python
calls.groupby("step")["input_tokens"].mean().round()
```

```text
step
1     965.0
2    1438.0
3    1915.0
4    2200.0
5    2874.0
Name: input_tokens, dtype: float64
```

Each step sends everything before it again, so the input grows with every call in the conversation.

## Walkthrough

1. Open a new Colab notebook and run the cells above.
2. Count the stop reasons with `calls["stop_reason"].value_counts()`. Find the calls that hit `max_tokens` and read their purpose.
3. Work out the average **latency** (milliseconds) of small and large model calls. Which would a customer notice?
4. Change the assumed prices to the current prices on a provider's pricing page, and re-run. Note what changed.
5. If you have an API key, run the optional live call and compare its token counts with the recorded ones.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["model_calls"]}
```

```answer
{
  "id": "abp-01-p1",
  "prompt": "How many recorded calls stopped with **max_tokens** (the reply was cut off)?",
  "answer": 2,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "int((calls['stop_reason'] == 'max_tokens').sum())",
  "hint": "Count the stop_reason values.",
  "explanation": "A reply cut off mid-sentence reaches the customer broken. Check stop_reason on every call and retry or raise max_tokens.",
  "required": true
}
```

```answer
{
  "id": "abp-01-p2",
  "prompt": "What is the **average latency in milliseconds** of **large** model calls? Round to a whole number.",
  "answer": 2317,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "round(calls.loc[calls['model'] == 'large', 'latency_ms'].mean())",
  "hint": "Filter model == 'large' and average latency_ms.",
  "explanation": "About 2.3 seconds per call, against about 1.2 for the small model. Three large calls in a row is 7 seconds of waiting on WhatsApp.",
  "required": true
}
```

```task
{
  "id": "abp-01-t1",
  "prompt": "Chinedu expects **8,000 WhatsApp conversations a month**. Using your per-conversation costs, estimate the **monthly model cost in naira** on the small model and on the large model, and recommend which to start with and **why** (cost, speed, and quality). Say which numbers are **assumptions**.",
  "minutes": 8,
  "rows": 7,
  "placeholder": "Small: about ₦... a conversation × 8,000 = ₦... a month. Large: ...",
  "rules": [
    { "label": "Gives a monthly figure for each model", "pattern": "₦?\\s?\\d[\\d,.]*", "min": 2 },
    { "label": "Mentions both small and large", "pattern": "small[\\s\\S]*large|large[\\s\\S]*small" },
    { "label": "Recommends one, with reasons (speed, latency, quality, cost)", "pattern": "recommend|start with|choose|use the" },
    { "label": "Labels assumptions (price, exchange rate…)", "pattern": "assum|exchange|rate|price" }
  ],
  "sample": "Small: about ₦0.94 per conversation × 8,000 ≈ ₦7,500 a month. Large: about ₦37.85 per conversation × 8,000 ≈ ₦303,000 a month. I recommend starting with the small model for classification and simple answers: it's about 40 times cheaper and twice as fast (1.2 s against 2.3 s per call), which customers notice on WhatsApp, and use the large model only for hard cases. These figures assume $0.10/$0.50 and $4/$20 per million tokens and ₦1,500 to the dollar; prices and the exchange rate change, so I'd re-check them before budgeting.",
  "note": "The exact naira figures depend on your assumptions. What matters is pricing per conversation, scaling by volume, and naming what you assumed.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Why does a model call for message 10 of a chat cost more than for message 1?",
    "options": ["Prices rise during the day", "The API is stateless, so the whole history is sent again as input tokens", "Long chats use a bigger model", "Output tokens are counted twice"],
    "answer": 1,
    "explanation": "Every call resends the conversation so far."
  },
  {
    "prompt": "A response has stop_reason 'max_tokens'. What happened?",
    "options": ["The model finished", "The reply was cut off by your limit", "The model wants a tool", "The key is invalid"],
    "answer": 1,
    "explanation": "Raise max_tokens or ask for shorter replies, and never send a cut-off reply to a customer."
  },
  {
    "prompt": "Where should your API key live in Colab?",
    "options": ["In a code cell", "In Colab's Secrets panel, read with userdata.get", "In the notebook title", "In a shared Google Doc"],
    "answer": 1,
    "explanation": "Anyone with the notebook could copy a key written in a cell."
  },
  {
    "prompt": "Which usually dominates an agent's token bill?",
    "options": ["Output tokens", "Input tokens: instructions, history, tools and tool results sent on every call", "Images", "Stop reasons"],
    "answer": 1,
    "explanation": "Agents read much more than they write."
  }
]
```
