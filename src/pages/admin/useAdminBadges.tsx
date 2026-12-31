import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { Bell, X } from "lucide-react";
import { getBackend, type AdminBadgeCounts, type AdminBadgeSection } from "@/lib/backend";

/**
 * The numbers beside the admin menu items. Two kinds:
 * - "new": what arrived since you last opened that page (applications, registrations, students...). Opening the page clears it.
 * - "to do": what's still waiting on you (payments to confirm, projects to review). It stays until you deal with it.
 * Counts refresh every minute and when you come back to the tab; when something new arrives while you're working, a
 * small notice pops up.
 */

type Kind = "new" | "todo";

export const BADGE_SECTIONS: Record<string, { section: AdminBadgeSection; kind: Kind; noun: [string, string]; verb?: string }> = {
  "/admin/students": { section: "students", kind: "new", noun: ["new student", "new students"] },
  "/admin/applications": { section: "applications", kind: "new", noun: ["new application", "new applications"] },
  "/admin/referrals": { section: "referrals", kind: "new", noun: ["new referral or referrer to review", "new referrals and referrers to review"] },
  "/admin/feedback": { section: "feedback", kind: "new", noun: ["new feedback response", "new feedback responses"] },
  "/admin/enrollments": { section: "enrollments", kind: "new", noun: ["new enrolment", "new enrolments"] },
  "/admin/challenges": { section: "challenges", kind: "new", noun: ["new challenge registration or payment", "new challenge registrations and payments"] },
  "/admin/introductions": { section: "introductions", kind: "new", noun: ["new Zoom interest request", "new Zoom interest requests"] },
  "/admin/payments": { section: "payments", kind: "todo", noun: ["payment", "payments"], verb: "to confirm" },
  "/admin/submissions": { section: "submissions", kind: "todo", noun: ["project", "projects"], verb: "to review" },
  "/admin/classroom": { section: "classroom", kind: "todo", noun: ["assignment", "assignments"], verb: "to mark" },
};

const REFRESH_MS = 60_000;

const describe = (to: string, n: number) => {
  const b = BADGE_SECTIONS[to];
  if (!b) return "";
  return `${n} ${b.noun[n === 1 ? 0 : 1]}${b.verb ? ` ${b.verb}` : ""}`;
};

/** The menu item a page belongs to: the longest menu path the address starts with. */
const sectionPath = (pathname: string) =>
  Object.keys(BADGE_SECTIONS)
    .filter((p) => pathname === p || pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];

export type Arrival = { to: string; n: number; id: number };

export function useAdminBadges() {
  const { pathname } = useLocation();
  const [counts, setCounts] = useState<AdminBadgeCounts>({});
  const [arrivals, setArrivals] = useState<Arrival[]>([]);
  const previous = useRef<AdminBadgeCounts | null>(null);
  const here = useRef<string | undefined>(undefined);
  here.current = sectionPath(pathname);

  const refresh = useCallback(async () => {
    let next: AdminBadgeCounts;
    try {
      next = await (await getBackend()).admin.badgeCounts();
    } catch {
      return;
    }
    // On the page itself, "new" things are being looked at: keep that page's number at zero.
    const open = here.current ? BADGE_SECTIONS[here.current] : undefined;
    if (open?.kind === "new") next = { ...next, [open.section]: 0 };
    const before = previous.current;
    if (before) {
      const fresh: Arrival[] = [];
      for (const [to, b] of Object.entries(BADGE_SECTIONS)) {
        const grew = (next[b.section] ?? 0) - (before[b.section] ?? 0);
        if (grew > 0 && to !== here.current) fresh.push({ to, n: grew, id: Date.now() + fresh.length });
      }
      if (fresh.length) setArrivals((a) => [...a, ...fresh].slice(-3));
    }
    previous.current = next;
    setCounts(next);
  }, []);

  // Opening a page marks its "new" items as seen.
  useEffect(() => {
    const to = sectionPath(pathname);
    const b = to ? BADGE_SECTIONS[to] : undefined;
    if (b?.kind === "new") {
      setCounts((c) => ({ ...c, [b.section]: 0 }));
      if (previous.current) previous.current = { ...previous.current, [b.section]: 0 };
      void getBackend()
        .then((x) => x.admin.markSeen(b.section))
        .catch(() => undefined);
    }
    setArrivals((a) => a.filter((x) => x.to !== to));
  }, [pathname]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    const back = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [refresh]);

  const dismiss = useCallback((id: number) => setArrivals((a) => a.filter((x) => x.id !== id)), []);
  return { counts, arrivals, dismiss };
}

/** The number beside a menu item, if there is one. */
export function NavBadge({ to, counts }: { to: string; counts: AdminBadgeCounts }) {
  const b = BADGE_SECTIONS[to];
  const n = b ? (counts[b.section] ?? 0) : 0;
  if (!b || n <= 0) return null;
  const text = describe(to, n);
  return (
    <span
      title={text}
      className={`ml-auto inline-flex min-w-[1.375rem] shrink-0 items-center justify-center rounded-full px-1.5 text-[0.6875rem] font-bold leading-5 ${
        b.kind === "new" ? "bg-brass-dark text-paper" : "border border-ink/25 bg-paper text-ink"
      }`}
    >
      {n > 99 ? "99+" : n}
      <span className="sr-only"> ({text})</span>
    </span>
  );
}

/** Small notices, bottom right, when something new arrives while the admin is working. */
export function ArrivalToasts({ arrivals, dismiss }: { arrivals: Arrival[]; dismiss: (id: number) => void }) {
  useEffect(() => {
    if (!arrivals.length) return;
    const t = window.setTimeout(() => dismiss(arrivals[0].id), 8000);
    return () => window.clearTimeout(t);
  }, [arrivals, dismiss]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
      {arrivals.map((a) => (
        <div key={a.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-brass/40 bg-paper p-3.5 shadow-lg">
          <Bell aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brass-dark" />
          <Link to={a.to} className="min-w-0 flex-1 text-[0.9375rem] hover:text-brass-dark" onClick={() => dismiss(a.id)}>
            <span className="font-semibold">{describe(a.to, a.n)}</span>
            <span className="block text-[0.8125rem] text-muted">Open →</span>
          </Link>
          <button type="button" onClick={() => dismiss(a.id)} className="rounded p-0.5 text-muted hover:text-ink" aria-label="Dismiss">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
