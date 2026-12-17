import { ConnectSection } from "@/components/CommunityWidgets";
import { Link } from "react-router";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  BookOpen,
  Bot,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FolderKanban,
  GraduationCap,
  Home as HomeIcon,
  LineChart,
  MessagesSquare,
  PencilLine,
  PlayCircle,
  School,
  ShieldCheck,
  Store,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useSeo } from "@/lib/seo";
import { useCourses, useProgrammes } from "@/lib/data";
import { ButtonLink } from "@/components/Button";
import { CourseCard } from "@/components/CourseCard";
import { Reveal } from "@/components/Reveal";
import { HomeCampaigns } from "@/components/CampaignPromo";
import { webSiteJsonLd } from "@/lib/schema";
import { isPaid } from "@/lib/commerce";
import { badgeCount } from "@/lib/certificates";

/** Courses we suggest to someone arriving with no experience. All are free. */
const STARTING_COURSES = ["data-analytics-foundations", "sql-for-data-analysis", "excel-for-data-analysis", "python-for-beginners", "power-bi-fundamentals", "business-analysis-fundamentals"];

/** What a visitor might want, each pointing at where to start. */
const PATHS: { icon: LucideIcon; title: string; body: string; to: string; cta: string; wide?: boolean }[] = [
  { icon: GraduationCap, title: "Become a professional", body: "A guided programme with live classes, tutors, graded assignments and a certificate employers can verify.", to: "/programmes", cta: "See the programmes", wide: true },
  { icon: LineChart, title: "Work with data", body: "Spreadsheets, SQL and dashboards: the skills behind almost every analyst job.", to: "/courses/data-analytics-foundations", cta: "Start with data basics", wide: true },
  { icon: Code2, title: "Learn to code", body: "Python, Git and your first website, from the very first line.", to: "/courses/python-for-beginners", cta: "Start with Python" },
  { icon: Bot, title: "Use AI at work", body: "Prompting, ChatGPT and Claude, used well and with your own judgement.", to: "/courses/ai-productivity-fundamentals", cta: "Start with AI tools" },
  { icon: BriefcaseBusiness, title: "Get ready for work", body: "A CV that gets read, a LinkedIn profile, and your first internship.", to: "/courses/career-essentials", cta: "Start with your CV" },
];

/** A week in a Professional Programme, as a student lives it. */
const WEEK: { when: string; icon: LucideIcon; title: string; body: string }[] = [
  { when: "Monday · 7:00pm", icon: Video, title: "Live class with your tutor", body: "Press Join in your classroom. You're marked present automatically, and the recording follows if you miss it." },
  { when: "Tuesday", icon: BookOpen, title: "Lessons at your own pace", body: "Short lessons with worked examples. Write the formula, query or code yourself and get instant feedback." },
  { when: "Wednesday", icon: MessagesSquare, title: "Class discussion", body: "Ask what confused you, answer a classmate, share a tip. Your cohort learns together, not alone." },
  { when: "Friday", icon: ClipboardCheck, title: "Assignment due", body: "Hand in real work. A tutor grades it and tells you what to improve." },
  { when: "End of programme", icon: Award, title: "Capstone and certificate", body: "Finish a portfolio project and earn a certificate with a link anyone can check." },
];

const FEATURES: { title: string; body: string }[] = [
  { title: "Lessons that explain", body: "Every idea step by step, with a worked example before you try it yourself." },
  { title: "Practice in your browser", body: "Real SQL, Python and spreadsheets with instant checks. Nothing to install." },
  { title: "Badges as you go", body: "Pass the checks along the way and earn badges you can put on LinkedIn." },
  { title: "Projects on real data", body: "Work with realistic business datasets and build a portfolio you can show." },
  { title: "Live classes and tutors", body: "In the professional programmes: weekly classes, graded work and a cohort." },
  { title: "Certificates you can verify", body: "Every certificate has its own link, so an employer can confirm it in seconds." },
];

const JOURNEY: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: BookOpen, title: "Learn", body: "Clear lessons" },
  { icon: PencilLine, title: "Practise", body: "Instant feedback" },
  { icon: Award, title: "Earn badges", body: "Proof of each skill" },
  { icon: FolderKanban, title: "Build", body: "A real project" },
  { icon: BadgeCheck, title: "Get certified", body: "Verifiable online" },
];

const AUDIENCES: { icon: LucideIcon; title: string; body: string; to: string; cta: string }[] = [
  { icon: School, title: "Students", body: "Short courses for school, internships and your first job, each with a badge for your profile.", to: "/students", cta: "Student Starter" },
  { icon: BriefcaseBusiness, title: "Graduates and job seekers", body: "Learn the tools in job adverts and build the portfolio that gets you to the interview.", to: "/programmes", cta: "Professional programmes" },
  { icon: LineChart, title: "Working professionals", body: "Add data, AI and analysis to the job you already do, in evenings and at weekends.", to: "/courses", cta: "Browse courses" },
  { icon: Store, title: "Business owners", body: "Run the numbers, sell online and use AI to do more with a small team.", to: "/courses?area=business", cta: "Business courses" },
];

const FAQ: { q: string; a: string }[] = [
  { q: "Are the courses really free?", a: "Yes. Every free course, its lessons, practice and module badges cost nothing, and you don't need a card to sign up. An official certificate is optional." },
  { q: "Do I need any experience?", a: "No. The starter courses assume you're beginning from zero and explain every step. All you need is a phone or computer and an internet connection." },
  { q: "What's the difference between a free course and a Professional Programme?", a: "Free courses are self-paced. A Professional Programme adds live classes with a tutor, graded assignments, a class of fellow students, a capstone project and a programme certificate." },
  { q: "Can I pay for a programme in parts?", a: "Yes. You can pay in full or in two parts. Apply for the programme and we'll take you through the options." },
  { q: "How do employers check my certificate?", a: "Each certificate and badge has its own public page with a unique ID. Share the link, or they can enter the ID on our verification page." },
];

/** A small picture of the classroom, drawn in HTML so it stays sharp and follows the theme. */
function ClassroomMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[40rem]" role="img" aria-label="The CloudTech classroom: a course in progress, the next live class and badges earned">
      <div aria-hidden className="overflow-hidden rounded-2xl border border-cream/15 bg-paper text-ink shadow-[0_50px_100px_-40px_rgba(0,0,0,0.8)]">
        <div className="flex items-center gap-1.5 border-b border-line bg-sand/70 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="ml-3 rounded-md bg-paper px-3 py-0.5 text-[0.6875rem] text-muted">Your classroom</span>
        </div>
        <div className="grid grid-cols-[8.5rem_1fr] text-[0.6875rem] sm:grid-cols-[10rem_1fr]">
          <div className="space-y-1 border-r border-line bg-paper p-3">
            {[
              [HomeIcon, "Home", true],
              [BookOpen, "Courses", false],
              [CalendarDays, "Schedule", false],
              [ClipboardCheck, "Assignments", false],
              [MessagesSquare, "Discussions", false],
              [Award, "Badges", false],
            ].map(([Icon, label, on]) => {
              const I = Icon as LucideIcon;
              return (
                <div key={label as string} className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${on ? "bg-brass-pale/70 font-semibold" : "text-muted"}`}>
                  <I className="h-3.5 w-3.5 text-brass-dark" /> {label as string}
                </div>
              );
            })}
          </div>
          <div className="space-y-3 bg-ivory p-3 sm:p-4">
            <p className="font-serif text-[1rem] leading-none sm:text-[1.15rem]">Good evening, Amaka</p>
            <div className="rounded-lg bg-night p-3 text-cream">
              <p className="text-[0.5625rem] font-semibold uppercase tracking-[0.16em] text-brass-light">Continue learning</p>
              <p className="mt-1 font-serif text-[0.9375rem]">SQL for Data Analysis</p>
              <div className="mt-2 h-1 rounded-full bg-cream/15">
                <div className="h-1 w-[64%] rounded-full bg-brass-light" />
              </div>
              <p className="mt-1 text-cream/60">64% · Next: Joining tables</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["7", "Badges"],
                ["92%", "Attendance"],
                ["A", "Last grade"],
              ].map(([n, l]) => (
                <div key={l} className="rounded-lg border border-line bg-paper p-2">
                  <p className="font-serif text-[1rem] leading-none">{n}</p>
                  <p className="mt-1 text-muted">{l}</p>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-line bg-paper p-2.5">
              <p className="font-semibold">This week</p>
              {[
                ["Mon 7pm", "Live class: Pivot tables"],
                ["Fri", "Assignment: Sales dashboard"],
              ].map(([w, t]) => (
                <p key={w} className="mt-1.5 flex gap-2 text-muted">
                  <span className="w-14 shrink-0 whitespace-nowrap font-semibold text-brass-dark">{w}</span> {t}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div aria-hidden className="absolute -top-7 right-4 hidden items-center gap-2.5 rounded-xl border border-cream/15 bg-night-2 px-3.5 py-2.5 text-cream shadow-xl sm:-right-6 sm:flex">
        <Bell className="h-4 w-4 text-brass-light" />
        <span className="text-[0.75rem] leading-tight">
          <span className="block font-semibold">Live class in 10 minutes</span>
          <span className="text-cream/60">Pivot tables · Join from your classroom</span>
        </span>
      </div>
      <div aria-hidden className="absolute -bottom-6 left-4 hidden items-center gap-2.5 rounded-xl border border-cream/15 bg-night-2 px-3.5 py-2.5 text-cream shadow-xl sm:-left-8 sm:flex">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brass/20 text-brass-light">
          <Award className="h-4 w-4" />
        </span>
        <span className="text-[0.75rem] leading-tight">
          <span className="block font-semibold">Badge earned</span>
          <span className="text-cream/60">SQL: Joining tables</span>
        </span>
      </div>
    </div>
  );
}

function Kicker({ children, light }: { children: string; light?: boolean }) {
  return <p className={`text-[0.75rem] font-semibold uppercase tracking-[0.2em] ${light ? "text-brass-light" : "text-brass-dark"}`}>{children}</p>;
}

export default function Home() {
  useSeo({
    title: "CloudTech Academy | Learn Data, Business, Trade & Technology Skills",
    description: "Free and professional courses in data, analytics, AI, business, trade and logistics from CloudTech Analytics. Learn step by step, practise in your browser, earn badges and build projects.",
    jsonLd: webSiteJsonLd(),
  });
  const all = useCourses();
  const programmes = useProgrammes().filter((t) => isPaid(t));
  const courses = all.filter((c) => !isPaid(c));
  const lessons = courses.reduce((n, c) => n + c.modules.reduce((m, mod) => m + mod.lessons.length, 0), 0);
  const badges = courses.reduce((n, c) => n + badgeCount(c), 0);
  const starters = STARTING_COURSES.map((id) => courses.find((c) => c.id === id)).filter((c) => c !== undefined);

  return (
    <>
      {/* ------------------------------------------------------------ hero */}
      <section className="relative overflow-hidden bg-night text-cream">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(50rem 30rem at 80% 10%, rgba(201,164,92,0.14), transparent 60%), linear-gradient(115deg, transparent 58%, rgba(255,255,255,0.025) 58%)" }} />
        <div className="container-page relative grid items-center gap-16 py-16 sm:py-20 lg:grid-cols-[1fr_1.05fr] lg:py-28">
          <Reveal>
            <Kicker light>CloudTech Academy</Kicker>
            <h1 className="mt-5 font-serif text-[3rem] leading-[1.02] tracking-[-0.025em] sm:text-[4.2rem] lg:text-[4.6rem]">
              Learn the skills that <span className="text-brass-light">get you hired.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-cream/75 sm:text-[1.125rem]">
              Data, AI, business and technology, taught step by step. Start with a free course tonight, practise in your browser, and earn badges and certificates employers can check.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/sign-up" arrow>
                Start learning free
              </ButtonLink>
              <Link to="/programmes" className="inline-flex items-center justify-center rounded-lg border border-cream/25 px-5 py-3 text-[0.9375rem] font-semibold text-cream hover:bg-cream/10">
                Explore professional programmes
              </Link>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 divide-x divide-cream/15 border-t border-cream/15 pt-6">
              {[
                [String(courses.length), "free courses to start with"],
                ["₦0", "to sign up, no card needed"],
                [String(programmes.length), "professional programmes"],
              ].map(([n, l], i) => (
                <div key={l} className={i ? "pl-4 sm:pl-6" : "pr-4"}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-serif text-[1.9rem] leading-none text-brass-light">{n}</dd>
                  <dd className="mt-2 text-[0.8125rem] leading-snug text-cream/60">{l}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={120} className="min-w-0 pb-6">
            <ClassroomMockup />
          </Reveal>
        </div>
      </section>

      <HomeCampaigns />

      {/* ------------------------------------------------------------ numbers */}
      <section aria-label="The Academy in numbers" className="border-b border-line bg-paper">
        <dl className="container-page grid grid-cols-2 gap-y-8 py-12 text-center sm:grid-cols-4 sm:py-14">
          {[
            [`${courses.length}`, "Free courses"],
            [lessons.toLocaleString(), "Lessons"],
            [`${badges}`, "Badges to earn"],
            ["100%", "Online, at your pace"],
          ].map(([n, label]) => (
            <div key={label}>
              <dt className="sr-only">{label}</dt>
              <dd className="font-serif text-[2.6rem] leading-none text-ink [font-variant-numeric:lining-nums] sm:text-[3.2rem]">{n}</dd>
              <dd className="mt-2 text-[0.9375rem] text-muted">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ------------------------------------------------------------ paths */}
      <section aria-labelledby="paths-title" className="bg-night-2 py-20 text-cream sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <Kicker light>One academy, every path</Kicker>
            <h2 id="paths-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
              What do you want to learn today?
            </h2>
            <p className="mt-3 text-[1.0625rem] text-cream/70">Pick a goal and we'll show you where to start. You can change your mind any time.</p>
          </div>
          <ul className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {PATHS.map((p, i) => (
              <Reveal as="li" key={p.title} delay={(i % 3) * 60} className={`h-full ${p.wide ? "lg:col-span-3" : "lg:col-span-2"}`}>
                <Link to={p.to} className="group flex h-full flex-col rounded-2xl border border-cream/10 bg-cream/[0.04] p-6 transition-colors hover:border-brass-light/50 hover:bg-cream/[0.07]">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-cream/10 text-brass-light">
                    <p.icon aria-hidden className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-[1.125rem] font-semibold">{p.title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-cream/65">{p.body}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[0.875rem] font-semibold text-brass-light">
                    {p.cta} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ practice */}
      <section aria-labelledby="practice-title" className="py-20 sm:py-24">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <Kicker>Practise as you learn</Kicker>
            <h2 id="practice-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
              Skills are built by doing.
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">Watching videos doesn't make you job-ready. Doing the work does. Every lesson ends with something for you to try, and you find out straight away if you got it right.</p>
            <ul className="mt-7 space-y-3.5">
              {[
                "Write real SQL against a practice database of thousands of shipments and customers",
                "Run Python and check your answer without installing anything",
                "Pass the checks along the way to earn badges you can share",
                "Stuck? Ask in the community and get help from tutors and classmates",
              ].map((t) => (
                <li key={t} className="flex gap-3 text-[1rem]">
                  <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" /> {t}
                </li>
              ))}
            </ul>
            <ButtonLink to="/learn/sql-for-data-analysis/introduction-to-databases" variant="secondary" arrow className="mt-8">
              Try the first SQL lesson
            </ButtonLink>
          </Reveal>
          <Reveal delay={100} className="min-w-0">
            <div className="overflow-hidden rounded-2xl border border-line shadow-[0_30px_60px_-40px_rgba(23,23,23,0.5)]">
              <div className="flex items-center justify-between px-4 py-2.5" style={{ background: "var(--color-code-bg)" }}>
                <span className="text-[0.75rem] font-semibold text-brass-light">Practice · SQL for Data Analysis</span>
                <span className="rounded-md bg-brass-button px-2.5 py-1 text-[0.75rem] font-semibold text-on-brass">Run and check</span>
              </div>
              <pre className="code-block rounded-none">
                <code>{"SELECT c.company_name,\n       SUM(s.containers) AS containers\nFROM shipments AS s\nJOIN customers AS c ON c.customer_id = s.customer_id\nWHERE s.booking_date >= '2026-01-01'\nGROUP BY c.customer_id, c.company_name\nORDER BY containers DESC\nLIMIT 5;"}</code>
              </pre>
              <p className="flex items-center gap-2 border-t border-line bg-success-bg px-4 py-3 text-[0.875rem] font-medium text-success">
                <CheckCircle2 aria-hidden className="h-4 w-4" /> Correct. Your result matches the expected answer.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ a week in a programme */}
      <section aria-labelledby="week-title" className="border-y border-line bg-paper py-20 sm:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <Reveal className="lg:sticky lg:top-28 lg:self-start">
            <Kicker>Professional Programmes</Kicker>
            <h2 id="week-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
              A week in the programme.
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">
              For when you want more than a course: a tutor, a class, deadlines that keep you going, and a portfolio at the end. Everything happens in your own classroom.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/programmes" arrow>
                See the programmes
              </ButtonLink>
              <ButtonLink to="/live" variant="secondary">
                Join a free live class
              </ButtonLink>
            </div>
            {programmes.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-2">
                {programmes.map((t) => (
                  <li key={t.id}>
                    <Link to={`/programmes/${t.slug}`} className="inline-block rounded-full border border-line-strong px-3 py-1.5 text-[0.8125rem] font-medium hover:border-brass hover:text-brass-dark">
                      {(t.programmeName ?? t.title).replace(/^Professional /, "")}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
          <ol className="relative space-y-4 before:absolute before:bottom-6 before:left-[1.4rem] before:top-6 before:w-px before:bg-line-strong">
            {WEEK.map((w, i) => (
              <Reveal as="li" key={w.title} delay={i * 60} className="relative flex gap-5">
                <span className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-ivory text-brass-dark">
                  <w.icon aria-hidden className="h-5 w-5" />
                </span>
                <div className="flex-1 rounded-2xl border border-line bg-ivory p-5">
                  <p className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-brass-dark">{w.when}</p>
                  <h3 className="mt-1 font-serif text-[1.25rem]">{w.title}</h3>
                  <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{w.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------ features */}
      <section aria-labelledby="features-title" className="py-20 sm:py-24">
        <div className="container-page">
          <div className="max-w-2xl">
            <Kicker>Why learners choose us</Kicker>
            <h2 id="features-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
              Everything you need to go from zero to job-ready.
            </h2>
          </div>
          <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal as="li" key={f.title} delay={(i % 3) * 60} className="bg-paper p-7">
                <p className="font-serif text-[2rem] leading-none text-brass-dark">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-5 text-[1.125rem] font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{f.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------ journey */}
      <section aria-labelledby="journey-title" className="bg-night py-20 text-cream sm:py-24">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <Kicker light>How it works</Kicker>
            <h2 id="journey-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
              From first lesson to <span className="text-brass-light">proof you can do it.</span>
            </h2>
          </div>
          <ol className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
            {JOURNEY.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 70} className="relative text-center">
                {i < JOURNEY.length - 1 && <span aria-hidden className="absolute left-[calc(50%+2.25rem)] right-[calc(-50%+2.25rem)] top-7 hidden border-t border-dashed border-cream/25 lg:block" />}
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-brass-light/40 bg-cream/5 text-brass-light">
                  <s.icon aria-hidden className="h-6 w-6" />
                </span>
                <p className="mt-4 text-[0.75rem] font-semibold text-cream/50">Step {i + 1}</p>
                <h3 className="mt-0.5 font-serif text-[1.25rem]">{s.title}</h3>
                <p className="mt-1 text-[0.875rem] text-cream/60">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------ audiences */}
      <section aria-labelledby="who-title" className="py-20 sm:py-24">
        <div className="container-page">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <Kicker>Who it's for</Kicker>
              <h2 id="who-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
                Wherever you're starting from.
              </h2>
            </div>
          </div>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {AUDIENCES.map((a, i) => (
              <Reveal as="li" key={a.title} delay={(i % 4) * 60} className="h-full">
                <Link to={a.to} className="group flex h-full flex-col rounded-2xl border border-line bg-paper p-6 transition-[border-color,box-shadow] hover:border-brass/60 hover:shadow-[0_12px_32px_-20px_rgba(23,32,51,0.35)]">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brass-pale text-brass-dark">
                    <a.icon aria-hidden className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-serif text-[1.25rem] leading-snug">{a.title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{a.body}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[0.875rem] font-semibold text-brass-dark">
                    {a.cta} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ first courses */}
      <section aria-labelledby="courses-title" className="border-y border-line bg-paper py-20 sm:py-24">
        <div className="container-page">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <Kicker>Start here, free</Kicker>
              <h2 id="courses-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
                Good first courses.
              </h2>
              <p className="mt-3 text-[1.0625rem] text-muted">New to data or technology? These assume no experience at all.</p>
            </div>
            <Link to="/courses" className="inline-flex shrink-0 items-center gap-1.5 text-[0.9375rem] font-semibold text-brass-dark hover:text-ink">
              Browse all {courses.length} free courses <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {starters.map((c, i) => (
              <Reveal key={c.id} delay={(i % 3) * 60} className="h-full">
                <CourseCard course={c} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ trust */}
      <section aria-labelledby="trust-title" className="py-16">
        <div className="container-page">
          <h2 id="trust-title" className="text-center text-[0.8125rem] font-semibold uppercase tracking-[0.2em] text-muted">
            Built by CloudTech Analytics
          </h2>
          <ul className="mt-6 flex flex-wrap justify-center gap-3">
            {[
              [ShieldCheck, "Certificates verifiable online"],
              [BadgeCheck, "Badges you can add to LinkedIn"],
              [PlayCircle, "Learn on your phone"],
              [MessagesSquare, "A community that helps"],
              [GraduationCap, "Tutors in every programme"],
            ].map(([Icon, label]) => {
              const I = Icon as LucideIcon;
              return (
                <li key={label as string} className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-[0.875rem] font-medium">
                  <I aria-hidden className="h-4 w-4 text-brass-dark" /> {label as string}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ FAQ */}
      <section aria-labelledby="faq-title" className="pb-20 sm:pb-24">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <Kicker>Questions</Kicker>
            <h2 id="faq-title" className="mt-3 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">
              Good to know.
            </h2>
            <p className="mt-3 text-[1.0625rem] text-muted">
              Anything else?{" "}
              <Link to="/community" className="font-semibold text-brass-dark hover:text-ink">
                Ask the community
              </Link>
              .
            </p>
          </div>
          <div className="divide-y divide-line rounded-2xl border border-line bg-paper">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[1.0625rem] font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line-strong text-brass-dark transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <ConnectSection />

      {/* ------------------------------------------------------------ CTA */}
      <section aria-labelledby="cta-title" className="pb-20 sm:pb-24">
        <div className="container-page">
          <Reveal className="relative overflow-hidden rounded-3xl bg-night px-6 py-14 text-center sm:px-12 sm:py-20">
            <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(40rem 20rem at 50% 0%, rgba(201,164,92,0.18), transparent 70%)" }} />
            <h2 id="cta-title" className="relative font-serif text-[2.2rem] leading-tight text-cream sm:text-[3rem]">
              Your next skill <span className="text-brass-light">starts tonight.</span>
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-[1.0625rem] leading-relaxed text-cream/70">Create a free account to save your progress, earn badges and get your own classroom. It takes a minute.</p>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink to="/sign-up" arrow>
                Start learning free
              </ButtonLink>
              <Link to="/courses" className="inline-flex items-center justify-center rounded-lg border border-cream/25 px-5 py-3 text-[0.9375rem] font-semibold text-cream hover:bg-cream/10">
                Browse courses
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
