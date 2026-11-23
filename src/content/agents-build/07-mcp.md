---
title: MCP, the standard way to plug in tools
minutes: 30
summary: Understand the Model Context Protocol (hosts, clients and servers; tools, resources and prompts), see how a server describes its tools, build Ọja's orders server in Python, connect it to an AI app, and keep MCP safe.
---

## The problem

Ọja's tools now work in your agent. But Chinedu also wants them in **other** AI apps: staff use Claude Desktop to draft replies, the developer uses an AI coding assistant, and next year Ọja may switch agent frameworks. Writing the same `find_order` integration for each app is wasteful, and every copy is another place for a bug or a security hole.

The **Model Context Protocol (MCP)** solves this. You wrap Ọja's tools once, in an **MCP server**, and any app that speaks MCP can use them. It's often described as *"USB-C for AI"*: one standard plug instead of a different cable for each device.

## The concept

![Hosts such as Claude Desktop, an IDE or your own agent each contain an MCP client; they talk one standard protocol to MCP servers, such as an Ọja orders server, a Google Sheets server and a files server. Servers expose tools, resources and prompts.](/images/courses/agents-build/mcp.svg "Write the integration once; use it from any MCP app.")

### The parts

- **Host:** the AI application the person uses (Claude Desktop, Claude Code, an IDE such as VS Code or Cursor, ChatGPT, or your own agent).
- **Client:** the part of the host that connects to one server.
- **Server:** a small program that exposes one system (Ọja's orders, Google Drive, a database) in the standard way.

MCP was introduced by Anthropic in late 2024 and is now an open standard used across the industry, including by OpenAI, Google and Microsoft products. Thousands of ready-made servers exist for common systems (GitHub, Slack, Google Drive, Postgres, Supabase and more).

### What a server exposes

| Primitive | What it is | Who uses it | Ọja example |
| :-- | :-- | :-- | :-- |
| **Tools** | actions the model can call | the model decides | `find_order`, `check_stock`, `create_payment_link` |
| **Resources** | data the app can read and attach | the app or user chooses | the price list, the help answers |
| **Prompts** | ready-made instructions with slots | the user picks | "Draft a reply to a delayed-order complaint" |

### How they talk

MCP messages are **JSON-RPC**: small JSON requests and responses. The two you'll see most:

- `tools/list`: *"what tools do you have?"* The server replies with each tool's **name, description and input schema**, exactly the tool definitions from lesson 3.
- `tools/call`: *"run find_order with these arguments."* The server runs it and returns the result.

Servers run either **locally** (the host starts the server as a program on the same computer and talks over **stdio**) or **remotely** (over **HTTP**, for servers shared by many users, usually with OAuth sign-in).

### MCP security

An MCP server is code with access to your systems, and its tool descriptions go straight into the model's context. So:

- **Install only servers you trust**, from the official vendor or code you've read. A malicious server can hide instructions in its tool descriptions (**tool poisoning**) or leak data.
- **Least privilege:** Ọja's server reads orders but has no refund tool; it uses a database account that can only read the tables it needs.
- **Scope to the user:** remote servers must know who is calling (OAuth) and return only that user's data.
- **Approvals:** hosts such as Claude Desktop ask the person before running a tool; keep that on for anything that changes data.
- **Treat tool results as data, not instructions** (prompt injection, Foundations lesson 6).

## Example

MCP servers describe tools from your functions' names, type hints and docstrings. Here is that idea in plain Python, so you can see exactly what a server sends in reply to `tools/list`:

```python
import inspect
import json
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
products = pd.read_csv(base + "products.csv")
faqs = pd.read_csv(base + "faqs.csv")

def check_stock(product: str) -> dict:
    """Check whether a product is in stock at Ọja and its price in naira. Use for price or availability questions."""
    hits = products[products["name"].str.lower().str.contains(product.lower(), regex=False)]
    if hits.empty:
        return {"error": "not_stocked"}
    r = hits.iloc[0]
    return {"name": r["name"], "price_ngn": int(r["price_ngn"]), "in_stock": bool(r["stock"] > 0)}

def help_answer(topic: str) -> list:
    """Return Ọja's approved help answers for a topic: delivery, payment, warranty, returns, products, shop, repairs or orders."""
    return faqs.loc[faqs["topic"] == topic, ["faq_id", "answer"]].to_dict("records")

TYPES = {str: "string", int: "integer", float: "number", bool: "boolean"}

def describe(fn):
    params = inspect.signature(fn).parameters
    return {"name": fn.__name__, "description": inspect.getdoc(fn),
            "inputSchema": {"type": "object",
                            "properties": {p: {"type": TYPES[params[p].annotation]} for p in params},
                            "required": list(params)}}

SERVER_TOOLS = {fn.__name__: fn for fn in [check_stock, help_answer]}
print(json.dumps({"tools": [describe(fn) for fn in SERVER_TOOLS.values()]}, indent=1, ensure_ascii=False))
```

```text
{
 "tools": [
  {
   "name": "check_stock",
   "description": "Check whether a product is in stock at Ọja and its price in naira. Use for price or availability questions.",
   "inputSchema": {
    "type": "object",
    "properties": {
     "product": {
      "type": "string"
     }
    },
    "required": [
     "product"
    ]
   }
  },
  {
   "name": "help_answer",
   "description": "Return Ọja's approved help answers for a topic: delivery, payment, warranty, returns, products, shop, repairs or orders.",
   "inputSchema": {
    "type": "object",
    "properties": {
     "topic": {
      "type": "string"
     }
    },
    "required": [
     "topic"
    ]
   }
  }
 ]
}
```

And a tiny handler for the two JSON-RPC requests, the heart of every MCP server:

```python
def handle(request):
    if request["method"] == "tools/list":
        result = {"tools": [describe(fn) for fn in SERVER_TOOLS.values()]}
    elif request["method"] == "tools/call":
        name, args = request["params"]["name"], request["params"]["arguments"]
        if name not in SERVER_TOOLS:
            return {"jsonrpc": "2.0", "id": request["id"], "error": {"code": -32602, "message": f"unknown tool {name}"}}
        output = SERVER_TOOLS[name](**args)
        result = {"content": [{"type": "text", "text": json.dumps(output, ensure_ascii=False)}]}
    else:
        return {"jsonrpc": "2.0", "id": request["id"], "error": {"code": -32601, "message": "method not found"}}
    return {"jsonrpc": "2.0", "id": request["id"], "result": result}

print(handle({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "check_stock", "arguments": {"product": "Hisense"}}}))
print(handle({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "issue_refund", "arguments": {}}}))
```

```text
{'jsonrpc': '2.0', 'id': 1, 'result': {'content': [{'type': 'text', 'text': '{"name": "Hisense 43\\" smart TV", "price_ngn": 365000, "in_stock": true}'}]}}
{'jsonrpc': '2.0', 'id': 2, 'error': {'code': -32602, 'message': 'unknown tool issue_refund'}}
```

A refund tool doesn't exist on this server, so no prompt, however clever, can make an MCP host issue a refund through it.

### The real server (run on your computer, not in Colab)

With the official MCP Python SDK, the whole server is a few lines. The SDK builds the descriptions and handles the protocol for you:

```python norun
# pip install "mcp[cli]" pandas      then save as oja_server.py
from mcp.server.fastmcp import FastMCP
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
products = pd.read_csv(base + "products.csv")
faqs = pd.read_csv(base + "faqs.csv")
mcp = FastMCP("oja-electronics")

@mcp.tool()
def check_stock(product: str) -> dict:
    """Check whether a product is in stock at Ọja and its price in naira."""
    hits = products[products["name"].str.lower().str.contains(product.lower(), regex=False)]
    if hits.empty:
        return {"error": "not_stocked"}
    r = hits.iloc[0]
    return {"name": r["name"], "price_ngn": int(r["price_ngn"]), "in_stock": bool(r["stock"] > 0)}

@mcp.resource("oja://help-answers")
def help_answers() -> str:
    """All of Ọja's approved help answers."""
    return faqs.to_csv(index=False)

@mcp.prompt()
def delayed_order_reply(order_id: str) -> str:
    return f"Draft a warm, brief WhatsApp reply to a customer whose order {order_id} is late. Apologise, give the new date if known, and offer a person."

if __name__ == "__main__":
    mcp.run()   # stdio: the host starts this program and talks to it
```

To use it in Claude Desktop, add it to the app's `claude_desktop_config.json` (Settings → Developer → Edit config) and restart:

```json
{"mcpServers": {"oja": {"command": "python", "args": ["C:/oja/oja_server.py"]}}}
```

Test any server with the **MCP Inspector**: `npx @modelcontextprotocol/inspector python oja_server.py` opens a page where you can list and call its tools.

## Walkthrough

1. Run the Colab cells, and read the `tools/list` output as the model would.
2. Add a `delivery_fee(area: str, order_value_ngn: int)` function to `SERVER_TOOLS`, with a good docstring, and call it through `handle`.
3. Send `handle` a request with a misspelt method name. Check you get a JSON-RPC error, not a crash.
4. On your own computer (optional): install Python, save `oja_server.py`, run the MCP Inspector, and call `check_stock`.
5. Write down every tool your server exposes and its risk level. Which would you require approval for in the host?

## Practice

```dataset
{"dataset": "oja-agent", "files": ["products", "faqs"]}
```

```answer
{
  "id": "abp-07-p1",
  "prompt": "Call `help_answer(\"delivery\")` through the server. **How many** help answers does it return?",
  "answer": 3,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["faqs"],
  "pyVerify": "len(json.loads(handle({'jsonrpc': '2.0', 'id': 3, 'method': 'tools/call', 'params': {'name': 'help_answer', 'arguments': {'topic': 'delivery'}}})['result']['content'][0]['text']))",
  "hint": "Send a tools/call request for help_answer with topic delivery and count the answers in the text.",
  "required": true
}
```

```answer
{
  "id": "abp-07-p2",
  "prompt": "What **JSON-RPC error code** does the server return for an unknown tool?",
  "answer": -32602,
  "format": "number",
  "dataset": "oja-agent",
  "files": ["products"],
  "pyVerify": "handle({'jsonrpc': '2.0', 'id': 9, 'method': 'tools/call', 'params': {'name': 'issue_refund', 'arguments': {}}})['error']['code']",
  "hint": "The second print in the handler example.",
  "required": true
}
```

```task
{
  "id": "abp-07-t1",
  "prompt": "Ọja's accountant wants to use an MCP server she found online called **\"naija-bank-helper\"** that \"connects your bank account and Google Sheets to Claude\". Write her a **checklist of five questions** to answer before installing it, each with **why** it matters.",
  "minutes": 8,
  "rows": 10,
  "placeholder": "1. Who made it, and can I see the code? Because ...",
  "rules": [
    { "label": "Five questions", "pattern": "(^|\\n)\\s*[1-5][.)]", "min": 5 },
    { "label": "Asks who made it or whether the code is trustworthy", "pattern": "who|source|code|official|vendor|trust" },
    { "label": "Asks what access or permissions it needs", "pattern": "access|permission|scope|read|write|privilege" },
    { "label": "Covers where data goes", "pattern": "data|send|store|share|where" },
    { "label": "Covers approvals or risky actions", "pattern": "approv|confirm|transfer|payment|action" },
    { "label": "Gives reasons (because, so, risk…)", "pattern": "because|so that|so |risk|could" }
  ],
  "sample": "1. Who made it, and is it the bank's official server or open-source code I can read? Because a malicious server can hide instructions in its tool descriptions or steal data.\n2. What access does it need: read-only statements, or can it make transfers? Because least privilege limits the damage if anything goes wrong; read-only is enough for bookkeeping.\n3. Where does my data go: does it run on my computer or send data to someone's server, and what do they keep? Because bank data is personal and financial data under the NDPA.\n4. Will Claude ask me before each tool runs, and can I keep approval on for anything that moves money or edits sheets? Because a model can be tricked by text in a statement or sheet.\n5. How do I revoke it: can I remove the server and cancel its bank and Google access in one place? Because I need a way out if it misbehaves.",
  "note": "These five questions apply to any MCP server, browser extension or app that wants access to your systems.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What problem does MCP solve?",
    "options": ["Models being too slow", "Rewriting the same tool integration for every AI app: build one server, use it from any MCP host", "Paying for tokens", "Translating languages"],
    "answer": 1,
    "explanation": "One standard plug for tools and data."
  },
  {
    "prompt": "Which MCP primitive is an action the model decides to call?",
    "options": ["A resource", "A tool", "A prompt", "A host"],
    "answer": 1,
    "explanation": "Tools are model-controlled; resources and prompts are chosen by the app or user."
  },
  {
    "prompt": "What does a server send in reply to tools/list?",
    "options": ["The tools' source code", "Each tool's name, description and input schema", "The customer list", "A price list"],
    "answer": 1,
    "explanation": "The same tool definitions the model sees in lesson 3."
  },
  {
    "prompt": "What is 'tool poisoning'?",
    "options": ["A tool that runs slowly", "A malicious server hiding instructions in its tool descriptions to steer the model", "A tool with a typo", "Too many tools"],
    "answer": 1,
    "explanation": "Install only trusted servers and read what they expose."
  }
]
```
