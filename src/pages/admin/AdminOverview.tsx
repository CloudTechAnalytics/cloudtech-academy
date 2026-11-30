import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Award, CreditCard, FileText, UserPlus } from "lucide-react";
import { getBackend } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { Alert } from "@/components/Form";
import { daysSince, formatDate } from "@/lib/format";
import { DIVISIONS, divisionOf } from "@/content/catalog";
import { formatPrice, isPaid } from "@/lib/commerce";
import { AdminHeading } from "./AdminLayout";
import { useAdminData } from "./useAdmin";
import { BarChart, Funnel, Legend, TrendChart } from "./charts";

const money = (by: Record<string, number>) => {
  const parts = Object.entries(by)
    .filter(([, v]) => v > 0)
    .map(([cur, v]) => formatPrice(v, cur));
  return parts.length ? parts.join(" + ") : "—";
};
const add = (into: Record<string, number>, from: Record<string, number>) => {
  for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v;
};
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

/* ---------------------------------------------------------------- time ranges */

const RANGES = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "12m", label: "12 months" },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

type Bucket = { start: number; end: number; label: string };

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** The buckets for a range ending today: days, weeks or months. Also gives the window of the period before, for comparison. */
function bucketsFor(range: RangeId, now = new Date()) {
  const today = startOfDay(now).getTime();
  const out: Bucket[] = [];
  if (range === "12m") {
    for (let i = 11; i >= 0; i--) {
      const s = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      out.push({ start: s.getTime(), end: e.getTime(), label: s.toLocaleDateString("en-GB", { month: "short", year: i > 0 && s.getMonth() === 0 ? "2-digit" : undefined }) });
    }
  } else if (range === "90d") {
    for (let i = 12; i >= 0; i--) {
      const e = today + DAY - i * 7 * DAY;
      out.push({ start: e - 7 * DAY, end: e, label: short(new Date(e - 7 * DAY)) });
    }
  } else {
    const n = range === "7d" ? 7 : 30;
    for (let i = n - 1; i >= 0; i--) {
      const s = today - i * DAY;
      out.push({ start: s, end: s + DAY, label: range === "7d" ? new Date(s).toLocaleDateString("en-GB", { weekday: "short" }) : short(new Date(s)) });
    }
  }
  const from = out[0]!.start;
  const to = out[out.length - 1]!.end;
  return { buckets: out, from, to, prevFrom: from - (to - from), prevTo: from };
}

const count = (dates: (string | null | undefined)[], from: number, to: number) =>
  dates.reduce((n, d) => {
    const t = d ? Date.parse(d) : NaN;
    return t >= from && t < to ? n + 1 : n;
  }, 0);

const series = (dates: (string | null | undefined)[], buckets: Bucket[]) => buckets.map((b) => count(dates, b.start, b.end));

/* ---------------------------------------------------------------- small pieces */

function Delta({ now, before }: { now: number; before: number }) {
  if (!now && !before) return <span className="text-muted">No change</span>;
  if (!before) return <span className="inline-flex items-center gap-0.5 font-semibold text-success"><ArrowUpRight aria-hidden className="h-3.5 w-3.5" /> New this period</span>;
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return <span className="text-muted">Same as before</span>;
  const up = change > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold ${up ? "text-success" : "text-danger"}`}>
      <Icon aria-hidden className="h-3.5 w-3.5" />
      {up ? "Up" : "Down"} {Math.abs(change)}%
    </span>
  );
}

function Kpi({ label, value, now, before, to, hint }: { label: string; value: string; now: number; before?: number; to: string; hint?: string }) {
  return (
    <Link to={to} className="group min-w-0 rounded-2xl border border-line bg-paper p-4 transition-colors hover:border-line-strong sm:p-5">
      <p className="text-[0.8125rem] text-muted">{label}</p>
      <p className="mt-2 break-words font-serif text-[1.45rem] leading-none tabular-nums sm:text-[2rem]">{value}</p>
      <p className="mt-2.5 text-[0.75rem]">
        {before === undefined ? <span className="text-muted">{hint}</span> : (
          <>
            <Delta now={now} before={before} /> <span className="text-muted">vs the period before</span>
          </>
        )}
      </p>
    </Link>
  );
}

function Panel({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-paper p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-[1.2rem]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const ACTIVITY_ICONS = { signup: UserPlus, payment: CreditCard, application: FileText, certificate: Award } as const;

/* ---------------------------------------------------------------- page */

export default function AdminOverview() {
  const [range, setRange] = useState<RangeId>("30d");
  const { data, error } = useAdminData(async () => {
    const b = await getBackend();
    const [courses, students, submissions, certificates, stats, programmeStats, payments, courseEnrolments, programmeEnrolments, applications] = await Promise.all([
      b.listCourses({ includeUnpublished: true }),
      b.admin.listStudents(),
      b.admin.listSubmissions(),
      b.admin.listCertificates(),
      b.admin.listCourseStats(),
      b.admin.listProgrammeStats(),
      b.admin.listPayments(),
      b.admin.listCourseEnrollments(),
      b.admin.listProgrammeEnrollments(),
      // Older databases may not have applications yet; the rest of the page still works.
      b.admin.listApplications().catch(() => []),
    ]);
    return { courses, students, submissions, certificates, stats, programmeStats, payments, courseEnrolments, programmeEnrolments, applications };
  });

  const view = useMemo(() => {
    if (!data) return null;
    const { buckets, from, to, prevFrom, prevTo } = bucketsFor(range);
    const confirmed = data.payments.filter((p) => p.status === "confirmed");
    const paidAt = (p: (typeof confirmed)[number]) => p.confirmedAt ?? p.createdAt;
    // Revenue is charted in the currency with the most money received; anything else is listed beside it.
    const byCurrency: Record<string, number> = {};
    for (const p of confirmed) byCurrency[p.currency] = (byCurrency[p.currency] ?? 0) + p.amount;
    const currency = Object.entries(byCurrency).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "NGN";
    const sumIn = (s: number, e: number) =>
      confirmed.reduce((n, p) => {
        const t = Date.parse(paidAt(p));
        return p.currency === currency && t >= s && t < e ? n + p.amount : n;
      }, 0);

    const joined = data.students.map((s) => s.joinedAt);
    // Courses opened by a programme are counted once, as the programme enrolment.
    const enrolled = [...data.courseEnrolments.filter((e) => e.source !== "programme").map((e) => e.enrolledAt), ...data.programmeEnrolments.map((e) => e.enrolledAt)];
    const applied = data.applications.map((a) => a.createdAt);
    const issued = data.certificates.filter((c) => c.status === "valid").map((c) => c.issuedAt);

    const slugOf = new Map(data.courses.map((c) => [c.id, c.slug]));
    const top = new Map<string, { title: string; n: number; to: string }>();
    for (const e of data.courseEnrolments) {
      const t = Date.parse(e.enrolledAt);
      if (e.source === "programme" || t < from || t >= to) continue;
      const row = top.get(e.courseId) ?? { title: e.courseTitle, n: 0, to: `/admin/courses/${slugOf.get(e.courseId) ?? ""}` };
      row.n++;
      top.set(e.courseId, row);
    }
    for (const e of data.programmeEnrolments) {
      const t = Date.parse(e.enrolledAt);
      if (t < from || t >= to) continue;
      const row = top.get(e.trackId) ?? { title: e.trackTitle, n: 0, to: "/admin/programmes" };
      row.n++;
      top.set(e.trackId, row);
    }

    const activity = [
      ...data.students.map((s) => ({ kind: "signup" as const, at: s.joinedAt, text: `${s.fullName || s.email} joined`, to: "/admin/students" })),
      ...confirmed.map((p) => ({ kind: "payment" as const, at: paidAt(p), text: `${p.fullName || p.email} paid ${formatPrice(p.amount, p.currency)} for ${p.targetTitle}`, to: "/admin/payments" })),
      ...data.applications.map((a) => ({ kind: "application" as const, at: a.createdAt, text: `${a.fullName} applied${a.batchLabel ? ` for ${a.batchLabel}` : ""}`, to: "/admin/applications" })),
      ...data.certificates.filter((c) => c.status === "valid").map((c) => ({ kind: "certificate" as const, at: c.issuedAt, text: `Certificate for ${c.recipientName}`, to: "/admin/certificates" })),
    ]
      .filter((a) => a.at)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 8);

    // The funnel is all-time: people, not enrolments.
    const startedFree = new Set(data.courseEnrolments.filter((e) => e.source === "free").map((e) => e.userId));
    const appliedEmails = new Set(data.applications.map((a) => a.email.toLowerCase()));
    const inProgramme = new Set(data.programmeEnrolments.map((e) => e.userId));

    return {
      buckets,
      currency,
      byCurrency,
      kpis: {
        students: [count(joined, from, to), count(joined, prevFrom, prevTo)],
        enrolments: [count(enrolled, from, to), count(enrolled, prevFrom, prevTo)],
        revenue: [sumIn(from, to), sumIn(prevFrom, prevTo)],
        applications: [count(applied, from, to), count(applied, prevFrom, prevTo)],
        certificates: [count(issued, from, to), count(issued, prevFrom, prevTo)],
      },
      growth: [
        { name: "New students", color: "var(--color-viz-1)", values: series(joined, buckets) },
        { name: "Enrolments", color: "var(--color-viz-2)", values: series(enrolled, buckets) },
      ],
      revenue: { name: `Revenue (${currency})`, color: "var(--color-viz-1)", values: buckets.map((b) => sumIn(b.start, b.end)) },
      top: [...top.values()].sort((a, b) => b.n - a.n).slice(0, 6),
      activity,
      funnel: [
        { label: "Signed up", value: data.students.length },
        { label: "Started a free course", value: startedFree.size },
        { label: "Applied for a programme", value: appliedEmails.size, note: "Some apply before making an account" },
        { label: "Enrolled in a programme", value: inProgramme.size },
      ],
    };
  }, [data, range]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data || !view) return <PageLoading />;

  const { courses } = data;
  const rangeLabel = RANGES.find((r) => r.id === range)!.label;
  const now = new Date();
  const awaiting = data.payments.filter((p) => p.status === "submitted").length;
  const overdue = data.payments.filter((p) => p.status !== "confirmed" && p.dueAt && new Date(p.dueAt) < now).length;
  const attention = [
    { label: "Payments to confirm", value: awaiting, to: "/admin/payments" },
    { label: "Payments overdue", value: overdue, to: "/admin/payments" },
    { label: "Projects to review", value: data.submissions.filter((s) => s.status === "submitted").length, to: "/admin/submissions" },
    { label: "New applications", value: data.applications.filter((a) => a.status === "new").length, to: "/admin/applications" },
  ];
  const active7 = data.students.filter((s) => daysSince(s.lastActiveAt) <= 7).length;
  const active30 = data.students.filter((s) => daysSince(s.lastActiveAt) <= 30).length;
  const otherCurrencies = Object.keys(view.byCurrency).filter((c) => c !== view.currency);

  // Courses and areas, all time.
  const enrolmentsByCourse = new Map(data.stats.map((s) => [s.courseId, s]));
  const areas = DIVISIONS.map((d) => {
    const mine = courses.filter((c) => divisionOf(c.categoryId).id === d.id);
    const revenue: Record<string, number> = {};
    let enrolled = 0;
    for (const c of mine) {
      const s = enrolmentsByCourse.get(c.id);
      if (s) {
        enrolled += s.enrollments;
        add(revenue, s.revenue);
      }
    }
    return { id: d.id, name: d.name, courses: mine.length, free: mine.filter((c) => !isPaid(c)).length, paid: mine.filter((c) => isPaid(c)).length, enrolled, revenue };
  });
  const programmeRevenue: Record<string, number> = {};
  for (const p of data.programmeStats) add(programmeRevenue, p.revenue);

  const free = data.stats.filter((c) => c.accessType === "free");
  const allRevenue: Record<string, number> = {};
  for (const c of data.stats) add(allRevenue, c.revenue);
  add(allRevenue, programmeRevenue);
  const freeLearners = free.reduce((n, c) => n + c.enrollments, 0);
  const paidEnrolments = data.programmeStats.reduce((n, p) => n + p.enrollments, 0);
  const totalEnrolments = freeLearners + paidEnrolments;
  const finished = free.reduce((n, c) => n + c.completions, 0) + data.programmeStats.reduce((n, p) => n + p.completions, 0);
  const converted = data.programmeStats.reduce((n, p) => n + p.converted, 0);
  const areaOf = new Map(courses.map((c) => [c.id, divisionOf(c.categoryId).name]));

  return (
    <>
      <AdminHeading title="Overview" />

      {attention.some((a) => a.value > 0) && (
        <section aria-labelledby="needs-title" className="mb-8">
          <h2 id="needs-title" className="sr-only">
            Needs your attention
          </h2>
          <div className="flex flex-wrap gap-2">
            {attention
              .filter((a) => a.value > 0)
              .map((a) => (
                <Link key={a.label} to={a.to} className="inline-flex items-center gap-2 rounded-full border border-brass/50 bg-brass-pale/50 px-4 py-2 text-[0.875rem] font-semibold hover:border-brass">
                  <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brass-dark px-1.5 text-[0.75rem] text-paper tabular-nums">{a.value}</span>
                  {a.label}
                  <ArrowRight aria-hidden className="h-4 w-4 text-brass-dark" />
                </Link>
              ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.9375rem] text-muted">
          The last <strong className="text-ink">{rangeLabel}</strong>, compared with the {rangeLabel} before.
        </p>
        <div role="group" aria-label="Time range" className="inline-flex rounded-full border border-line bg-paper p-1">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={range === r.id}
              onClick={() => setRange(r.id)}
              className={`rounded-full px-3.5 py-1.5 text-[0.8125rem] font-semibold transition-colors ${range === r.id ? "bg-ink text-ivory" : "text-muted hover:text-ink"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
        <Kpi label="New students" value={view.kpis.students[0]!.toLocaleString()} now={view.kpis.students[0]!} before={view.kpis.students[1]!} to="/admin/students" />
        <Kpi label="Enrolments" value={view.kpis.enrolments[0]!.toLocaleString()} now={view.kpis.enrolments[0]!} before={view.kpis.enrolments[1]!} to="/admin/students" />
        <Kpi label={`Revenue received`} value={formatPrice(view.kpis.revenue[0]!, view.currency)} now={view.kpis.revenue[0]!} before={view.kpis.revenue[1]!} to="/admin/payments" />
        <Kpi label="Applications" value={view.kpis.applications[0]!.toLocaleString()} now={view.kpis.applications[0]!} before={view.kpis.applications[1]!} to="/admin/applications" />
        <Kpi label="Certificates issued" value={view.kpis.certificates[0]!.toLocaleString()} now={view.kpis.certificates[0]!} before={view.kpis.certificates[1]!} to="/admin/certificates" />
        <Kpi label="Active learners" value={active7.toLocaleString()} now={0} to="/admin/students" hint={`in the last 7 days · ${active30} in 30 days`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Panel title="Students and enrolments" action={<Legend series={view.growth} />} className="xl:col-span-3">
          <TrendChart labels={view.buckets.map((b) => b.label)} series={view.growth} label={`New students and enrolments over the last ${rangeLabel}`} />
        </Panel>
        <Panel title="Revenue received" className="xl:col-span-2">
          <BarChart
            labels={view.buckets.map((b) => b.label)}
            series={view.revenue}
            format={(n) => formatPrice(n, view.currency)}
            tick={(n) => new Intl.NumberFormat("en-NG", { style: "currency", currency: view.currency, notation: "compact", maximumFractionDigits: 1 }).format(n)}
            label={`Confirmed payments in ${view.currency} over the last ${rangeLabel}`}
          />
          {otherCurrencies.length > 0 && <p className="mt-2 text-[0.75rem] text-muted">Shown in {view.currency}. Also received, all time: {money(Object.fromEntries(otherCurrencies.map((c) => [c, view.byCurrency[c]!])))}.</p>}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="From sign-up to programme" className="lg:col-span-1">
          <Funnel steps={view.funnel} />
          <p className="mt-4 text-[0.75rem] text-muted">All time, counting people. {converted} programme learners took a free course first.</p>
        </Panel>
        <Panel title={`Most enrolled, last ${rangeLabel}`}>
          {view.top.length ? (
            <ol className="space-y-3">
              {view.top.map((t, i) => (
                <li key={t.title} className="flex items-baseline gap-3 text-[0.9375rem]">
                  <span className="w-5 shrink-0 font-serif text-muted tabular-nums">{i + 1}</span>
                  <Link to={t.to} className="min-w-0 flex-1 truncate hover:text-brass-dark">
                    {t.title}
                  </Link>
                  <span className="shrink-0 font-semibold tabular-nums">{t.n}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[0.9375rem] text-muted">No enrolments in this period.</p>
          )}
        </Panel>
        <Panel title="Recent activity">
          {view.activity.length ? (
            <ul className="space-y-3">
              {view.activity.map((a, i) => {
                const Icon = ACTIVITY_ICONS[a.kind];
                return (
                  <li key={i}>
                    <Link to={a.to} className="flex gap-3 text-[0.875rem] hover:text-brass-dark">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sand text-brass-dark">
                        <Icon aria-hidden className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2">{a.text}</span>
                        <span className="text-[0.75rem] text-muted">{formatDate(a.at)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[0.9375rem] text-muted">Nothing yet.</p>
          )}
        </Panel>
      </div>

      <section aria-labelledby="alltime-title" className="mt-12">
        <h2 id="alltime-title" className="font-serif text-[1.4rem]">
          All time
        </h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["Students", data.students.length.toLocaleString()],
            ["Enrolments", `${totalEnrolments.toLocaleString()}`, `${freeLearners} free · ${paidEnrolments} in programmes`],
            ["Revenue", money(allRevenue)],
            ["Completion rate", pct(finished, totalEnrolments)],
            ["Courses", String(courses.length), `${courses.filter((c) => !isPaid(c)).length} free · ${courses.filter((c) => c.status === "coming_soon").length} opening soon`],
          ].map(([label, value, note]) => (
            <div key={label} className="rounded-2xl border border-line bg-paper p-5">
              <dt className="text-[0.8125rem] text-muted">{label}</dt>
              <dd className="mt-2 font-serif text-[1.6rem] leading-tight">{value}</dd>
              {note && <dd className="mt-1 text-[0.75rem] text-muted">{note}</dd>}
            </div>
          ))}
        </dl>

        <h3 className="mt-8 font-serif text-[1.15rem]">Professional programmes</h3>
        <div className="table-scroll mt-3 rounded-2xl border border-line bg-paper">
          <table>
            <thead>
              <tr>
                <th>Programme</th>
                <th>Price</th>
                <th>Enrolled</th>
                <th>Completed</th>
                <th>Completion</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {data.programmeStats.map((p) => (
                <tr key={p.trackId}>
                  <td>{p.title}</td>
                  <td>{p.price ? formatPrice(p.price, p.currency) : "Not set"}</td>
                  <td>
                    {p.enrollments}
                    <span className="block text-[0.75rem] text-muted">
                      {p.paidEnrollments} paid · {p.grantedEnrollments} granted
                    </span>
                  </td>
                  <td>{p.completions}</td>
                  <td>{pct(p.completions, p.enrollments)}</td>
                  <td>{money(p.revenue)}</td>
                </tr>
              ))}
              {data.programmeStats.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    No paid programme yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <h3 className="mt-8 font-serif text-[1.15rem]">By area</h3>
        <div className="table-scroll mt-3 rounded-2xl border border-line bg-paper">
          <table>
            <thead>
              <tr>
                <th>Area</th>
                <th>Courses</th>
                <th>Free</th>
                <th>Paid</th>
                <th>Enrolments</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link to={`/admin/courses?area=${a.id}`} className="font-semibold hover:text-brass-dark">
                      {a.name}
                    </Link>
                  </td>
                  <td>{a.courses}</td>
                  <td>{a.free}</td>
                  <td>{a.paid}</td>
                  <td>{a.enrolled}</td>
                  <td>{money(a.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="group mt-8">
          <summary className="cursor-pointer font-serif text-[1.15rem] marker:text-muted">By course ({data.stats.length})</summary>
          <div className="table-scroll mt-3 rounded-2xl border border-line bg-paper">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Area</th>
                  <th>Access</th>
                  <th>Enrolled</th>
                  <th>Completed</th>
                  <th>Completion</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {[...data.stats]
                  .sort((a, b) => b.enrollments - a.enrollments)
                  .map((c) => (
                    <tr key={c.courseId}>
                      <td>
                        {c.title}
                        {!c.published && <span className="block text-[0.75rem] text-muted">Draft</span>}
                      </td>
                      <td>{areaOf.get(c.courseId) ?? ""}</td>
                      <td>{c.accessType === "paid" ? (c.price ? `Paid · ${formatPrice(c.price, c.currency)}` : "Paid") : "Free"}</td>
                      <td>{c.enrollments}</td>
                      <td>{c.completions}</td>
                      <td>{pct(c.completions, c.enrollments)}</td>
                      <td>{money(c.revenue)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </>
  );
}
