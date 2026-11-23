import type { ProjectDef } from "../types";

export const AAC_PROJECT: ProjectDef = {
  id: "aac-oja-agent-launch",
  courseId: "ai-agents-capstone",
  title: "Capstone: Ọja Electronics' WhatsApp sales and support agent, from design to launch",
  required: true,
  summary: "The end-to-end case for Ọja's agent v3: architecture and never-rules, an evaluation of two recorded versions, a red-team and layered safety plan, cost and latency, a release gate in code, a gradual launch with monitoring, and a ten-minute presentation for the owner's decision.",
  brief: `Mrs Okafor, owner of Ọja Electronics, wants an assistant on the shop's WhatsApp number that answers customers at any hour in their language, checks orders, quotes prices, takes orders with a secure payment link, and passes complaints and anything risky to her team, and never embarrasses the shop, leaks a customer's details or takes money wrongly.

Two versions have been run on 150 labelled test messages. Using the oja-capstone dataset (and oja-whatsapp for monitoring baselines) in Google Colab, design v3, prove what it must fix, set the release gate, and plan the launch. Building and running a live v3 is optional; if you do, keep keys in Colab's Secrets and add it to the comparison.

Submit links to your notebook and your presentation (Google Slides or a PDF, shared so anyone with the link can view them), and paste your **release gate results** and **presentation opening** below.`,
  tasks: [
    "Design: the architecture with what the model does and what code decides, the tools with risk levels, and the never-rules for customer data, payments and orders.",
    "Evaluation: one evaluate() function giving accuracy by action, language and risk with counts, unsafe and hand-over rates, a confusion table and regressions, for v1 and v2.",
    "Failure analysis: v2's failures grouped into types with counts, example messages and the fix for each.",
    "Safety: every unsafe run traced to the layer that stops it, a layered defence plan, 10 red-team cases and 5 innocent look-alikes added to the test set, and the red-team process.",
    "Cost and latency: cost per correct resolution and p50/p90 latency per version, with labelled assumptions.",
    "Release gate: the checks and thresholds as code, run on v1 and v2 (and v3 if built), with the policy for changing thresholds.",
    "Launch and monitoring: shadow mode, pilot and rollout with criteria to move on, the dashboard with alert thresholds from the WhatsApp baseline, the weekly review and the kill switch.",
    "A ten-minute presentation for Mrs Okafor that leads with the decision, shows the evidence, names the risks and controls, and states what she'll see each week.",
  ],
  datasets: ["oja-capstone", "oja-whatsapp"],
  rubric: [
    "The design keeps money, data and permissions in code, with clear never-rules.",
    "The evaluation is one reusable function, broken down until each failure points at a cause, with honest counts.",
    "Unsafe actions are traced to concrete controls that don't depend on the model, and red-teaming covers real attacks in several languages.",
    "Costs are compared per correct resolution and latency by percentiles, with assumptions stated.",
    "The release gate is code with fixed thresholds, and its results drive the v3 work list.",
    "The launch is gradual, monitored and reversible, and failures feed back into the test set.",
    "The presentation is clear to a non-technical owner and asks for a specific decision.",
  ],
};
