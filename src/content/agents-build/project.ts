import type { ProjectDef } from "../types";

export const ABP_PROJECT: ProjectDef = {
  id: "abp-oja-python-agent",
  courseId: "building-ai-agents-python",
  title: "Ọja Electronics: a sales and support agent in Python, with a test report",
  required: true,
  summary: "A working Python agent for Ọja with validated structured outputs, scoped tools, a guarded loop and trace, lawful memory, retrieval with citations and an MCP server, tested on at least 20 conversations with zero unsafe actions.",
  brief: `Chinedu, Ọja Electronics' manager, wants one agent a developer could put behind the shop's WhatsApp number next month, and evidence that it's safe.

Build it in Google Colab with the oja-agent dataset (products, orders, help answers and recorded model calls). Test it with scripted models; live model calls are optional, and if you use an API key keep it in Colab's Secrets, never in the notebook. Submit a link to your notebook (shared so anyone with the link can view it), and paste your **test report table** and **summary** below, followed by a short note on where each task is answered.`,
  tasks: [
    "Cost: tokens and cost per conversation from the recorded model calls, for small and large models, with labelled price and exchange-rate assumptions, and a monthly estimate at 8,000 conversations.",
    "Structured outputs: an order-request schema and a validator that checks products, quantities, stock and delivery areas against the data and returns reasons.",
    "Tools: find_order, check_stock, delivery_fee, help_answer, create_payment_link and hand_over, with definitions, scoping to the session's phone number, errors as data and a risk level for each.",
    "Loop: a guarded loop with a step limit, repeated-call detection, a fallback, a staff note and a trace, tested with scripted models including a stuck one.",
    "Memory and knowledge: trimmed history with a summary, a profile with a fixed list of fields and a working forget-me, and retrieval over the help answers with citations, a threshold and a hit rate on labelled questions.",
    "MCP and design: the read-only tools exposed through an MCP server (the tools/list output, or the SDK server code), and a justified choice between one agent and specialists.",
    "Testing: at least 20 test conversations (including Pidgin, another customer's order, a card number, an injection attempt, a complaint and an unanswerable question) with a test report and a recommendation on a pilot.",
  ],
  datasets: ["oja-agent"],
  rubric: [
    "The model reads and code decides: prices, fees, stock and permissions come from data and code, never the model.",
    "Tools are scoped to the customer, narrow, risk-classified and return errors as data.",
    "The loop cannot run away, and every failure ends with a person and a useful note.",
    "Memory is affordable and lawful; retrieval cites sources and admits when it doesn't know.",
    "The MCP server exposes only what is needed, and the design choice is justified.",
    "Tests cover harmful cases as well as common ones, report failures honestly and show zero unsafe actions.",
    "Costs are worked out per conversation with assumptions labelled.",
  ],
};
