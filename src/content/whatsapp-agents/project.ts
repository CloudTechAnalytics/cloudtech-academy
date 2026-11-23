import type { ProjectDef } from "../types";

export const WVA_PROJECT: ProjectDef = {
  id: "wva-oja-whatsapp-voice",
  courseId: "whatsapp-voice-agents",
  title: "Ọja Electronics on WhatsApp and the phone: design, code and launch gate",
  required: true,
  summary: "A launch-ready design for Ọja's WhatsApp agent and a voice pilot: platform plan, tested webhook and payment code, conversation design in five languages, hand-overs, a scorecard from two months of conversations, and a launch gate with a kill switch.",
  brief: `Mrs Okafor is ready to launch agent v3 on WhatsApp and pilot a phone line. She needs one document for the developer and the staff, backed by working code for the risky parts and evidence from September and October.

Use the oja-whatsapp dataset in Google Colab. Live WhatsApp, Paystack and voice accounts are optional: use test keys and sandbox numbers if you try them, and keep every token and secret in Colab's Secrets. Submit a link to your notebook and your design document (shared so anyone with the link can view them), and paste your **launch decision** and **scorecard** below.`,
  tasks: [
    "Platform plan: verification, provider or Cloud API (with reasons), the number migration, opt-in wording, templates by category and a monthly cost estimate from Meta's current rate card.",
    "Webhook code with tests: verification handshake, signature check, duplicates, status updates and the 24-hour window, tested with a forged body, a repeat delivery and a closed window.",
    "Conversation design: the greeting with disclosure, a full order conversation with buttons or lists, replies in English, Pidgin and at least one of Yoruba, Igbo or Hausa, and the clarify-then-hand-over fallback.",
    "Orders and payments: the order state machine, the Paystack request in kobo, the verified payment webhook with signature, amount and repeat checks, and the never list.",
    "Hand-overs and measurement: triggers, the staff summary, a v1 versus v2 scorecard overall and by language and intent, the complaints closed by the agent, and the weekly review.",
    "Voice: a design for an after-hours phone line with shortlisted providers, a latency budget, barge-in, payment by link, hand-over and recording notice, plus a plan for WhatsApp voice notes.",
    "The launch gate with thresholds, who decides, and the kill switch, ending in a launch decision.",
  ],
  datasets: ["oja-whatsapp"],
  rubric: [
    "The setup follows WhatsApp's rules: Business Platform, opt-in, templates outside the window, quality protected.",
    "Webhook code verifies signatures, deduplicates, replies fast and checks the window, with tests.",
    "Conversations are short, tappable and in the customer's language, with honest fallbacks.",
    "Money moves only through code: confirmed by a tap, amounts from records, payment confirmed only by the verified provider event.",
    "Hand-overs are clear and measured; the scorecard compares like with like and names concerns.",
    "The voice design meets a realistic latency target and never collects card details.",
    "The launch decision has numeric gates, a review and a kill switch.",
  ],
};
