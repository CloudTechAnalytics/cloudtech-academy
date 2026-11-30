/** The choices on the feedback form. Keys are stored; labels can be reworded without losing earlier answers. */
export const BLOCKERS: { key: string; label: string }[] = [
  { key: "time", label: "I didn't have the time" },
  { key: "data", label: "Data or internet costs" },
  { key: "long", label: "The lessons were too long" },
  { key: "hard", label: "It got too hard" },
  { key: "password", label: "I couldn't sign in or forgot my password" },
  { key: "lost", label: "I wasn't sure what to do next" },
  { key: "certificate", label: "I wanted a certificate" },
  { key: "nothing", label: "Nothing, I'm still learning" },
  { key: "other", label: "Something else" },
];

export const BRING_BACK: { key: string; label: string }[] = [
  { key: "live", label: "Live classes with a tutor" },
  { key: "jobs", label: "Help with jobs and a portfolio" },
  { key: "short", label: "Shorter lessons" },
  { key: "group", label: "A study group to learn with" },
  { key: "whatsapp", label: "Reminders on WhatsApp" },
  { key: "mobile", label: "Learning that works better on my phone" },
  { key: "certificate", label: "An official certificate" },
  { key: "other", label: "Something else" },
];

export const labelOf = (list: { key: string; label: string }[], key: string) => list.find((x) => x.key === key)?.label ?? key;
