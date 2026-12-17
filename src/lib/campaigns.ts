import type {
  Campaign,
  CampaignCategory,
  CampaignInput,
  CampaignRegistration,
  CampaignRegistrationState,
  CampaignRegistrationStatus,
  CampaignStatus,
  ParticipantStatus,
  SkillLevel,
} from "@/lib/backend";
import { formatPrice } from "@/lib/commerce";

/** Challenges & Promotions: labels, dates, prices and the rules shared by the pages, the cards and the demo backend. */

export const CAMPAIGN_CATEGORIES: Record<CampaignCategory, string> = {
  data_analytics: "Data Analytics",
  business_analysis: "Business Analysis",
  data_science: "Data Science",
  ai: "AI",
  cloud: "Cloud",
  other: "Other",
};
export const CAMPAIGN_STATUSES: Record<CampaignStatus, string> = { draft: "Draft", published: "Published", unpublished: "Unpublished", archived: "Archived" };
export const DELIVERY_FORMATS: Record<Campaign["deliveryFormat"], string> = { online: "Online, live", physical: "In person", hybrid: "Online and in person" };
export const REG_STATUSES: Record<CampaignRegistrationStatus, { label: string; cls: string; note: string }> = {
  pending_payment: { label: "Pending payment", cls: "bg-brass-pale text-brass-deeper", note: "Registered. We're waiting for your payment." },
  payment_submitted: { label: "Payment submitted", cls: "bg-sand text-ink", note: "Thanks. We're checking your payment and will confirm your place shortly." },
  payment_verified: { label: "Payment verified", cls: "bg-success-bg text-success", note: "Your payment is verified. Your place is being confirmed." },
  confirmed: { label: "Registration confirmed", cls: "bg-success-bg text-success", note: "Your place is confirmed. See you there!" },
  cancelled: { label: "Cancelled", cls: "bg-danger/10 text-danger", note: "This registration was cancelled. Message us on WhatsApp if that's a mistake." },
};
export const PARTICIPANT_STATUSES: Record<ParticipantStatus, string> = {
  student: "Student",
  graduate: "Graduate",
  nysc: "NYSC",
  professional: "Working professional",
  other: "Other",
};
export const SKILL_LEVELS: Record<SkillLevel, string> = { none: "Never used it", beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

export const lagosToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/** The price someone registering now pays: the early-bird price until its deadline, else the regular price. */
export function currentPrice(c: Pick<Campaign, "price" | "earlyPrice" | "earlyDeadline">, at = Date.now()) {
  if (c.earlyPrice !== null && (!c.earlyDeadline || new Date(c.earlyDeadline).getTime() >= at)) return c.earlyPrice;
  return c.price ?? 0;
}
export const earlyBirdRunning = (c: Pick<Campaign, "price" | "earlyPrice" | "earlyDeadline">, at = Date.now()) =>
  c.earlyPrice !== null && c.price !== null && c.earlyPrice < c.price && (!c.earlyDeadline || new Date(c.earlyDeadline).getTime() >= at);

/** The same rule as the database: whether registration is open right now. */
export function registrationState(c: Pick<Campaign, "status" | "registrationOpens" | "registrationCloses" | "endsOn" | "capacity" | "seatsTaken">, at = Date.now()): CampaignRegistrationState {
  if (c.status !== "published") return "closed";
  if (c.registrationOpens && new Date(c.registrationOpens).getTime() > at) return "not_open";
  if (c.registrationCloses && new Date(c.registrationCloses).getTime() < at) return "closed";
  if (c.endsOn && c.endsOn < lagosToday()) return "closed";
  if (c.capacity !== null && c.seatsTaken >= c.capacity) return "full";
  return "open";
}

/** Whether a campaign is still worth promoting: published and not over. */
export const isLive = (c: Campaign) => c.status === "published" && (!c.endsOn || c.endsOn >= lagosToday());

export const REG_STATE_LABEL: Record<CampaignRegistrationState, string> = {
  open: "Registration open",
  not_open: "Registration opens soon",
  closed: "Registration closed",
  full: "Fully booked",
};

const dayFmt = (d: string, withYear = true) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
export const instantFmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });

/** "12 Jan – 25 Jan 2027", "Starts 12 Jan 2027", or null. */
export function dateRange(c: Pick<Campaign, "startsOn" | "endsOn">) {
  if (c.startsOn && c.endsOn) {
    const sameYear = c.startsOn.slice(0, 4) === c.endsOn.slice(0, 4);
    return `${dayFmt(c.startsOn, !sameYear)} – ${dayFmt(c.endsOn)}`;
  }
  if (c.startsOn) return `Starts ${dayFmt(c.startsOn)}`;
  return null;
}
export const formatDay = (d: string) => dayFmt(d);

/** Whole days from start to end, inclusive. */
export function durationDays(c: Pick<Campaign, "startsOn" | "endsOn">) {
  if (!c.startsOn || !c.endsOn) return null;
  return Math.round((Date.parse(c.endsOn) - Date.parse(c.startsOn)) / 864e5) + 1;
}

export const isFree = (c: Pick<Campaign, "price" | "earlyPrice">) => !c.price && !c.earlyPrice;
export const priceLabel = (c: Pick<Campaign, "price" | "earlyPrice" | "earlyDeadline" | "currency">) =>
  isFree(c) ? "Free" : formatPrice(currentPrice(c), c.currency);

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

export const emptyCampaign = (): CampaignInput => ({
  slug: "",
  title: "",
  headline: null,
  shortDescription: null,
  description: null,
  category: "data_analytics",
  coverImage: null,
  videoUrl: null,
  tools: [],
  startsOn: null,
  endsOn: null,
  registrationOpens: null,
  registrationCloses: null,
  sessionTime: null,
  deliveryFormat: "online",
  location: null,
  capacity: null,
  audience: [],
  outcomes: [],
  benefits: [],
  activities: [],
  faqs: [],
  currency: "NGN",
  price: null,
  earlyPrice: null,
  earlyDeadline: null,
  pricingNote: null,
  paymentInstructions: null,
  whatsappUrl: null,
  showOnDashboard: true,
  showBanner: false,
  showOnHomepage: false,
  isFeatured: false,
  visibility: "public",
  status: "draft",
});

/** Problems with a campaign before it's saved, by field. Publishing asks for more than a draft. */
export function validateCampaign(c: CampaignInput): Record<string, string> {
  const e: Record<string, string> = {};
  if (c.title.trim().length < 3) e.title = "Give the campaign a title of at least 3 characters.";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug)) e.slug = "Use lowercase letters, numbers and single hyphens, e.g. january-2027-data-challenge.";
  if (c.startsOn && c.endsOn && c.endsOn < c.startsOn) e.endsOn = "The programme must end on or after its start date.";
  if (c.registrationOpens && c.registrationCloses && c.registrationCloses <= c.registrationOpens) e.registrationCloses = "Registration must close after it opens.";
  if (c.price !== null && c.price < 0) e.price = "The price can't be negative.";
  if (c.earlyPrice !== null && c.price !== null && c.earlyPrice >= c.price) e.earlyPrice = "The early-bird price must be below the regular price.";
  if (c.earlyPrice !== null && c.price === null) e.price = "Set the regular price too.";
  if (c.capacity !== null && !(c.capacity > 0)) e.capacity = "Capacity must be at least 1, or empty for no limit.";
  if (c.videoUrl && !/^https?:\/\/\S+$/.test(c.videoUrl)) e.videoUrl = "Paste a full link starting with https://.";
  if (c.whatsappUrl && !/^https:\/\/\S+$/.test(c.whatsappUrl)) e.whatsappUrl = "Paste a full link starting with https://.";
  if (c.status === "published") {
    if (!c.shortDescription?.trim()) e.shortDescription = "Add a short description before publishing: it shows on the cards.";
    if (!c.startsOn) e.startsOn = "Set the start date before publishing.";
  }
  return e;
}

/** A copy to start a new campaign from: same content, new title and address, unpublished, no dates. */
export function duplicateOf(c: Campaign, taken: string[]): CampaignInput {
  const { id: _i, createdAt: _c, updatedAt: _u, seatsTaken: _s, currentPrice: _p, registrationState: _r, ...rest } = c;
  void _i; void _c; void _u; void _s; void _p; void _r;
  let slug = `${c.slug}-copy`.slice(0, 100);
  for (let n = 2; taken.includes(slug); n++) slug = `${c.slug}-copy-${n}`.slice(0, 100);
  return {
    ...rest,
    title: `${c.title} (copy)`.slice(0, 150),
    slug,
    status: "draft",
    isFeatured: false,
    startsOn: null,
    endsOn: null,
    registrationOpens: null,
    registrationCloses: null,
    earlyDeadline: null,
  };
}

/* ---------- the dashboard promo: dismissed cards stay dismissed until the campaign changes ---------- */

const DISMISS_KEY = "cta:dismissed-campaigns";
const dismissed = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(DISMISS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
};
export const isDismissed = (c: Campaign) => dismissed()[c.id] === c.updatedAt;
export function dismissCampaign(c: Campaign) {
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify({ ...dismissed(), [c.id]: c.updatedAt }));
  } catch {
    /* private mode */
  }
}
/** Counts an impression once per campaign per browser session, so a dashboard reload isn't a new view. */
export function onceThisSession(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    /* counts anyway */
  }
  return true;
}

/* ---------- export ---------- */

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // A leading = + - @ would run as a formula in Excel.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function registrationsCsv(rows: CampaignRegistration[], campaigns: Campaign[]) {
  const title = (id: string) => campaigns.find((c) => c.id === id)?.title ?? id;
  const head = [
    "Reference", "Campaign", "Registered", "Full name", "Email", "WhatsApp", "Current status", "Excel", "Power BI", "SQL", "Laptop",
    "Goal", "Heard from", "Amount due", "Currency", "Status", "Transfer reference", "Payer note", "Payment submitted", "Amount paid", "Verified", "Admin note",
  ];
  const lines = rows.map((r) => [
    r.reference, title(r.campaignId), r.createdAt.slice(0, 16).replace("T", " "), r.fullName, r.email, r.whatsapp, PARTICIPANT_STATUSES[r.currentStatus],
    SKILL_LEVELS[r.excelLevel], SKILL_LEVELS[r.powerbiLevel], SKILL_LEVELS[r.sqlLevel], r.hasLaptop ? "Yes" : "No", r.goal, r.heardFrom,
    r.amountDue, r.currency, REG_STATUSES[r.status].label, r.payerReference, r.payerNote, r.submittedAt?.slice(0, 16).replace("T", " "),
    r.amountPaid, r.verifiedAt?.slice(0, 16).replace("T", " "), r.adminNote,
  ]);
  // The byte-order mark makes Excel read the file as UTF-8 (names with accents, the ₦ sign).
  return "﻿" + [head, ...lines].map((l) => l.map(csvCell).join(",")).join("\r\n");
}

export function downloadText(text: string, filename: string, type = "text/csv;charset=utf-8") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
