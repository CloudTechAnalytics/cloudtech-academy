"""
Draws the diagrams for the Professional AI Agents courses as SVG, in the house style of the other course
diagrams (cream background, Inter, brass, green, blue and red), 760 pixels wide, each with a title and a full
text description for screen readers.

Run: py scripts/generate-agents-diagrams.py   (then npm run images)
"""

import os
from xml.sax.saxutils import escape

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "images", "courses")

BG = "#FBF8F2"
INK = "#2A2926"
MUTED = "#5E5A52"
BRASS = "#B38A3E"
PALE = "#F1E6CC"
GREEN = "#2F6B3F"
GREEN_PALE = "#E3EFE4"
BLUE = "#2F5D8A"
BLUE_PALE = "#E1EAF3"
RED = "#9B2C1F"
RED_PALE = "#F5E1DD"
LINE = "#CFC6B4"
WHITE = "#FFFFFF"


class Svg:
    def __init__(self, height, title, desc):
        self.h = height
        self.title = title
        self.desc = desc
        self.parts = []
        self.arrow_id = 0

    def text(self, x, y, s, size=12, color=INK, weight=400, anchor="start", italic=False):
        style = ' font-style="italic"' if italic else ""
        self.parts.append(f'<text xml:space="preserve" x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}"{style}>{escape(s)}</text>')

    def lines(self, x, y, items, size=11.5, color=MUTED, weight=400, anchor="start", gap=None):
        gap = gap or size * 1.35
        for i, s in enumerate(items):
            self.text(x, y + i * gap, s, size, color, weight, anchor)

    def rect(self, x, y, w, h, fill=WHITE, stroke=LINE, r=8, width=1.2, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.parts.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"{d}/>')

    def box(self, x, y, w, h, title, sub=(), fill=WHITE, stroke=LINE, title_color=INK, size=13, center=True):
        self.rect(x, y, w, h, fill, stroke)
        cx = x + w / 2
        if center:
            top = y + h / 2 - (len(sub) * 14) / 2 + 4
            self.text(cx, top, title, size, title_color, 700, "middle")
            self.lines(cx, top + 16, list(sub), 11, MUTED, 400, "middle", 14)
        else:
            self.text(x + 12, y + 22, title, size, title_color, 700)
            self.lines(x + 12, y + 40, list(sub), 11, MUTED, 400, "start", 14.5)

    def pill(self, x, y, s, fill=PALE, color=INK, size=11):
        w = len(s) * size * 0.56 + 18
        self.rect(x, y, w, size + 10, fill, fill, r=10)
        self.text(x + w / 2, y + size + 2, s, size, color, 600, "middle")
        return w

    def arrow(self, x1, y1, x2, y2, color=MUTED, label=None, label_dy=-6, dash=None, width=1.6):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.parts.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{width}" marker-end="url(#arrow-{self.marker(color)})"{d}/>')
        if label:
            self.text((x1 + x2) / 2, (y1 + y2) / 2 + label_dy, label, 10.5, MUTED, 600, "middle")

    def path(self, d, color=MUTED, dash=None, width=1.6, arrow=True):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        m = f' marker-end="url(#arrow-{self.marker(color)})"' if arrow else ""
        self.parts.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}"{m}{da}/>')

    _markers: dict

    def marker(self, color):
        if not hasattr(self, "_markers"):
            self._markers = {}
        key = color.strip("#")
        self._markers[key] = color
        return key

    def circle(self, cx, cy, r, fill, stroke=None, text=None, size=12, color=WHITE):
        s = f' stroke="{stroke}" stroke-width="1.2"' if stroke else ""
        self.parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r}" fill="{fill}"{s}/>')
        if text:
            self.text(cx, cy + size * 0.36, text, size, color, 700, "middle")

    def save(self, folder, name):
        markers = "".join(
            f'<marker id="arrow-{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>'
            for k, c in getattr(self, "_markers", {}).items()
        )
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 {self.h}" width="760" height="{self.h}" role="img" aria-label="{escape(self.desc, {chr(34): "&quot;"})}">\n'
            f"<title>{escape(self.title)}</title>\n<defs>{markers}</defs>\n"
            f'<rect width="760" height="{self.h}" fill="{BG}"/>\n<g font-family="Inter, \'Segoe UI\', Arial, sans-serif">\n'
            + "\n".join(self.parts)
            + "\n</g>\n</svg>\n"
        )
        out = os.path.join(ROOT, folder)
        os.makedirs(out, exist_ok=True)
        with open(os.path.join(out, f"{name}.svg"), "w", encoding="utf-8", newline="\n") as f:
            f.write(svg)


# ------------------------------------------------------------------ AI Agents Foundations


def chatbot_automation_agent():
    s = Svg(330, "A chatbot answers, an automation follows fixed steps, an agent decides its own steps.",
            "Three columns compare a chatbot, an automation and an agent at Ọja Electronics. A chatbot answers a question from what it knows, such as how much is delivery to Lekki: it talks but cannot act. An automation runs the same fixed steps every time, such as when an order is paid, send a receipt and alert dispatch: it acts but cannot think. An agent is given a goal, decides which steps to take, uses tools such as looking up an order or checking stock, checks the results and stops when the goal is met: it thinks and acts.")
    cols = [
        ("Chatbot", "talks, but can't act", BLUE, BLUE_PALE, ["Customer asks a question", "It answers from what it knows", "\"Delivery to Lekki is ₦5,000\""], "Answers"),
        ("Automation", "acts, but can't think", BRASS, PALE, ["Same fixed steps every time", "Order paid → send receipt", "→ alert dispatch"], "Fixed steps"),
        ("AI agent", "thinks and acts", GREEN, GREEN_PALE, ["Given a goal, picks its own steps", "Uses tools: find order, check stock", "Checks results, stops when done"], "Decides the steps"),
    ]
    for i, (name, tag, c, pale, items, foot) in enumerate(cols):
        x = 20 + i * 245
        s.rect(x, 20, 230, 290, pale, c, r=12, width=1.6)
        s.text(x + 115, 54, name, 18, c, 700, "middle")
        s.text(x + 115, 74, tag, 12, MUTED, 600, "middle")
        for j, it in enumerate(items):
            s.rect(x + 14, 96 + j * 52, 202, 40, WHITE, LINE)
            s.text(x + 115, 121 + j * 52, it, 11.5, INK, 500, "middle")
            if j < 2:
                s.arrow(x + 115, 136 + j * 52, x + 115, 147 + j * 52, c)
        s.pill(x + 115 - (len(foot) * 11 * 0.56 + 18) / 2, 268, foot, c, WHITE, 11)
    s.save("agents-intro", "chatbot-automation-agent")


def agent_loop():
    s = Svg(440, "The agent loop: think, act with a tool, observe the result, decide; repeat until the goal is met.",
            "A diagram of the agent loop. A customer's message, where is my order OJ204811, sets the goal and goes to Think, where the agent decides what to do next. Act calls a tool such as find order. Observe reads the result, dispatched and arriving tomorrow. Decide checks whether the goal is met: if not, it loops back to Think; if it is, the agent replies to the customer. Around the loop sit the agent's instructions, its knowledge (the shop's help answers) and its memory (the conversation so far). A guard stops the loop after too many steps and hands over to a person.")
    nodes = {"think": (400, 60), "act": (600, 175), "observe": (400, 290), "decide": (200, 175)}
    spec = [("think", "Think", "what should I do next?", BLUE, BLUE_PALE), ("act", "Act", "call a tool: find_order", BRASS, PALE),
            ("observe", "Observe", "\"dispatched, arriving tomorrow\"", GREEN, GREEN_PALE), ("decide", "Decide", "is the goal met?", INK, WHITE)]
    for key, name, sub, c, pale in spec:
        x, y = nodes[key]
        s.rect(x - 85, y - 28, 170, 56, pale, c, r=28, width=1.6)
        s.text(x, y - 3, name, 14, c, 700, "middle")
        s.text(x, y + 14, sub, 10.5, MUTED, 500, "middle")
    s.path("M 485 60 Q 600 60 600 145", BRASS)
    s.path("M 600 203 Q 600 290 487 290", GREEN)
    s.path("M 315 290 Q 200 290 200 205", INK)
    s.path("M 200 147 Q 200 75 312 66", BLUE)
    s.text(232, 98, "not yet: loop", 10.5, MUTED, 600, "middle")
    s.box(20, 20, 150, 66, "Goal", ["\"Where is my order", "OJ204811?\""], WHITE, BLUE)
    s.arrow(170, 48, 313, 52, BLUE)
    s.box(20, 250, 150, 70, "Reply", ["\"It's on its way:", "arriving tomorrow\""], GREEN_PALE, GREEN)
    s.arrow(160, 200, 110, 248, GREEN)
    s.text(144, 236, "goal met", 10.5, GREEN, 600)
    s.text(20, 352, "Around the loop:", 12, INK, 700)
    x = 130
    for t in ["Instructions (role and rules)", "Knowledge (help answers)", "Memory (the conversation)"]:
        x += s.pill(x, 338, t, PALE, INK, 11) + 8
    s.rect(20, 384, 720, 36, RED_PALE, RED, r=8)
    s.text(380, 407, "Guard: stop after a set number of steps and hand over to a person, so a stuck agent never loops forever.", 11.5, RED, 600, "middle")
    s.save("agents-intro", "agent-loop")


def agent_anatomy():
    s = Svg(360, "An agent's six parts: a model, instructions, tools, knowledge, memory and guardrails.",
            "A diagram of an agent's parts, with the model in the centre. Instructions say who the agent is, what it may do and when to hand over. Tools let it act, such as find order, check stock or create a payment link. Knowledge is the approved information it can look up, such as delivery fees and warranty terms. Memory is the conversation so far and facts about the customer. Guardrails are the limits around it: approval for risky actions, step limits, and topics it must refuse. The model is the reasoning engine that reads everything and decides the next step.")
    s.circle(380, 180, 70, INK)
    s.text(380, 175, "Model", 18, WHITE, 700, "middle")
    s.text(380, 195, "reads, reasons, decides", 10.5, "#E9E2D2", 500, "middle")
    parts = [
        (60, 30, "Instructions", ["who it is, what it may do,", "when to hand over"], BLUE, BLUE_PALE, (310, 140)),
        (520, 30, "Tools", ["find_order, check_stock,", "create_payment_link"], BRASS, PALE, (450, 140)),
        (20, 250, "Knowledge", ["approved answers: delivery", "fees, warranty, returns"], GREEN, GREEN_PALE, (310, 220)),
        (560, 250, "Memory", ["the conversation so far,", "the customer's last order"], BLUE, BLUE_PALE, (450, 220)),
    ]
    for x, y, title, sub, c, pale, (tx, ty) in parts:
        s.box(x, y, 180, 74, title, sub, pale, c, c)
        sx = x + 90
        sy = y + 74 if y < 100 else y
        s.arrow(sx, sy, tx, ty, c)
    s.rect(230, 290, 300, 54, RED_PALE, RED, r=10)
    s.text(380, 312, "Guardrails", 13, RED, 700, "middle")
    s.text(380, 330, "approval for risky actions, step limits, refusals", 11, MUTED, 500, "middle")
    s.arrow(380, 290, 380, 252, RED)
    s.save("agents-intro", "agent-anatomy")


def n8n_workflow():
    s = Svg(300, "An n8n workflow that sorts new WhatsApp messages with AI and routes each one.",
            "A no-code workflow in n8n. A trigger fires when a WhatsApp message arrives. An AI step reads the message and labels it as a price question, an order status question or a complaint, with a confidence score. A switch routes each label: price questions get an automatic reply with the price from a Google Sheet; order status questions look up the order and reply; complaints and anything with low confidence go to a person in the team's inbox and are logged in a Google Sheet.")
    s.box(20, 110, 120, 70, "Trigger", ["new WhatsApp", "message"], BLUE_PALE, BLUE, BLUE)
    s.box(170, 110, 130, 70, "AI step", ["label the message", "+ confidence"], PALE, BRASS, BRASS)
    s.box(330, 110, 110, 70, "Switch", ["route by", "label"], WHITE, INK)
    outs = [("price question", "reply with price", "from Google Sheet", GREEN, GREEN_PALE, 20), ("order status", "look up order", "and reply", GREEN, GREEN_PALE, 112),
            ("complaint / unsure", "send to a person", "+ log in sheet", RED, RED_PALE, 204)]
    for label, t1, t2, c, pale, y in outs:
        s.box(520, y, 220, 74, t1, [t2], pale, c, c)
        s.path(f"M 440 145 C 480 145 480 {y + 37} 518 {y + 37}", c)
        s.text(478, y + 30 if y < 100 else y + 52, label, 10, MUTED, 600, "middle")
    s.arrow(140, 145, 168, 145, BLUE)
    s.arrow(300, 145, 328, 145, BRASS)
    s.text(20, 286, "Each box is a node you drag in. The AI step is the only part that thinks; everything else is fixed.", 11.5, MUTED, 500)
    s.save("agents-intro", "n8n-workflow")


def automation_matrix():
    s = Svg(360, "What to automate: high-volume, low-risk work first; risky work only with a person approving.",
            "A two by two grid for deciding what an agent should handle. The horizontal axis is how many messages of that kind arrive, from few to many. The vertical axis is the risk if the agent gets it wrong, from low to high. Many messages with low risk, such as prices, delivery fees and order status, should be automated fully. Many messages with high risk, such as placing orders and payments, should be automated with a person approving. Few messages with low risk, such as the shop's opening hours on a holiday, are nice to have later. Few messages with high risk, such as complaints, refunds and legal threats, should stay with people.")
    x0, y0, w, h = 120, 30, 600, 280
    s.rect(x0, y0, w / 2, h / 2, PALE, LINE, r=0)
    s.rect(x0 + w / 2, y0, w / 2, h / 2, PALE, LINE, r=0)
    s.rect(x0, y0 + h / 2, w / 2, h / 2, WHITE, LINE, r=0)
    s.rect(x0 + w / 2, y0 + h / 2, w / 2, h / 2, GREEN_PALE, GREEN, r=0)
    cells = [
        (x0 + w / 4, y0 + 50, "Keep with people", ["complaints, refunds,", "legal threats"], RED),
        (x0 + 3 * w / 4, y0 + 50, "Agent drafts, person approves", ["placing orders, payments,", "cancellations"], BRASS),
        (x0 + w / 4, y0 + h / 2 + 50, "Later, if ever", ["rare, simple questions:", "holiday opening hours"], MUTED),
        (x0 + 3 * w / 4, y0 + h / 2 + 50, "Automate fully", ["prices, delivery fees,", "order status, warranty"], GREEN),
    ]
    for cx, cy, t, sub, c in cells:
        s.text(cx, cy, t, 14, c, 700, "middle")
        s.lines(cx, cy + 22, sub, 11.5, MUTED, 500, "middle")
    s.arrow(x0, y0 + h + 14, x0 + w, y0 + h + 14, INK)
    s.text(x0 + w / 2, y0 + h + 34, "How many messages of this kind arrive  →", 12, INK, 600, "middle")
    s.arrow(x0 - 14, y0 + h, x0 - 14, y0, INK)
    s.text(60, y0 + 20, "Risk if", 12, INK, 600, "middle")
    s.text(60, y0 + 36, "it's wrong", 12, INK, 600, "middle")
    s.text(60, y0 + 52, "↑", 14, INK, 600, "middle")
    s.save("agents-intro", "automation-matrix")


# ------------------------------------------------------------------ Building AI Agents with Python


def messages_tokens():
    s = Svg(310, "A model call: a list of messages goes in, counted in tokens; text comes out, also counted and paid for.",
            "A diagram of one call to a language model. The request holds a system message with the agent's instructions, then the conversation: a user message and earlier assistant replies. Everything sent is counted as input tokens; a token is roughly three quarters of an English word. The model returns an assistant message, counted as output tokens, and a stop reason. Cost is input tokens times the input price plus output tokens times the output price, and the whole history is sent again on every call, so long conversations get more expensive.")
    s.rect(20, 20, 330, 230, WHITE, LINE, r=12)
    s.text(36, 44, "Request: a list of messages", 13, INK, 700)
    msgs = [("system", "You are Ọja's sales assistant. Be brief…", BLUE, BLUE_PALE), ("user", "How much is the Tecno Spark 30?", INK, PALE),
            ("assistant", "It's ₦189,000 and in stock.", GREEN, GREEN_PALE), ("user", "Can you deliver to Yaba?", INK, PALE)]
    for i, (role, txt, c, pale) in enumerate(msgs):
        y = 58 + i * 46
        s.rect(36, y, 298, 38, pale, pale, r=8)
        s.text(46, y + 15, role, 10.5, c, 700)
        s.text(46, y + 30, txt, 11, INK, 500)
    s.arrow(350, 135, 420, 135, INK, "input tokens", -8)
    s.rect(424, 95, 130, 80, INK, INK)
    s.text(489, 128, "Model", 13, WHITE, 700, "middle")
    s.lines(489, 146, ["predicts the reply", "token by token"], 11, "#E9E2D2", 400, "middle", 14)
    s.arrow(554, 135, 610, 135, GREEN, "output", -8)
    s.box(612, 85, 128, 100, "Response", ["assistant message", "+ stop_reason", "+ token counts"], GREEN_PALE, GREEN, GREEN)
    s.rect(20, 262, 720, 38, PALE, BRASS, r=8)
    s.text(380, 286, "Cost = input tokens × input price + output tokens × output price. The whole history is sent again on every call.", 11.5, INK, 600, "middle")
    s.save("agents-build", "messages-tokens")


def tool_calling():
    s = Svg(400, "Tool calling: the model asks for a tool, your code runs it, the result goes back, the model answers.",
            "A sequence diagram with three lanes: the customer, the model and your code. The customer asks whether order OJ205876 has left. Your code sends the message and the tool definitions to the model. The model does not reply with text; it returns a tool use request: find_order with order_id OJ205876. Your code checks the request, runs the real function against the orders data and sends back a tool result: dispatched, arriving 1 November. The model reads the result and writes the final reply, which your code sends to the customer. The model never touches the database; your code does.")
    lanes = [("Customer", 90, BLUE), ("Your code", 380, BRASS), ("Model", 670, INK)]
    for name, x, c in lanes:
        s.rect(x - 70, 16, 140, 32, WHITE, c, r=16, width=1.6)
        s.text(x, 37, name, 13, c, 700, "middle")
        s.parts.append(f'<line x1="{x}" y1="48" x2="{x}" y2="388" stroke="{LINE}" stroke-width="1.2" stroke-dasharray="4 4"/>')
    steps = [
        (90, 380, 76, "\"Has my order OJ205876 left?\"", BLUE),
        (380, 670, 126, "messages + tool definitions", BRASS),
        (670, 380, 176, "tool_use: find_order(order_id=\"OJ205876\")", INK),
        (380, 380, 0, "", BRASS),
        (380, 670, 266, "tool_result: {status: dispatched, eta: 1 Nov}", BRASS),
        (670, 380, 316, "\"Yes, it left today and arrives 1 Nov.\"", INK),
        (380, 90, 362, "reply sent on WhatsApp", BRASS),
    ]
    for x1, x2, y, label, c in steps:
        if x1 == x2:
            s.rect(300, 196, 160, 46, PALE, BRASS, r=8)
            s.text(380, 215, "your code checks it,", 11, INK, 600, "middle")
            s.text(380, 231, "then runs find_order()", 11, INK, 600, "middle")
            continue
        s.arrow(x1, y, x2 + (-6 if x2 > x1 else 6), y, c)
        s.text((x1 + x2) / 2, y - 7, label, 11, INK, 500, "middle")
    s.save("agents-build", "tool-calling")


def memory():
    s = Svg(300, "Three kinds of memory: the conversation, a running summary, and long-term facts stored in a database.",
            "Three boxes show the kinds of memory an agent can have. Short-term memory is the conversation itself, sent to the model on every call; it is exact but grows expensive, so it is trimmed to the last messages. A running summary replaces old messages with a few sentences, such as customer wants a laptop under ₦700,000 for school, which keeps the gist cheaply. Long-term memory is facts saved in a database between conversations, such as the customer's name, area and last order, which the agent looks up with a tool. Only facts the customer would expect you to keep are saved, and they can ask for them to be deleted.")
    cols = [("Short-term", "the conversation", ["Every message so far,", "sent on every call", "", "exact, but grows: trim", "to the last 10 or so"], BLUE, BLUE_PALE),
            ("Summary", "the gist, in a few lines", ["\"Wants a laptop under", "₦700k for school; prefers", "new; lives in Yaba\"", "", "cheap, but loses detail"], BRASS, PALE),
            ("Long-term", "facts in a database", ["name, area, last order,", "language preference", "", "looked up with a tool;", "customer can ask to delete"], GREEN, GREEN_PALE)]
    for i, (t, sub, items, c, pale) in enumerate(cols):
        x = 20 + i * 245
        s.rect(x, 20, 230, 230, pale, c, r=12, width=1.6)
        s.text(x + 115, 52, t, 16, c, 700, "middle")
        s.text(x + 115, 72, sub, 11.5, MUTED, 600, "middle")
        s.lines(x + 115, 110, items, 12, INK, 500, "middle", 20)
    s.text(380, 282, "Within one chat  →  across a long chat  →  across chats, weeks apart", 12, MUTED, 600, "middle")
    s.save("agents-build", "memory")


def rag():
    s = Svg(330, "Retrieval-augmented generation: find the relevant approved answers first, then let the model answer from them with sources.",
            "A pipeline in two stages. Before any customer arrives, the shop's help answers are split into chunks and indexed for search. When a customer asks, can I pay on delivery in Ajah, the agent searches the index and retrieves the top three matching chunks, such as the payment on delivery rule. Those chunks are put into the prompt with an instruction to answer only from them and to say which one it used. The model replies: payment on delivery is only available in Ikeja, Ogba and Ojodu for orders under ₦150,000, citing FAQ05. If nothing relevant is found, the agent says so and offers a person, instead of guessing.")
    s.text(20, 30, "Once, in advance", 12, MUTED, 700)
    s.box(20, 42, 150, 64, "24 help answers", ["delivery, payment,", "warranty, returns…"], WHITE, LINE)
    s.arrow(170, 74, 210, 74, MUTED)
    s.box(212, 42, 150, 64, "Index", ["split into chunks,", "made searchable"], PALE, BRASS, BRASS)
    s.text(20, 150, "Every question", 12, MUTED, 700)
    s.box(20, 162, 150, 70, "Question", ["\"Can I pay on", "delivery in Ajah?\""], BLUE_PALE, BLUE, BLUE)
    s.arrow(170, 197, 210, 197, BLUE, "search")
    s.box(212, 162, 150, 70, "Top 3 chunks", ["FAQ05 payment on", "delivery, FAQ01…"], PALE, BRASS, BRASS)
    s.arrow(287, 106, 287, 160, BRASS)
    s.arrow(362, 197, 402, 197, BRASS)
    s.box(404, 152, 150, 90, "Prompt", ["instructions + chunks", "\"answer only from", "these; cite the ID\""], WHITE, INK)
    s.arrow(554, 197, 594, 197, INK)
    s.box(596, 140, 144, 114, "Answer", ["\"Only in Ikeja, Ogba", "and Ojodu, under", "₦150,000 [FAQ05]\""], GREEN_PALE, GREEN, GREEN)
    s.rect(20, 272, 720, 40, RED_PALE, RED, r=8)
    s.text(380, 297, "Nothing relevant found? Say so and offer a person. Never let the model fill the gap with a guess.", 11.5, RED, 600, "middle")
    s.save("agents-build", "rag")


def mcp():
    s = Svg(350, "MCP: one standard way for any AI app to use your tools and data, through small servers.",
            "A diagram of the Model Context Protocol. On the left are hosts: AI applications such as Claude Desktop, an IDE, or your own agent. Each host has an MCP client. On the right are MCP servers, each a small program that exposes one system: an Ọja orders server with tools find order and create payment link, a Google Sheets server with the price list as a resource, and a files server. The client and servers talk the same protocol, so any host can use any server without custom code for each pair. A server exposes three kinds of thing: tools (actions the model can call), resources (data the app can read) and prompts (ready-made instructions).")
    s.text(20, 30, "Hosts (AI apps)", 13, INK, 700)
    for i, h in enumerate(["Claude Desktop", "An IDE (Cursor, VS Code)", "Your own agent"]):
        y = 44 + i * 70
        s.rect(20, y, 220, 56, WHITE, LINE)
        s.text(36, y + 24, h, 12.5, INK, 700)
        s.pill(36, y + 31, "MCP client", BLUE_PALE, BLUE, 10)
    s.rect(290, 60, 180, 160, PALE, BRASS, r=14, width=1.6)
    s.text(380, 120, "MCP", 22, BRASS, 700, "middle")
    s.text(380, 142, "one standard protocol", 11, MUTED, 600, "middle")
    s.text(380, 158, "(JSON-RPC)", 11, MUTED, 600, "middle")
    for i in range(3):
        s.arrow(240, 72 + i * 70, 288, 140, BLUE)
    s.text(520, 30, "MCP servers", 13, INK, 700)
    servers = [("Ọja orders server", ["tools: find_order,", "create_payment_link"], GREEN, GREEN_PALE), ("Google Sheets server", ["resource: price list"], GREEN, GREEN_PALE), ("Files server", ["resources: invoices"], GREEN, GREEN_PALE)]
    for i, (n, sub, c, pale) in enumerate(servers):
        y = 44 + i * 70
        s.box(520, y, 220, 56, n, sub, pale, c, c, 12.5)
        s.arrow(470, 140, 518, y + 28, GREEN)
    s.rect(20, 272, 720, 62, WHITE, LINE, r=10)
    s.text(36, 294, "A server exposes three kinds of thing:", 12, INK, 700)
    x = 36
    for t in ["Tools: actions the model can call", "Resources: data the app can read", "Prompts: ready-made instructions"]:
        x += s.pill(x, 306, t, PALE, INK, 11) + 10
    s.save("agents-build", "mcp")


def multi_agent():
    s = Svg(360, "Three multi-agent patterns: a router, an orchestrator with workers, and an evaluator that checks a writer.",
            "Three patterns side by side. A router reads each message and sends it to one specialist: sales, order tracking or after-sales. An orchestrator breaks a big task into parts and gives each to a worker, such as a business quote for 20 laptops: one worker checks stock, one prices, one drafts the quote, and the orchestrator combines them. An evaluator-optimizer has one agent write, such as a promotional broadcast, and a second check it against rules, such as no false claims and correct prices, sending it back until it passes. Below, a note: start with one agent; add more only when one agent's instructions or tools get too big.")
    titles = [("Router", BLUE), ("Orchestrator–workers", BRASS), ("Evaluator–optimizer", GREEN)]
    for i, (t, c) in enumerate(titles):
        x = 20 + i * 245
        s.rect(x, 20, 230, 270, WHITE, c, r=12, width=1.6)
        s.text(x + 115, 46, t, 14, c, 700, "middle")
    # router: router box on the left, specialists stacked on the right
    s.box(32, 140, 84, 60, "Router", ["reads it"], BLUE_PALE, BLUE, BLUE, 12)
    for j, t in enumerate(["Sales", "Order tracking", "After-sales"]):
        y = 76 + j * 72
        s.rect(140, y, 98, 44, WHITE, LINE)
        s.lines(189, y + 19, t.split(" ") if len(t) > 10 else [t], 11, INK, 600, "middle", 13)
        s.path(f"M 116 170 C 128 170 128 {y + 22} 138 {y + 22}", BLUE)
    s.text(135, 280, "one specialist per message", 10.5, MUTED, 600, "middle")
    # orchestrator
    s.box(305, 62, 150, 44, "Orchestrator", ["quote for 20 laptops"], PALE, BRASS, BRASS, 12)
    for j, t in enumerate(["check stock", "price it", "draft quote"]):
        x = 275 + j * 72
        s.rect(x, 140, 66, 46, WHITE, LINE)
        s.lines(x + 33, 159, t.split(" "), 10.5, INK, 600, "middle", 12)
        s.arrow(380, 106, x + 33, 138, BRASS)
        s.arrow(x + 33, 186, 380 + (j - 1) * 30, 224, BRASS)
    s.rect(320, 226, 120, 30, PALE, BRASS)
    s.text(380, 246, "combine the parts", 11, INK, 600, "middle")
    # evaluator
    s.box(545, 66, 150, 50, "Writer", ["drafts a broadcast"], GREEN_PALE, GREEN, GREEN, 12)
    s.box(545, 176, 150, 50, "Evaluator", ["checks prices, claims"], WHITE, INK, INK, 12)
    s.path("M 600 116 L 600 174", GREEN)
    s.path("M 640 176 L 640 118", RED, "4 3")
    s.text(700, 152, "fix it", 10.5, RED, 600, "middle")
    s.text(620, 258, "passes → send", 11, GREEN, 700, "middle")
    s.rect(20, 304, 720, 40, PALE, BRASS, r=8)
    s.text(380, 329, "Start with one agent. Add more only when one agent's instructions or tool list get too big to manage.", 11.5, INK, 600, "middle")
    s.save("agents-build", "multi-agent")


# ------------------------------------------------------------------ WhatsApp and Voice Agents


def whatsapp_flow():
    s = Svg(360, "How a WhatsApp message reaches your agent and how the reply gets back, through Meta's Cloud API.",
            "A diagram of the WhatsApp Business Platform message flow. A customer sends a message on WhatsApp. Meta's Cloud API receives it and calls your webhook, a web address on your server, with the message as JSON. Your server replies 200 OK at once, then runs the agent, which may use tools such as the orders database. To answer, your server calls the Cloud API's send message endpoint with your access token, and Meta delivers the reply to the customer's phone, with delivery and read receipts coming back to the webhook. A banner notes the 24-hour rule: free-form replies are allowed within 24 hours of the customer's last message; after that only approved template messages can be sent.")
    s.box(20, 110, 120, 80, "Customer", ["WhatsApp on", "their phone"], BLUE_PALE, BLUE, BLUE)
    s.box(200, 110, 140, 80, "Meta Cloud API", ["WhatsApp Business", "Platform"], WHITE, INK)
    s.box(450, 90, 150, 120, "Your server", ["webhook receives JSON", "→ 200 OK at once", "→ runs the agent", "→ calls send API"], PALE, BRASS, BRASS)
    s.box(640, 110, 100, 80, "Tools", ["orders, stock,", "payment links"], GREEN_PALE, GREEN, GREEN)
    s.arrow(140, 135, 198, 135, BLUE, "message")
    s.arrow(340, 125, 448, 125, INK, "webhook POST")
    s.arrow(448, 175, 342, 175, BRASS, "send message")
    s.arrow(198, 165, 142, 165, INK, "reply")
    s.arrow(600, 150, 638, 150, GREEN)
    s.text(380, 248, "Delivery and read receipts also come back to the webhook as status updates.", 11.5, MUTED, 500, "middle")
    s.rect(20, 270, 720, 72, RED_PALE, RED, r=10)
    s.text(380, 294, "The 24-hour window", 13, RED, 700, "middle")
    s.text(380, 313, "Within 24 hours of the customer's last message you can reply freely. After that, you can only send", 11.5, INK, 500, "middle")
    s.text(380, 330, "a template that Meta has approved (an order update, a reminder, a promotion), and templates are charged.", 11.5, INK, 500, "middle")
    s.save("whatsapp-agents", "whatsapp-flow")


def handoff():
    s = Svg(350, "Handing over to a person: clear triggers, a summary for the agent, and the customer told what happens next.",
            "A diagram of a good handover. On the left, triggers that hand the conversation to a person: the customer asks for a human, a complaint or refund, a payment problem, the agent is unsure twice, or a high-value order. In the middle, the handover: the agent stops replying, writes a short summary with the order number and what was already tried, and tells the customer a person will reply, with the expected time. On the right, the human team inbox, where a person picks it up within the target time and the agent stays out of the conversation until the person hands it back.")
    s.rect(20, 20, 220, 290, WHITE, RED, r=12, width=1.6)
    s.text(130, 46, "Triggers", 14, RED, 700, "middle")
    for i, t in enumerate(["asks for a human", "complaint or refund", "payment problem", "unsure twice in a row", "order over ₦500,000", "sounds angry or upset"]):
        s.rect(36, 62 + i * 39, 188, 30, RED_PALE, RED_PALE)
        s.text(130, 82 + i * 39, t, 11.5, INK, 600, "middle")
    s.rect(280, 60, 210, 210, PALE, BRASS, r=12, width=1.6)
    s.text(385, 86, "The handover", 14, BRASS, 700, "middle")
    s.lines(300, 116, ["1. The agent stops replying", "2. It writes a summary:", "    order, issue, what it tried", "3. Tells the customer:", "    \"A person will reply", "    within 30 minutes\""], 11.5, INK, 500, gap=21)
    s.arrow(240, 165, 278, 165, RED)
    s.rect(530, 60, 210, 210, GREEN_PALE, GREEN, r=12, width=1.6)
    s.text(635, 86, "Team inbox", 14, GREEN, 700, "middle")
    s.lines(548, 116, ["A person picks it up", "within the target time,", "reads the summary,", "", "and hands it back to", "the agent when done"], 11.5, INK, 500, gap=21)
    s.arrow(490, 165, 528, 165, BRASS)
    s.text(380, 334, "The customer never repeats themselves, and never waits without being told how long.", 12, MUTED, 600, "middle")
    s.save("whatsapp-agents", "handoff")


def voice_pipeline():
    s = Svg(330, "A voice agent's pipeline: phone call, speech to text, the agent, text to speech, all within about a second.",
            "A pipeline for a voice agent that answers Ọja's phone line. The caller speaks; a telephony provider such as Twilio or Africa's Talking carries the call to your server as audio. Speech-to-text turns the audio into words, the agent decides the reply using its tools, and text-to-speech turns the reply into audio that is played back to the caller. Under each stage is a time budget: about 300 milliseconds for speech to text, 500 for the agent, 200 for text to speech, so the caller hears an answer in about a second. A note says to stream each stage and to let the caller interrupt.")
    stages = [("Caller", "speaks", BLUE, BLUE_PALE, ""), ("Telephony", "Twilio, Africa's Talking", INK, WHITE, "network"), ("Speech to text", "audio → words", BRASS, PALE, "~300 ms"),
              ("Agent", "decides, uses tools", GREEN, GREEN_PALE, "~500 ms"), ("Text to speech", "words → audio", BRASS, PALE, "~200 ms")]
    for i, (t, sub, c, pale, ms) in enumerate(stages):
        x = 20 + i * 148
        s.box(x, 70, 130, 80, t, [sub], pale, c, c, 12.5)
        if ms:
            s.text(x + 65, 172, ms, 12, c, 700, "middle")
        if i < len(stages) - 1:
            s.arrow(x + 130, 110, x + 146, 110, MUTED)
    s.path("M 728 152 C 728 235 85 235 85 154", BLUE, "5 4")
    s.text(385, 250, "the caller hears the answer: about 1 second from the end of their sentence", 12, BLUE, 600, "middle")
    s.rect(20, 274, 720, 40, PALE, BRASS, r=8)
    s.text(380, 299, "Stream every stage, keep replies short, and let the caller interrupt: silence over 2 seconds feels broken.", 11.5, INK, 600, "middle")
    s.save("whatsapp-agents", "voice-pipeline")


# ------------------------------------------------------------------ Capstone


def capstone_architecture():
    s = Svg(425, "The capstone system: Ọja's WhatsApp sales and support agent, with its tools, guardrails, people and monitoring.",
            "An architecture diagram for the capstone. Customers message on WhatsApp in English, Pidgin, Yoruba, Igbo or Hausa. The message reaches a webhook and the agent. The agent has instructions, a knowledge base of approved answers searched by retrieval, and four tools: quote price, check order, create order (which needs the customer to confirm and a payment link, never card details) and hand over to a person. Guardrails sit around it: step limits, refusals for card details and other customers' data, and approval rules. Every run is logged; a dashboard tracks correct actions, unsafe actions, handovers, cost per resolved conversation and satisfaction; a weekly review of failures feeds back into the test set.")
    s.box(20, 150, 120, 90, "Customers", ["WhatsApp: English,", "Pidgin, Yoruba,", "Igbo, Hausa"], BLUE_PALE, BLUE, BLUE, 12.5)
    s.box(170, 165, 100, 60, "Webhook", ["Cloud API"], WHITE, INK, INK, 12.5)
    s.arrow(140, 195, 168, 195, BLUE)
    s.arrow(270, 195, 298, 195, INK)
    s.rect(300, 40, 260, 300, PALE, BRASS, r=14, width=1.8)
    s.text(430, 66, "The agent", 15, BRASS, 700, "middle")
    s.rect(316, 80, 228, 44, WHITE, LINE)
    s.text(430, 98, "Instructions + knowledge (RAG)", 11.5, INK, 700, "middle")
    s.text(430, 114, "24 approved answers, cited", 10.5, MUTED, 500, "middle")
    s.text(316, 146, "Tools", 12, INK, 700)
    for i, (t, c) in enumerate([("quote_price", GREEN), ("check_order", GREEN), ("create_order: confirm + pay link", BRASS), ("hand_over to a person", RED)]):
        s.rect(316, 156 + i * 34, 228, 28, WHITE, c)
        s.text(328, 175 + i * 34, t, 11, INK, 600)
    s.rect(316, 296, 228, 30, RED_PALE, RED)
    s.text(430, 316, "Guardrails: step limit, refusals", 11, RED, 700, "middle")
    s.box(600, 40, 140, 90, "People", ["team inbox,", "approvals,", "complaints"], RED_PALE, RED, RED, 12.5)
    s.arrow(560, 241, 600, 100, RED)
    s.box(600, 160, 140, 80, "Data", ["orders, stock,", "price list"], GREEN_PALE, GREEN, GREEN, 12.5)
    s.arrow(560, 195, 598, 200, GREEN)
    s.box(600, 270, 140, 100, "Monitoring", ["correct & unsafe", "actions, handovers,", "cost, satisfaction"], WHITE, INK, INK, 12.5)
    s.arrow(560, 320, 598, 320, INK)
    s.path("M 670 370 L 670 392 L 230 392 L 230 229", MUTED, "5 4")
    s.text(450, 412, "weekly review: failures become new test cases", 11, MUTED, 600, "middle")
    s.save("agents-capstone", "architecture")


if __name__ == "__main__":
    for fn in [chatbot_automation_agent, agent_loop, agent_anatomy, n8n_workflow, automation_matrix, messages_tokens, tool_calling, memory, rag, mcp, multi_agent, whatsapp_flow, handoff, voice_pipeline, capstone_architecture]:
        fn()
    print("diagrams written to", ROOT)
