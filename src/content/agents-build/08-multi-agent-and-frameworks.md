---
title: Multi-agent systems and frameworks
minutes: 30
summary: Know when one agent is enough and when to split the work - router, orchestrator-workers and evaluator patterns - build a router with specialist agents, and choose between the Claude Agent SDK, OpenAI Agents SDK, LangGraph, CrewAI and no-code agent nodes.
---

## The problem

Ọja's agent has grown. Its instructions now cover sales, order tracking, after-sales, business quotes and inverter sizing, and it has eleven tools. The developer notices two things: it sometimes uses a sales tool on a warranty question, and every call carries 3,000 tokens of instructions and tool definitions, most of them irrelevant to the message.

The fix people reach for is *"use multiple agents"*. Sometimes that's right. Often a single agent with better tools is simpler, cheaper and easier to debug. This lesson shows you the patterns, when each earns its complexity, and the frameworks that implement them.

## The concept

### Start with one agent

Anthropic's advice to builders, and good engineering generally: **use the simplest thing that works**. One model call, then a fixed workflow, then one agent, and only then several agents. Every extra agent adds calls (cost and latency), hand-offs (places to lose context) and things to test.

Split into several agents when:

- one agent's **instructions or tool list** are too big to follow reliably;
- parts of the work need **different permissions** (the sales agent must never reach refunds);
- parts can run **in parallel** to save time;
- you want a **second opinion** before something goes out.

### Three patterns

![Three patterns: a router sends each message to one specialist; an orchestrator splits a big task among workers and combines their results; an evaluator checks a writer's draft against rules and sends it back until it passes.](/images/courses/agents-build/multi-agent.svg "Start with one agent; add more only when one gets too big.")

**1. Router.** A cheap, fast step reads each message and sends it to one **specialist**: sales, order tracking, after-sales. Each specialist has short instructions and only its own tools. The router can be a small model, or even simple rules.

**2. Orchestrator–workers.** A lead agent breaks a big task into parts and hands each to a worker, then combines the results. *"Quote for 20 laptops for our school, with delivery to Ikorodu and instalments"*: one worker checks stock across models, one prices with the business discount rules, one drafts the quote.

**3. Evaluator–optimizer.** One agent writes; another checks against rules and sends it back until it passes. *Ọja's weekly WhatsApp broadcast*: the writer drafts; the evaluator checks every price against the price list, removes false claims ("cheapest in Lagos"), and checks it's under 60 words.

### Hand-offs carry context

When one agent hands to another (or to a person), pass a **summary**: who the customer is, what they want, what's been done. Otherwise the customer repeats themselves, which is the most common complaint about multi-agent systems.

### Frameworks

You've written everything from scratch so far, which is the best way to understand it. In production, a framework saves time. The main options in 2026:

| Framework | What it is | Good for |
| :-- | :-- | :-- |
| **Anthropic API + tool runner** | the SDK runs your tool loop | custom agents with your own tools; full control |
| **Claude Agent SDK** | the harness behind Claude Code, as a library: loop, context management, built-in file/web tools, MCP, subagents, permissions | capable agents with little code; coding and research agents |
| **OpenAI Agents SDK** | agents, tools, hand-offs and guardrails, with tracing | multi-agent hand-offs, especially on OpenAI models |
| **LangGraph** | agents as graphs of steps with saved state | complex flows with branches, retries and human approval steps |
| **CrewAI** | role-based "crews" of agents | quick multi-agent prototypes |
| **n8n / Zapier agent nodes** | an agent step inside a no-code workflow | business automations with a bit of agent judgement |

A framework doesn't change the fundamentals: tools scoped to the user, rules in code, guards on the loop, a trace, and evaluation. Choose one whose traces you can read.

Two examples, to show how little code they need (optional, with an API key):

```python norun
# Claude Agent SDK: pip install claude-agent-sdk
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

async def main():
    options = ClaudeAgentOptions(
        system_prompt="You are Ọja's after-sales assistant. Use the help answers; hand complaints to a person.",
        mcp_servers={"oja": {"command": "python", "args": ["oja_server.py"]}},  # the server from lesson 7
        allowed_tools=["mcp__oja__check_stock", "mcp__oja__help_answer"],
    )
    async for message in query(prompt="My JBL speaker stopped charging after 2 months", options=options):
        print(message)

asyncio.run(main())
```

```python norun
# OpenAI Agents SDK: pip install openai-agents
from agents import Agent, Runner

sales = Agent(name="Sales", instructions="Help customers choose and order Ọja products.")
tracking = Agent(name="Order tracking", instructions="Answer order status questions with find_order.")
router = Agent(name="Router", instructions="Hand each message to the right specialist.", handoffs=[sales, tracking])
print(Runner.run_sync(router, "Has my order OJ205876 left?").final_output)
```

## Example

Build a router and three specialists in plain Python. The router here uses rules, which is free and instant; a small model is the next step up when rules aren't enough:

```python
import pandas as pd

ROUTES = {
    "tracking": ["order", "oj", "dispatched", "delivered", "arrive", "reach", "where is", "late"],
    "after_sales": ["warranty", "return", "refund", "repair", "spoil", "faulty", "stopped", "broken", "fake"],
    "sales": ["price", "how much", "stock", "available", "buy", "want", "get", "deliver to", "cost"],
}
SPECIALISTS = {
    "sales": {"tools": ["check_stock", "delivery_fee", "create_order"], "instructions_tokens": 650},
    "tracking": {"tools": ["find_order", "create_payment_link"], "instructions_tokens": 420},
    "after_sales": {"tools": ["help_answer", "hand_over"], "instructions_tokens": 480},
}

def route(message):
    m = message.lower()
    scores = {name: sum(word in m for word in words) for name, words in ROUTES.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "person"

messages = pd.DataFrame([
    ("How much is the Samsung A16?", "sales"), ("where is my order OJ205876", "tracking"),
    ("my phone stopped charging, is it under warranty", "after_sales"), ("una get PS5?", "sales"),
    ("I want to return the case I bought", "after_sales"), ("the rider never reach since morning", "tracking"),
    ("Do you deliver to Ikorodu and how much?", "sales"), ("I need 20 laptops for my school", "sales"),
    ("good evening", "person"), ("the earpiece is fake, I want refund", "after_sales"),
    ("abeg my order don dey late", "tracking"), ("is the iPhone 13 original?", "after_sales"),
], columns=["message", "expected"])

messages["routed"] = messages["message"].apply(route)
print("routing accuracy:", f"{(messages['routed'] == messages['expected']).mean():.0%}")
messages[messages["routed"] != messages["expected"]]
```

```text
routing accuracy: 83%
                            message     expected  routed
7   I need 20 laptops for my school        sales  person
11       is the iPhone 13 original?  after_sales  person
```

Rules get most messages right, and both misses fell to a person, the safe default, rather than to the wrong specialist. Words the rules don't know (*laptops*, *original*) are why the router is often a small model, and why each specialist should be able to **hand back** a message that isn't theirs instead of forcing an answer.

Now compare the tokens per call. The single agent carries every instruction and all eleven tool definitions; each specialist carries only its own:

```python
SINGLE_AGENT_TOKENS = 3000
routed_tokens = messages["routed"][messages["routed"] != "person"].map(lambda r: SPECIALISTS[r]["instructions_tokens"])
ROUTER_TOKENS = 0  # rules cost nothing; a small-model router would add about 700 small-model tokens
print("average instruction tokens per call, single agent:", SINGLE_AGENT_TOKENS)
print("average instruction tokens per call, routed:", round(routed_tokens.mean() + ROUTER_TOKENS))
```

```text
average instruction tokens per call, single agent: 3000
average instruction tokens per call, routed: 517
```

The specialists also each see only their own tools, so the sales agent **cannot** reach `create_payment_link` or anything after-sales: a permission boundary, not just a saving.

## Walkthrough

1. Run the cells in Colab.
2. Fix the routing mistakes by improving `ROUTES`, then add five new test messages of your own, including Pidgin. Re-check accuracy.
3. Decide what the router should do with "person": write the reply and the hand-over note.
4. Sketch Ọja's broadcast **evaluator**: list the checks it makes, which are code (prices, length) and which need a model (tone, false claims).
5. Pick one framework from the table and read its quick-start. Write three sentences on how its "agent", "tool" and "hand-off" map to what you've built.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["model_calls"]}
```

```answer
{
  "id": "abp-08-p1",
  "prompt": "What is the rule-based router's **accuracy** on the 12 labelled messages, as a percentage? Whole number.",
  "answer": 83,
  "format": "percent",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "round((messages['routed'] == messages['expected']).mean() * 100)",
  "hint": "The 'routing accuracy' line.",
  "required": true
}
```

```answer
{
  "id": "abp-08-p2",
  "prompt": "In the recorded **model_calls**, what share of calls were for **classify** (the router step), as a percentage? One decimal place.",
  "answer": 32.0,
  "format": "percent",
  "dataset": "oja-agent",
  "files": ["model_calls"],
  "pyVerify": "round((pd.read_csv('https://academy.cloudtechanalytics.com/datasets/oja-agent/model_calls.csv')['purpose'] == 'classify').mean() * 100, 1)",
  "hint": "Count purpose == 'classify' and divide by all calls.",
  "explanation": "Nearly a third of calls are routing. That's why the router should be the cheapest, fastest step: a small model or rules.",
  "required": true
}
```

```task
{
  "id": "abp-08-t1",
  "prompt": "Ọja wants an agent for **business quotes** (5 or more devices, for schools, offices and churches). Decide: **one agent**, a **router + specialists**, **orchestrator–workers** or **evaluator–optimizer** (or a combination). Justify it, list the **agents and their tools**, say where a **person approves**, and name the **framework** you'd use and why.",
  "minutes": 10,
  "rows": 12,
  "placeholder": "Pattern: ...\nWhy: ...\nAgents and tools: ...\nApproval: ...\nFramework: ...",
  "rules": [
    { "label": "Names a pattern", "pattern": "one agent|single agent|router|orchestrat|evaluat|worker" },
    { "label": "Justifies it", "pattern": "because|since|so that|why" },
    { "label": "Lists tools", "pattern": "check_stock|price|stock|quote|tool" },
    { "label": "Includes a person approving", "pattern": "approv|person|manager|human|sales team" },
    { "label": "Names a framework", "pattern": "langgraph|crewai|agent sdk|agents sdk|tool runner|n8n|zapier|from scratch|plain python" }
  ],
  "sample": "Pattern: orchestrator–workers with an evaluator, because a quote combines separate jobs (stock across models, pricing with business rules, delivery and instalments) that can run in parallel, and a quote is a commitment that must be checked.\nAgents and tools: Orchestrator (no tools; splits the request and combines results). Stock worker: check_stock. Pricing worker: business_price (applies the discount table in code), delivery_fee. Writer: drafts the quote. Evaluator: checks every price and quantity against the tools' results and the 24-hour price hold, and that nothing is promised that isn't in the help answers.\nApproval: the sales manager approves every quote before it's sent, in the team inbox, with the evaluator's checks attached.\nFramework: LangGraph, because the flow has fixed branches, parallel steps and a human approval step with saved state, and its traces show each step; for the first version I'd write it in plain Python with the tool runner to keep it simple.",
  "note": "Any pattern can be right if it's justified. The strongest answers keep money decisions in code and put a person before the customer sees a quote.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "When should you split one agent into several?",
    "options": ["Always: more agents are smarter", "When one agent's instructions or tools get too big, parts need different permissions, or work can run in parallel", "When the model is slow", "Never"],
    "answer": 1,
    "explanation": "Each agent adds cost, latency and hand-offs; it has to earn its place."
  },
  {
    "prompt": "What does a router do?",
    "options": ["Connects to Wi-Fi", "Reads each message and sends it to the right specialist", "Writes final replies", "Approves refunds"],
    "answer": 1,
    "explanation": "A cheap, fast first step that keeps each specialist small."
  },
  {
    "prompt": "Ọja's broadcast must have correct prices and no false claims. Which pattern fits?",
    "options": ["Router", "Evaluator–optimizer: a checker reviews the writer's draft against rules", "A single call", "Orchestrator only"],
    "answer": 1,
    "explanation": "A second agent (and code checks) before anything goes out."
  },
  {
    "prompt": "What should pass with every hand-off between agents or to a person?",
    "options": ["Nothing", "A summary of who the customer is, what they want and what's been done", "The full API key", "The customer's card details"],
    "answer": 1,
    "explanation": "So the customer never has to repeat themselves."
  },
  {
    "prompt": "Which framework packages the Claude Code harness (loop, context management, built-in tools, MCP, subagents) as a library?",
    "options": ["CrewAI", "Claude Agent SDK", "Pandas", "LangGraph"],
    "answer": 1,
    "explanation": "The Claude Agent SDK; the Anthropic API's tool runner is a lighter helper for your own tools."
  }
]
```
