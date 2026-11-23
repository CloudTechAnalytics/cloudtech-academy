import type { ProjectDef } from "../types";

export const AGF_PROJECT: ProjectDef = {
  id: "agf-oja-first-assistant",
  courseId: "ai-agents-foundations",
  title: "Ọja Electronics: the case for a first AI assistant, with a working prototype",
  required: true,
  summary: "A business case from Ọja's October inbox, a tested no-code assistant, an automation design with an AI step, and an agent policy covering approvals, privacy and scams, ending in a phased recommendation.",
  brief: `Mrs Okafor, owner of Ọja Electronics in Computer Village, has been quoted ₦2.5 million to "build an AI agent". Before she spends anything, she wants to know what an agent should do for Ọja, what it will save, what could go wrong, and to see one working.

Use the oja-inbox dataset (in Google Sheets or Excel) and the oja-agent help answers and price list. Build your assistant as a custom GPT, a Claude Project or a Gemini Gem. No code is needed.

Submit one link (a Google Doc, Google Slides or a PDF in Google Drive, shared so anyone with the link can view it), and paste your **recommendation summary** and **test sheet results** below.`,
  tasks: [
    "The case in numbers: messages by channel and intent, after-hours share, reply times in and out of hours, unanswered after-hours messages, and staff hours, split by what the manager marked full, with_human and no.",
    "Agent instructions written with the eight-part template (role, goal, knowledge, tools, rules, handover, tone, format).",
    "A working assistant with Ọja's help answers and price list, and a test sheet of at least 20 messages (including Pidgin and one of Yoruba, Igbo or Hausa, a pasted card number, an injection attempt and a complaint), with pass or fail, the fixes made and the re-run.",
    "An automation design with a trigger, an AI step (classify, extract or draft) with its prompt, routed paths, a safe default to a person, and a log, drawn as a diagram.",
    "A volume × risk plan placing every intent, with in, on or out of the loop for each, and an agent policy covering approvals, handovers, privacy under the NDPA, card details and injection.",
    "A recommendation for Mrs Okafor: what to build first, in phases, with measures, today's numbers and targets, and what will not be automated.",
  ],
  datasets: ["oja-inbox", "oja-agent"],
  rubric: [
    "Numbers are correct, come from the data, and support the recommendation.",
    "Instructions are specific, give reasons for important rules, and say what to do when unsure.",
    "The assistant is tested on realistic and adversarial messages, and failures are fixed and re-tested.",
    "The automation keeps AI to narrow jobs and sends anything uncertain to a person.",
    "Risky actions need approval; complaints, refunds and payment problems go to people.",
    "Privacy and scam protections are concrete, not vague.",
    "The recommendation is phased, measurable and honest about limits.",
  ],
};
