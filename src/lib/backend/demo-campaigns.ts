import { currentPrice, lagosToday, registrationState } from "../campaigns";
import {
  BackendError,
  type Backend,
  type Campaign,
  type CampaignRegistration,
  type CampaignDay,
  type CampaignStats,
  type CampaignTicket,
  type PaymentAccount,
  type User,
} from "./types";

/** Challenges & Promotions for the demo backend: the same rules as 0034_campaigns.sql, kept in the browser. */

type StoredCampaign = Omit<Campaign, "seatsTaken" | "currentPrice" | "registrationState">;
type Daily = { campaignId: string; day: string; views: number; impressions: number; clicks: number; submissions: number };
export type CampaignStore = {
  campaigns?: StoredCampaign[];
  campaignRegs?: CampaignRegistration[];
  campaignDaily?: Daily[];
  campaignDays?: CampaignDay[];
  campaignProgress?: { registrationId: string; dayId: string }[];
};

type Deps<S extends CampaignStore> = {
  load: () => S;
  save: (s: S) => void;
  current: () => User | null;
  requireAdmin: () => User;
  accounts: () => Promise<PaymentAccount[]>;
  uid: () => string;
};

const LEVELS = ["none", "beginner", "intermediate", "advanced"];

export function demoCampaigns<S extends CampaignStore>({ load, save, current, requireAdmin, accounts, uid }: Deps<S>) {
  const now = () => new Date().toISOString();
  const lists = (s: S) => ({
    campaigns: (s.campaigns ??= []),
    regs: (s.campaignRegs ??= []),
    daily: (s.campaignDaily ??= []),
    days: (s.campaignDays ??= []),
    progress: (s.campaignProgress ??= []),
  });
  /** The signed-in learner's registration for a campaign, verified ones first. */
  const mine = (s: S, campaignId: string) => {
    const u = current();
    if (!u) return undefined;
    return lists(s).regs
      .filter((r) => r.campaignId === campaignId && (r.userId === u.id || r.email === u.email.toLowerCase()))
      .sort((a, b) => Number(b.status === "payment_verified" || b.status === "confirmed") - Number(a.status === "payment_verified" || a.status === "confirmed"))[0];
  };
  const isIn = (r?: CampaignRegistration) => !!r && (r.status === "payment_verified" || r.status === "confirmed");
  const seats = (s: S, id: string) => lists(s).regs.filter((r) => r.campaignId === id && (r.status === "payment_verified" || r.status === "confirmed")).length;
  const live = (s: S, c: StoredCampaign): Campaign => {
    const seatsTaken = seats(s, c.id);
    return { ...c, seatsTaken, currentPrice: currentPrice(c), registrationState: registrationState({ ...c, seatsTaken }) };
  };
  const visible = (c: StoredCampaign) => c.status === "published" && (c.visibility === "public" || !!current());
  const bump = (s: S, campaignId: string, field: "views" | "impressions" | "clicks" | "submissions") => {
    const { daily } = lists(s);
    const day = lagosToday();
    let d = daily.find((x) => x.campaignId === campaignId && x.day === day);
    if (!d) daily.push((d = { campaignId, day, views: 0, impressions: 0, clicks: 0, submissions: 0 }));
    d[field]++;
  };
  const ticket = async (r: CampaignRegistration, c: StoredCampaign, withAccounts = true): Promise<CampaignTicket> => ({
    reference: r.reference,
    status: r.status,
    fullName: r.fullName,
    email: r.email,
    amountDue: r.amountDue,
    currency: r.currency,
    amountPaid: r.amountPaid,
    payerReference: r.payerReference,
    submittedAt: r.submittedAt,
    verifiedAt: r.verifiedAt,
    createdAt: r.createdAt,
    campaign: {
      id: c.id, slug: c.slug, title: c.title, startsOn: c.startsOn, endsOn: c.endsOn, sessionTime: c.sessionTime,
      whatsappUrl: c.whatsappUrl, paymentInstructions: c.paymentInstructions, coverImage: c.coverImage,
    },
    accounts: withAccounts ? (await accounts()).filter((a) => a.active && a.currency === c.currency) : [],
  });
  const find = (s: S, reference: string, email: string) =>
    lists(s).regs.find((r) => r.reference === reference.trim().toUpperCase() && r.email === email.trim().toLowerCase());

  const pub: Pick<
    Backend,
    "listCampaigns" | "getCampaign" | "registerForCampaign" | "lookupCampaignRegistration" | "submitCampaignPayment" | "listMyCampaignRegistrations" | "trackCampaign" | "getCampaignOutline" | "getCampaignRoom" | "setCampaignDayDone"
  > = {
    async getCampaignOutline(slug) {
      const s = load();
      const c = lists(s).campaigns.find((x) => x.slug === slug);
      if (!c || (!visible(c) && current()?.role !== "admin")) return [];
      return lists(s).days.filter((d) => d.campaignId === c.id).sort((a, b) => a.dayNumber - b.dayNumber)
        .map(({ dayNumber, date, title, summary }) => ({ dayNumber, date, title, summary }));
    },
    async getCampaignRoom(slug) {
      const u = current();
      if (!u) throw new BackendError("Please sign in first.");
      const s = load();
      const c = lists(s).campaigns.find((x) => x.slug === slug);
      const admin = u.role === "admin";
      if (!c || (c.status !== "published" && !admin)) throw new BackendError("This challenge isn't available.");
      const r = mine(s, c.id);
      const open = admin || isIn(r);
      const { days, progress } = lists(s);
      return {
        access: open ? "open" : r && r.status !== "cancelled" ? "pending" : "none",
        reference: r?.reference ?? null,
        status: r?.status ?? null,
        campaign: { id: c.id, slug: c.slug, title: c.title, headline: c.headline, startsOn: c.startsOn, endsOn: c.endsOn, sessionTime: c.sessionTime, whatsappUrl: c.whatsappUrl, coverImage: c.coverImage },
        days: open
          ? days.filter((d) => d.campaignId === c.id).sort((a, b) => a.dayNumber - b.dayNumber).map((d) => ({
              id: d.id, dayNumber: d.dayNumber, date: d.date, title: d.title, summary: d.summary, unlocked: d.unlocked,
              tasks: d.unlocked ? d.tasks : null, sessionUrl: d.unlocked ? d.sessionUrl : null, recordingUrl: d.unlocked ? d.recordingUrl : null,
              resources: d.unlocked ? d.resources : [], done: !!r && progress.some((p) => p.registrationId === r.id && p.dayId === d.id),
            }))
          : [],
      };
    },
    async setCampaignDayDone(dayId, done) {
      if (!current()) throw new BackendError("Please sign in first.");
      const s = load();
      const { days } = lists(s);
      const d = days.find((x) => x.id === dayId);
      if (!d || !d.unlocked) throw new BackendError("This day isn't open yet.");
      const r = mine(s, d.campaignId);
      if (!r || !isIn(r)) throw new BackendError("Only confirmed participants can track progress.");
      s.campaignProgress = lists(s).progress.filter((p) => !(p.registrationId === r.id && p.dayId === d.id));
      if (done) s.campaignProgress.push({ registrationId: r.id, dayId: d.id });
      save(s);
    },
    async listCampaigns() {
      const s = load();
      return lists(s).campaigns.filter(visible).map((c) => live(s, c))
        .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || (a.startsOn ?? "9").localeCompare(b.startsOn ?? "9"));
    },
    async getCampaign(slug) {
      const s = load();
      const c = lists(s).campaigns.find((x) => x.slug === slug.trim().toLowerCase());
      if (!c || (!visible(c) && current()?.role !== "admin")) return null;
      return live(s, c);
    },
    async registerForCampaign(slug, i) {
      const s = load();
      const c = lists(s).campaigns.find((x) => x.slug === slug && visible(x));
      if (!c) throw new BackendError("This challenge isn't available.");
      const state = registrationState({ ...c, seatsTaken: seats(s, c.id) });
      if (state === "not_open") throw new BackendError("Registration hasn't opened yet.");
      if (state === "closed") throw new BackendError("Registration for this challenge has closed.");
      if (state === "full") throw new BackendError("This challenge is full.");
      const name = i.fullName.trim().replace(/\s+/g, " ");
      const email = i.email.trim().toLowerCase();
      const phone = i.whatsapp.trim();
      if (name.length < 3 || name.length > 120) throw new BackendError("Enter your full name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BackendError("Enter a valid email address.");
      const digits = phone.replace(/[^0-9]/g, "").length;
      if (digits < 7 || digits > 15) throw new BackendError("Enter your WhatsApp number, with the country code if you are outside Nigeria.");
      if (![i.excelLevel, i.powerbiLevel, i.sqlLevel].every((l) => LEVELS.includes(l))) throw new BackendError("Choose your experience level for Excel, Power BI and SQL.");
      if (i.goal.trim().length < 3) throw new BackendError("Tell us what you hope to achieve.");
      const { regs } = lists(s);
      const existing = regs.find((r) => r.campaignId === c.id && r.email === email);
      if (existing && existing.status !== "cancelled") {
        throw new BackendError("This email is already registered for this challenge. Your reference is in the confirmation email we sent, or message us on WhatsApp.");
      }
      const due = currentPrice(c);
      const fields = {
        fullName: name, email, whatsapp: phone, currentStatus: i.currentStatus, excelLevel: i.excelLevel, powerbiLevel: i.powerbiLevel, sqlLevel: i.sqlLevel,
        hasLaptop: i.hasLaptop, goal: i.goal.trim().slice(0, 1000), heardFrom: i.heardFrom.trim().slice(0, 120), amountDue: due, currency: c.currency,
        status: (due > 0 ? "pending_payment" : "confirmed") as CampaignRegistration["status"], payerReference: null, payerNote: null, submittedAt: null,
        amountPaid: null, verifiedAt: null, userId: current()?.id ?? existing?.userId ?? null, createdAt: now(), updatedAt: now(),
      };
      let r: CampaignRegistration;
      if (existing) r = Object.assign(existing, fields);
      else {
        let reference: string;
        do reference = `CH-${now().slice(2, 4)}${now().slice(5, 7)}-${uid().replace(/-/g, "").slice(0, 5).toUpperCase()}`;
        while (regs.some((x) => x.reference === reference));
        r = { id: uid(), reference, campaignId: c.id, adminNote: null, ...fields };
        regs.push(r);
      }
      bump(s, c.id, "submissions");
      save(s);
      return ticket(r, c);
    },
    async lookupCampaignRegistration(reference, email) {
      const s = load();
      const r = find(s, reference, email);
      const c = r && lists(s).campaigns.find((x) => x.id === r.campaignId);
      return r && c ? ticket(r, c) : null;
    },
    async submitCampaignPayment(reference, email, payerReference, note) {
      const s = load();
      const r = find(s, reference, email);
      if (!r) throw new BackendError("We couldn't find that registration. Check the reference and email.");
      if (r.status !== "pending_payment" && r.status !== "payment_submitted") throw new BackendError("This registration doesn't need a payment now.");
      if (payerReference.trim().length < 2) throw new BackendError("Enter the name or reference on your transfer, so we can find it.");
      Object.assign(r, { status: "payment_submitted", payerReference: payerReference.trim().slice(0, 120), payerNote: note.trim().slice(0, 500) || null, submittedAt: now(), updatedAt: now() });
      save(s);
      return ticket(r, lists(s).campaigns.find((x) => x.id === r.campaignId)!);
    },
    async listMyCampaignRegistrations() {
      const u = current();
      if (!u) return [];
      const s = load();
      const { regs, campaigns } = lists(s);
      const mine = regs.filter((r) => r.userId === u.id || r.email === u.email.toLowerCase()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return Promise.all(mine.map((r) => ticket(r, campaigns.find((c) => c.id === r.campaignId)!, false)));
    },
    async trackCampaign(campaignId, kind) {
      const s = load();
      if (!lists(s).campaigns.some((c) => c.id === campaignId && c.status === "published")) return;
      bump(s, campaignId, kind === "view" ? "views" : kind === "impression" ? "impressions" : "clicks");
      save(s);
    },
  };

  const admin: Pick<
    Backend["admin"],
    "listAllCampaigns" | "saveCampaign" | "deleteCampaign" | "campaignStats" | "listCampaignRegistrations" | "updateCampaignRegistration" | "deleteCampaignRegistration" | "listCampaignDays" | "saveCampaignDay" | "deleteCampaignDay" | "campaignProgress"
  > = {
    async listCampaignDays(campaignId) {
      requireAdmin();
      return lists(load()).days.filter((d) => d.campaignId === campaignId).sort((a, b) => a.dayNumber - b.dayNumber);
    },
    async saveCampaignDay(input) {
      requireAdmin();
      const s = load();
      const { days } = lists(s);
      if (input.title.trim().length < 2) throw new BackendError("Give the day a title.");
      if (days.some((d) => d.campaignId === input.campaignId && d.dayNumber === input.dayNumber && d.id !== input.id)) {
        throw new BackendError(`There's already a day ${input.dayNumber}. Choose another number.`);
      }
      let d: CampaignDay;
      if (input.id) {
        const found = days.find((x) => x.id === input.id);
        if (!found) throw new BackendError("Day not found.");
        d = Object.assign(found, input);
      } else {
        d = { ...input, id: uid() };
        days.push(d);
      }
      save(s);
      return d;
    },
    async deleteCampaignDay(id) {
      requireAdmin();
      const s = load();
      s.campaignDays = lists(s).days.filter((d) => d.id !== id);
      s.campaignProgress = lists(s).progress.filter((p) => p.dayId !== id);
      save(s);
    },
    async campaignProgress(campaignId) {
      requireAdmin();
      const s = load();
      const ids = new Set(lists(s).days.filter((d) => d.campaignId === campaignId).map((d) => d.id));
      const out: Record<string, number> = {};
      for (const p of lists(s).progress) if (ids.has(p.dayId)) out[p.registrationId] = (out[p.registrationId] ?? 0) + 1;
      return out;
    },
    async listAllCampaigns() {
      requireAdmin();
      const s = load();
      return lists(s).campaigns.map((c) => live(s, c)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async saveCampaign(input) {
      requireAdmin();
      const s = load();
      const { campaigns } = lists(s);
      if (campaigns.some((c) => c.slug === input.slug && c.id !== input.id)) throw new BackendError("Another campaign already uses that address. Change the URL slug.");
      const { id, ...fields } = input;
      let c: StoredCampaign;
      if (id) {
        const found = campaigns.find((x) => x.id === id);
        if (!found) throw new BackendError("Campaign not found.");
        c = Object.assign(found, fields, { updatedAt: now() });
      } else {
        c = { ...fields, id: uid(), createdAt: now(), updatedAt: now() };
        campaigns.push(c);
      }
      save(s);
      return live(s, c);
    },
    async deleteCampaign(id) {
      requireAdmin();
      const s = load();
      const { campaigns, regs } = lists(s);
      if (regs.some((r) => r.campaignId === id)) throw new BackendError("People have registered for this campaign, so it can't be deleted. Archive it instead.");
      s.campaigns = campaigns.filter((c) => c.id !== id);
      save(s);
    },
    async campaignStats() {
      requireAdmin();
      const s = load();
      const { campaigns, regs, daily } = lists(s);
      return campaigns.map((c): CampaignStats => {
        const mine = regs.filter((r) => r.campaignId === c.id);
        const done = mine.filter((r) => r.status === "payment_verified" || r.status === "confirmed");
        const sum = (f: "views" | "impressions" | "clicks" | "submissions") => daily.filter((d) => d.campaignId === c.id).reduce((n, d) => n + d[f], 0);
        return {
          campaignId: c.id,
          registrations: mine.filter((r) => r.status !== "cancelled").length,
          pending: mine.filter((r) => r.status === "pending_payment").length,
          submitted: mine.filter((r) => r.status === "payment_submitted").length,
          verified: done.length,
          cancelled: mine.filter((r) => r.status === "cancelled").length,
          revenue: done.reduce((n, r) => n + (r.amountPaid ?? r.amountDue), 0),
          views: sum("views"),
          impressions: sum("impressions"),
          clicks: sum("clicks"),
          submissions: sum("submissions"),
          seatsTaken: done.length,
        };
      });
    },
    async listCampaignRegistrations(campaignId) {
      requireAdmin();
      return lists(load()).regs.filter((r) => !campaignId || r.campaignId === campaignId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async updateCampaignRegistration(id, status, amountPaid, note) {
      const me = requireAdmin();
      if (amountPaid !== null && amountPaid < 0) throw new BackendError("The amount paid can't be negative.");
      const s = load();
      const r = lists(s).regs.find((x) => x.id === id);
      if (!r) throw new BackendError("Registration not found.");
      const paid = status === "payment_verified" || status === "confirmed";
      Object.assign(r, {
        status,
        amountPaid: paid ? (amountPaid ?? r.amountPaid ?? r.amountDue) : amountPaid,
        verifiedAt: paid ? (r.verifiedAt ?? now()) : null,
        adminNote: note.trim().slice(0, 1000) || null,
        updatedAt: now(),
      });
      void me;
      save(s);
    },
    async deleteCampaignRegistration(id) {
      requireAdmin();
      const s = load();
      s.campaignRegs = lists(s).regs.filter((r) => r.id !== id);
      s.campaignProgress = lists(s).progress.filter((p) => p.registrationId !== id);
      save(s);
    },
  };
  return { pub, admin };
}
