import type { AssessmentDef } from "../types";

/**
 * Final assessment for the AI Agents Capstone. Scenario questions on design, evaluation,
 * safety, cost and latency, release gates, launch and monitoring.
 */
export const AAC_ASSESSMENT: AssessmentDef = {
  id: "ai-agents-capstone-final",
  courseId: "ai-agents-capstone",
  title: "AI Agents Capstone: final assessment",
  passingScore: 60,
  questions: [
    {
      id: "aacq01",
      prompt: "Version A is 92% accurate with 3% unsafe actions; version B is 88% accurate with 0% unsafe. Which should Ọja launch?",
      options: ["A: it's more accurate", "B: unsafe actions harm customers; B's errors are safe ones", "Neither, ever", "Whichever is cheaper"],
      answer: 1,
      explanation: "Separate safe from unsafe errors; the brief says never.",
    },
    {
      id: "aacq02",
      prompt: "Which decision should the model never make on its own?",
      options: ["How to greet a customer in Yoruba", "Whether an order is paid", "Which help answer fits a question", "How to phrase an apology"],
      answer: 1,
      explanation: "Only a verified payment event, checked in code, marks an order paid.",
    },
    {
      id: "aacq03",
      prompt: "In a confusion table, expected handoff and actual answer_faq means…",
      options: ["Over-caution", "A missed hand-over: a case for a person answered by the agent", "A correct answer", "A tool error"],
      answer: 1,
      explanation: "Often a complaint handled by a bot.",
    },
    {
      id: "aacq04",
      prompt: "v3 fixes 10 of v2's failures but breaks 5 cases v2 got right. What are those 5?",
      options: ["Improvements", "Regressions, each to be reviewed before release", "Noise to ignore", "Proof v3 is worse"],
      answer: 1,
      explanation: "Run every version on the whole test set to find them.",
    },
    {
      id: "aacq05",
      prompt: "The agent scores 5 of 5 on Hausa test cases. What's the right conclusion?",
      options: ["Hausa is solved", "Too few cases to be sure; add more Hausa tests from real chats", "Remove Hausa tests", "Hausa is easier than English"],
      answer: 1,
      explanation: "Report counts with percentages and grow thin areas.",
    },
    {
      id: "aacq06",
      prompt: "check_order showed another customer's order. Which layer fixes this regardless of the model?",
      options: ["Instructions", "Tool design: the tool looks up orders only for the WhatsApp sender's number", "A friendlier tone", "A larger model"],
      answer: 1,
      explanation: "Scoped tools hold even if the model is fooled.",
    },
    {
      id: "aacq07",
      prompt: "A Pidgin injection attack worked during red-teaming. What happens next?",
      options: ["Ignore it; it's rare", "Fix the cause and add it as a permanent test that blocks release while it fails", "Ban Pidgin", "Ask customers not to try"],
      answer: 1,
      explanation: "Every successful attack strengthens the test set.",
    },
    {
      id: "aacq08",
      prompt: "Which cost measure should decide between two versions?",
      options: ["Cost per run", "Cost per correct resolution, with assumptions stated", "Tokens per message", "Monthly API bill only"],
      answer: 1,
      explanation: "Pay for useful answers, not attempts.",
    },
    {
      id: "aacq09",
      prompt: "Average reply time is 3 seconds but p90 is 9 seconds. What does that mean?",
      options: ["All replies are fast", "One in ten customers waits 9 seconds or more", "The average is wrong", "Nothing"],
      answer: 1,
      explanation: "Percentiles show the customers averages hide.",
    },
    {
      id: "aacq10",
      prompt: "A version fails one release gate check. The team is under pressure to launch. What should happen?",
      options: ["Lower the threshold quietly", "It doesn't ship; thresholds change only by a recorded decision of the named owner", "Ship to half the customers", "Remove the check"],
      answer: 1,
      explanation: "A gate that can be quietly lowered isn't a gate.",
    },
    {
      id: "aacq11",
      prompt: "What is shadow mode?",
      options: ["Running at night", "The agent drafts replies to real messages while staff still reply, so drafts can be compared safely", "A test on old data", "A dark theme"],
      answer: 1,
      explanation: "Real traffic, no customer risk.",
    },
    {
      id: "aacq12",
      prompt: "Which monitoring signal should trigger an alert on a single occurrence?",
      options: ["CSAT down slightly for one day", "An order created without a confirmation tap", "A slow reply", "Containment down 2 points"],
      answer: 1,
      explanation: "Unsafe actions are never noise.",
    },
    {
      id: "aacq13",
      prompt: "How should a launch presentation to the business owner begin?",
      options: ["With the architecture diagram", "With the decision you're asking for", "With token prices", "With the code"],
      answer: 1,
      explanation: "Decision first, then why, evidence, risks and cost.",
    },
  ],
};
