import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Compass,
  HeartHandshake,
  ExternalLink,
  FolderKanban,
  Gift,
  GraduationCap,
  Home,
  LayoutGrid,
  MessagesSquare,
  PlayCircle,
  ShieldCheck,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useSeo } from "@/lib/seo";
import { PageLoading, RequireAuth, useAuth } from "@/lib/auth";
import { useCourses, useLearnerHome, useMyProgrammes, useProgrammes } from "@/lib/data";
import { getBackend, type AttemptResult, type Certificate, type CourseDiscussionStats, type Credential, type Enrollment, type PracticeSubmission, type Progress } from "@/lib/backend";
import { findProject } from "@/content/projects";
import type { Course } from "@/content/types";
import type { Track } from "@/content/tracks";
import { ProjectCover } from "@/components/ProjectCover";
import { certificateName, eligibility, publishedLessons } from "@/lib/certificates";
import { credentialBadge, credentialKindLabel } from "@/lib/badges";
import { formatDate } from "@/lib/format";
import { ButtonLink } from "@/components/Button";
import { DeleteCourse } from "@/components/DeleteCourse";
import { daysUntilReset, RESET_AFTER_DAYS } from "@/lib/inactivity";
import { CourseCard } from "@/components/CourseCard";
import { ProgressBar } from "@/components/ProgressBar";
import { BadgeArtwork } from "@/components/BadgeArtwork";
import { ShareMenu } from "@/components/ShareMenu";
import { DashboardConnect, StartingSoonBanner } from "@/components/CommunityWidgets";
import { DashboardPromos, MyChallengeTickets } from "@/components/CampaignPromo";
import { useReferralProgramme } from "@/lib/referral";
import { rewardLines } from "@/lib/referral-rules";
import { useEvents, useMyRegistrations } from "@/lib/event-data";
import { enrolmentState, isPaid, programmeCourseIds } from "@/lib/commerce";
import { PaymentReminders } from "@/components/PaymentReminders";
import { Mark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/UserMenu";
import { Button } from "@/components/Button";
import { Composer, Guidelines, PostFeed, PostView, ReplyEmails, useForum } from "@/components/Forum";

/**
 * Every learner's classroom (/classroom/…): the same app layout as a programme classroom, for the free courses they
 * take. Home, their courses, badges and certificates, and practice projects. Lessons open in the course reader.
 * Programme students have their programme's classroom too; it's linked from here.
 */

/* ================================================================ shared data */

type Row = { enrollment: Enrollment; progress: Progress; attempts: AttemptResult[] };
type Learning = {
  course: Course;
  percent: number;
  completion: Credential | undefined;
  resume: Course["modules"][number]["lessons"][number] | { id: string; slug: string; title: string } | undefined;
  resetsIn: number | null;
  source: Enrollment["source"];
  lastActiveAt: string;
};

type Classroom = {
  learning: Learning[];
  /** Free courses: not inside a programme the learner holds. */
  free: Learning[];
  credentials: Credential[];
  valid: Credential[];
  certificates: Certificate[];
  practice: PracticeSubmission[];
  resetIds: string[];
  programmes: Track[];
  reload: () => Promise<void>;
};
const ClassroomContext = createContext<Classroom | null>(null);
const useClassroom = () => useContext(ClassroomContext)!;

/* ================================================================ the shell */

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };
const NAV: NavItem[] = [
  { to: "/classroom", label: "Home", icon: Home, end: true },
  { to: "/classroom/my-courses", label: "My courses", icon: BookOpen },
  { to: "/classroom/discussions", label: "Discussions", icon: MessagesSquare },
  { to: "/classroom/badges", label: "Badges & certificates", icon: Award },
  { to: "/classroom/projects", label: "Projects", icon: FolderKanban },
];
const ELSEWHERE: NavItem[] = [
  { to: "/courses", label: "Explore courses", icon: Compass },
  { to: "/events", label: "Live classes & events", icon: CalendarDays },
  { to: "/community", label: "Community forum", icon: Users },
  { to: "/feedback", label: "Share feedback", icon: HeartHandshake },
];

function SideNav({ programmes, onNavigate }: { programmes: Track[]; onNavigate?: () => void }) {
  const item = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] font-medium transition-colors ${isActive ? "bg-brass-pale/60 text-ink" : "text-ink/75 hover:bg-sand hover:text-ink"}`;
  const group = (title: string, links: NavItem[]) => (
    <div>
      <p className="mb-1 px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-subtle">{title}</p>
      <ul className="space-y-0.5">
        {links.map((n) => (
          <li key={n.to}>
            <NavLink to={n.to} end={n.end} className={item} onClick={onNavigate}>
              <n.icon aria-hidden className="h-[1.1rem] w-[1.1rem] shrink-0 text-brass-dark" />
              {n.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <nav aria-label="Classroom" className="space-y-6">
      {group("My learning", NAV)}
      {programmes.length > 0 && group("Professional Programmes", programmes.map((t) => ({ to: `/classroom/${t.slug}`, label: t.programmeName ?? t.title, icon: GraduationCap })))}
      {group("On the website", ELSEWHERE)}
    </nav>
  );
}

function Shell() {
  const location = useLocation();
  const courses = useCourses();
  const allProgrammes = useProgrammes();
  const { held } = useMyProgrammes();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [practice, setPractice] = useState<PracticeSubmission[]>([]);
  const [resetIds, setResetIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  const reload = useCallback(async () => {
    try {
      const b = await getBackend();
      // Courses untouched for 14 days start over before anything is shown.
      const reset = await b.applyInactivityResets().catch(() => [] as string[]);
      if (reset.length) setResetIds(reset);
      const [enrollments, creds, certs, subs] = await Promise.all([b.listEnrollments(), b.listMyCredentials(), b.listMyCertificates(), b.listMyPracticeSubmissions().catch(() => [])]);
      const [progress, attempts] = await Promise.all([
        Promise.all(enrollments.map((e) => b.getProgress(e.courseId))),
        Promise.all(
          enrollments.map(async (e) => {
            const a = await b.getAssessment(e.courseId);
            return a ? b.listAttempts(a.id) : [];
          }),
        ),
      ]);
      setRows(enrollments.map((enrollment, i) => ({ enrollment, progress: progress[i]!, attempts: attempts[i]! })));
      setCredentials(creds);
      setCertificates(certs);
      setPractice(subs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open your classroom.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => setMore(false), [location.pathname]);

  const programmes = useMemo(() => allProgrammes.filter((t) => held?.includes(t.id) && isPaid(t)), [allProgrammes, held]);
  const value = useMemo<Classroom | null>(() => {
    if (!rows) return null;
    const valid = credentials.filter((c) => c.status === "valid");
    const learning = rows
      .map((r): Learning | null => {
        const course = courses.find((c) => c.id === r.enrollment.courseId);
        if (!course) return null;
        const lessons = publishedLessons(course);
        const badges = new Set(valid.filter((c) => c.courseId === course.id && c.kind === "module_badge").map((c) => c.moduleId ?? ""));
        const status = eligibility(course, r.progress, r.attempts, null, null, badges);
        const completion = valid.find((c) => c.courseId === course.id && c.kind === "course_completion");
        const resume = lessons.find((l) => l.id === r.enrollment.lastLessonId) ?? lessons.find((l) => !r.progress.completedLessons.includes(l.id)) ?? lessons[0];
        // Warn only when there's something to lose, and only for free courses: a paid course never resets.
        const hasProgress = r.progress.completedLessons.length > 0 || r.progress.completedExercises.length > 0 || r.attempts.length > 0;
        const resetsIn = !completion && hasProgress && r.enrollment.source === "free" ? daysUntilReset(r.enrollment.lastActiveAt) : null;
        return { course, percent: completion ? 100 : status.percent, completion, resume, resetsIn, source: r.enrollment.source, lastActiveAt: r.enrollment.lastActiveAt };
      })
      .filter((x): x is Learning => x !== null);
    const inProgrammes = new Set(programmes.flatMap((t) => programmeCourseIds(t)));
    return { learning, free: learning.filter((l) => !inProgrammes.has(l.course.id)), credentials, valid, certificates, practice, resetIds, programmes, reload };
  }, [rows, credentials, certificates, practice, resetIds, programmes, courses, reload]);

  useSeo({ title: "My classroom | CloudTech Academy", description: "Your courses, badges, certificates and projects.", noindex: true });

  return (
    <div className="min-h-screen bg-ivory">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-line bg-paper px-3 py-4 lg:flex">
        <Link to="/" className="mb-6 flex items-center gap-2.5 px-2" title="Go to the website">
          <Mark className="h-8 w-8 shrink-0" />
          <span className="leading-tight">
            <span className="block font-serif text-[1.1rem] font-bold">CloudTech</span>
            <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-brass-dark">Classroom</span>
          </span>
        </Link>
        <SideNav programmes={programmes} />
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <Link to="/" className="lg:hidden" aria-label="Go to the website">
              <Mark className="h-7 w-7" />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="hidden text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-brass-dark sm:block">Classroom</p>
              <p className="truncate font-serif text-[1.15rem] leading-tight sm:text-[1.3rem]">My learning</p>
            </div>
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <main id="main" className="pb-24 lg:pb-10">
          {error ? (
            <div className="p-6">
              <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-danger">
                {error}
              </p>
            </div>
          ) : !value ? (
            <PageLoading label="Opening your classroom…" />
          ) : (
            <ClassroomContext.Provider value={value}>
              <Outlet />
            </ClassroomContext.Provider>
          )}
        </main>
      </div>

      <nav aria-label="Classroom shortcuts" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper lg:hidden">
        <ul className="grid grid-cols-5">
          {NAV.filter((n) => n.to !== "/classroom/projects").map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.end} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[0.6875rem] font-medium ${isActive ? "text-brass-dark" : "text-muted"}`}>
                <n.icon aria-hidden className="h-5 w-5" />
                {n.label === "Badges & certificates" ? "Badges" : n.label}
              </NavLink>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setMore(true)} className="flex w-full flex-col items-center gap-0.5 py-2 text-[0.6875rem] font-medium text-muted">
              <LayoutGrid aria-hidden className="h-5 w-5" /> More
            </button>
          </li>
        </ul>
      </nav>
      {more && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Classroom menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-night/40" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-paper p-4 pb-8">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-semibold">Menu</p>
              <button type="button" onClick={() => setMore(false)} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-sand">
                <X aria-hidden className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </button>
            </div>
            <SideNav programmes={programmes} onNavigate={() => setMore(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function MyClassroomLayout() {
  return (
    <RequireAuth>
      <Shell />
    </RequireAuth>
  );
}

/** The old /dashboard address: programme students go to their programme's classroom, everyone else to theirs. */
export function DashboardRedirect() {
  const home = useLearnerHome();
  if (!home) return <PageLoading />;
  return <Navigate to={home.to} replace />;
}

/* ================================================================ page frame */

function Page({ title, intro, children }: { title: ReactNode; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="w-full px-4 py-8 sm:px-6 lg:px-10 lg:py-10 2xl:px-14">
      <div className="mb-8">
        <h1 className="font-serif text-[2rem] leading-tight sm:text-[2.4rem]">{title}</h1>
        {intro && <div className="mt-1.5 max-w-2xl text-[0.9375rem] text-muted">{intro}</div>}
      </div>
      {children}
    </div>
  );
}

function ResetNotice() {
  const { resetIds } = useClassroom();
  const courses = useCourses();
  if (!resetIds.length) return null;
  return (
    <p role="status" className="mb-6 rounded-lg border border-line-strong bg-sand px-4 py-3 text-[0.9375rem]">
      {resetIds.map((id) => courses.find((c) => c.id === id)?.title ?? id).join(", ")} {resetIds.length === 1 ? "has" : "have"} started over after {RESET_AFTER_DAYS} days without
      activity. Your badges are still yours.
    </p>
  );
}

const resumeUrl = (l: Learning) => (l.resume ? `/learn/${l.course.slug}/${l.resume.slug}` : `/courses/${l.course.slug}`);

function CourseRow({ l, onDeleted, valid }: { l: Learning; onDeleted: () => Promise<void>; valid: Credential[] }) {
  return (
    <li className="flex flex-col rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/courses/${l.course.slug}`} className="font-serif text-[1.3rem] leading-snug hover:text-brass-dark">
            {l.course.title}
          </Link>
          <p className="mt-0.5 text-[0.8125rem] text-muted">
            {publishedLessons(l.course).length} lessons{l.completion ? "" : ` · last opened ${formatDate(l.lastActiveAt)}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {l.completion && (
            <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success-bg px-2.5 py-0.5 text-[0.75rem] font-medium text-success">
              <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> Completed
            </span>
          )}
          {l.source === "free" && <DeleteCourse courseId={l.course.id} title={l.course.title} badges={valid} onDeleted={onDeleted} />}
        </div>
      </div>
      <div className="mt-5">
        <ProgressBar value={l.percent} label={`${l.course.title} progress`} />
      </div>
      {l.resetsIn !== null && (
        <p className="mt-3 flex items-start gap-2 text-[0.875rem]">
          <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brass-dark" />
          {l.resetsIn === 0 ? "Starts over today" : `Starts over in ${l.resetsIn} ${l.resetsIn === 1 ? "day" : "days"}`} unless you continue. Open a lesson to keep your progress.
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
        {l.completion ? (
          <ButtonLink to={`/credentials/${l.completion.credentialId}`} variant="secondary">
            View credential
          </ButtonLink>
        ) : l.percent === 100 ? (
          <ButtonLink to={`/courses/${l.course.slug}`}>Finish the course</ButtonLink>
        ) : (
          l.resume && (
            <ButtonLink to={resumeUrl(l)} arrow>
              {l.percent === 0 ? "Start" : "Continue"}: {l.resume.title}
            </ButtonLink>
          )
        )}
        <Link to={`/classroom/discussions?course=${l.course.slug}`} className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-brass-dark hover:text-ink">
          <MessagesSquare aria-hidden className="h-4 w-4" /> Discussion
        </Link>
      </div>
    </li>
  );
}

/* ================================================================ Home */

export function MyHome() {
  const auth = useAuth();
  const { free, valid, certificates, programmes, learning } = useClassroom();
  const courses = useCourses();
  const { events } = useEvents();
  const { registrations } = useMyRegistrations();
  const firstName = (auth.status === "signed-in" && auth.user.fullName.split(" ")[0]) || "there";
  const inProgress = free.filter((l) => !l.completion);
  const current = [...inProgress].sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))[0];
  const enrolled = new Set(learning.map((l) => l.course.id));
  const notStarted = courses.filter((c) => !enrolled.has(c.id));
  const nextProgramme = learning.length ? notStarted.find((c) => isPaid(c) && enrolmentState(c) === "open") : undefined;
  const suggestions = [...notStarted.filter((c) => !isPaid(c)).slice(0, nextProgramme ? 2 : 3), ...(nextProgramme ? [nextProgramme] : [])];

  return (
    <Page title={`Welcome back, ${firstName}`} intro="Pick up where you left off, and keep an eye on what's next.">
      <ResetNotice />
      <MyChallengeTickets />
      <DashboardPromos />
      {programmes.length > 0 && (
        <ul className="mb-6 grid gap-4 lg:grid-cols-2">
          {programmes.map((t) => (
            <li key={t.id} className="flex flex-col gap-3 rounded-2xl border border-brass/40 bg-brass-pale/40 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-brass-dark">Professional Programme</p>
                <p className="font-serif text-[1.35rem] leading-snug">{t.programmeName ?? t.title}</p>
                <p className="text-[0.8125rem] text-muted">Live classes, assignments and announcements are in its classroom.</p>
              </div>
              <ButtonLink to={`/classroom/${t.slug}`} arrow className="shrink-0">
                Open
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}

      {current ? (
        <section aria-labelledby="continue" className="overflow-hidden rounded-2xl border border-line bg-night text-ivory">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p id="continue" className="text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-brass">
                Continue learning
              </p>
              <h2 className="mt-2 font-serif text-[1.8rem] leading-tight sm:text-[2.2rem]">{current.course.title}</h2>
              {current.resume && <p className="mt-1 text-ivory/70">Next: {current.resume.title}</p>}
              <div className="mt-5 max-w-md">
                <div className="h-2 rounded-full bg-ivory/15">
                  <div className="h-2 rounded-full bg-brass" style={{ width: `${current.percent}%` }} />
                </div>
                <p className="mt-1.5 text-[0.8125rem] text-ivory/70">{current.percent}% complete</p>
              </div>
            </div>
            <Link to={resumeUrl(current)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brass px-5 py-3 font-semibold text-night hover:bg-brass-pale">
              <PlayCircle aria-hidden className="h-5 w-5" /> {current.percent === 0 ? "Start" : "Continue"}
            </Link>
          </div>
        </section>
      ) : (
        programmes.length === 0 && (
          <section className="rounded-2xl border border-dashed border-line-strong p-8 text-center">
            <p className="text-[1.0625rem]">You haven't started a course yet.</p>
            <p className="mt-1 text-muted">Pick a course and confirm to enrol. It's free.</p>
            <ButtonLink to="/courses" arrow className="mt-5">
              Browse courses
            </ButtonLink>
          </section>
        )
      )}

      <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { icon: BookOpen, label: "Courses in progress", value: inProgress.length, to: "/classroom/my-courses" },
          { icon: CheckCircle2, label: "Completed courses", value: free.filter((l) => l.completion).length, to: "/classroom/my-courses" },
          { icon: Trophy, label: "Badges earned", value: valid.length, to: "/classroom/badges" },
          { icon: GraduationCap, label: "Certificates", value: certificates.filter((c) => c.status === "valid").length, to: "/classroom/badges" },
        ].map(({ icon: Icon, label, value, to }) => (
          <div key={label} className="relative rounded-2xl border border-line bg-paper p-5 hover:border-line-strong">
            <dt className="flex items-center gap-2 text-[0.875rem] text-muted">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass-pale/60 text-brass-dark">
                <Icon aria-hidden className="h-4 w-4" />
              </span>
              <Link to={to} className="after:absolute after:inset-0">
                {label}
              </Link>
            </dt>
            <dd className="mt-4 font-serif text-[2.4rem] leading-none">{value}</dd>
          </div>
        ))}
      </dl>

      <StartingSoonBanner events={events ?? []} registrations={registrations} />
      <DashboardConnect events={events ?? []} registrations={registrations} />
      <PaymentReminders />
      <ReferralCard />

      {inProgress.length > 1 && (
        <section className="mt-10" aria-labelledby="also">
          <div className="flex items-end justify-between gap-3">
            <h2 id="also" className="font-serif text-[1.5rem]">
              Also in progress
            </h2>
            <Link to="/classroom/my-courses" className="text-[0.875rem] font-semibold text-brass-dark hover:text-ink">
              All my courses →
            </Link>
          </div>
          <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {inProgress
              .filter((l) => l !== current)
              .slice(0, 3)
              .map((l) => (
                <li key={l.course.id}>
                  <Link to={resumeUrl(l)} className="flex h-full flex-col rounded-2xl border border-line bg-paper p-5 hover:border-line-strong">
                    <span className="font-serif text-[1.15rem] leading-snug">{l.course.title}</span>
                    <span className="mt-auto pt-4">
                      <ProgressBar value={l.percent} label={`${l.course.title} progress`} />
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      )}

      {suggestions.length > 0 && (
        <section className="mt-12" aria-labelledby="next">
          <h2 id="next" className="font-serif text-[1.5rem]">
            {learning.length ? "What to learn next" : "Start here"}
          </h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {suggestions.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}

/** Shown while the referral programme is on: what a learner earns for bringing a friend, and where to get their link. */
function ReferralCard() {
  const programme = useReferralProgramme();
  if (!programme) return null;
  return (
    <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-brass/50 bg-brass-pale/30 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <p className="flex items-start gap-3">
        <Gift aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" />
        <span>
          <strong className="block">Refer a friend</strong>
          <span className="text-[0.9375rem] text-ink/80">{rewardLines(programme).length ? `Earn ${rewardLines(programme).join(", and ")}.` : programme.reward}</span>
        </span>
      </p>
      <Link to="/refer" className="shrink-0 font-semibold text-brass-dark hover:text-ink">
        Get your link →
      </Link>
    </section>
  );
}

/* ================================================================ My courses */

export function MyCourses() {
  const { free, valid, reload, programmes } = useClassroom();
  const [tab, setTab] = useState<"progress" | "done">("progress");
  const inProgress = free.filter((l) => !l.completion);
  const done = free.filter((l) => l.completion);
  const shown = tab === "progress" ? inProgress : done;
  return (
    <Page
      title="My courses"
      intro={
        <>
          A free course you haven't worked on for {RESET_AFTER_DAYS} days starts over from the beginning, but keeps your badges. Deleting a course removes its badges too.
          {programmes.length > 0 && " Your programme's courses are in its own classroom."}
        </>
      }
    >
      <ResetNotice />
      <div role="tablist" aria-label="Courses" className="mb-5 inline-flex rounded-full border border-line bg-paper p-1">
        {(
          [
            ["progress", `In progress (${inProgress.length})`],
            ["done", `Completed (${done.length})`],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={tab === v}
            onClick={() => setTab(v)}
            className={`rounded-full px-4 py-1.5 text-[0.875rem] font-semibold ${tab === v ? "bg-ink text-ivory" : "text-muted hover:text-ink"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {shown.map((l) => (
            <CourseRow key={l.course.id} l={l} valid={valid} onDeleted={reload} />
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center">
          <p>{tab === "progress" ? "Nothing in progress right now." : "No completed courses yet. Finish one to earn its completion badge."}</p>
          <ButtonLink to="/courses" variant="secondary" className="mt-4">
            Browse courses
          </ButtonLink>
        </div>
      )}
    </Page>
  );
}

/* ================================================================ Badges & certificates */

export function MyBadges() {
  const { valid, credentials, certificates } = useClassroom();
  const courses = useCourses();
  const [open, setOpen] = useState<string | null>(null);
  const art = useRef<SVGSVGElement>(null);
  const opened = valid.find((c) => c.credentialId === open);
  const rows = [
    ...certificates
      .filter((c) => c.status !== "replaced")
      .map((c) => ({
        key: c.id,
        name: c.source === "manual" ? certificateName(c) : `${c.courseTitle}: official certificate`,
        type: "Certificate",
        date: c.issuedAt,
        id: c.certificateId,
        href: `/verify/${c.certificateId}`,
        revoked: c.status !== "valid",
      })),
    ...credentials.map((c) => ({ key: c.id, name: c.badgeName, type: credentialKindLabel(c.kind), date: c.issuedAt, id: c.credentialId, href: `/credentials/${c.credentialId}`, revoked: c.status !== "valid" })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Page
      title="Badges & certificates"
      intro={
        <>
          {valid.length ? `${valid.length} ${valid.length === 1 ? "badge" : "badges"} earned. Open one to share it or download the image. ` : "Pass a module check to earn your first badge. "}
          <Link to="/profile" className="font-semibold text-brass-dark hover:text-ink">
            Show them on a public skills profile
          </Link>
        </>
      }
    >
      {valid.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-7">
            {valid.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setOpen(open === c.credentialId ? null : c.credentialId)}
                  aria-pressed={open === c.credentialId}
                  className={`w-full rounded-xl border p-2 text-left transition-colors ${open === c.credentialId ? "border-brass bg-brass-pale/40" : "border-line bg-paper hover:border-line-strong"}`}
                >
                  <BadgeArtwork data={credentialBadge(c, courses.find((x) => x.id === c.courseId))} className="h-auto w-full rounded-lg" />
                  <span className="mt-2 block text-[0.8125rem] font-semibold leading-snug">{c.badgeName}</span>
                  <span className="block text-[0.75rem] text-muted">{formatDate(c.issuedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
          {opened && (
            <div className="mt-5 grid gap-6 rounded-2xl border border-line bg-paper p-5 sm:grid-cols-[14rem_1fr] sm:p-6">
              <BadgeArtwork ref={art} data={credentialBadge(opened, courses.find((x) => x.id === opened.courseId))} className="h-auto w-full rounded-lg border border-line" />
              <div>
                <p className="font-serif text-[1.3rem]">{opened.badgeName}</p>
                <p className="text-[0.875rem] text-muted">
                  {opened.credentialId} ·{" "}
                  <Link to={`/credentials/${opened.credentialId}`} className="font-medium text-brass-dark">
                    Public page
                  </Link>
                </p>
                <div className="mt-4">
                  <ShareMenu key={opened.credentialId} credential={opened} art={art} />
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <h2 className="mt-12 font-serif text-[1.5rem]">Certificates</h2>
      {certificates.length === 0 ? (
        <p className="mt-1 text-muted">Official certificates are optional. When you complete a course, you can get one from its completion page. Your badges are free either way.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-paper">
          {certificates.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{certificateName(c)}</p>
                <p className="text-[0.8125rem] text-muted">
                  {c.certificateId} · Issued {formatDate(c.issuedAt)}
                  {c.status === "revoked" && <span className="ml-2 font-semibold text-danger">Revoked</span>}
                  {c.status === "replaced" && <span className="ml-2 font-semibold">Replaced</span>}
                </p>
              </div>
              <div className="flex gap-4">
                <Link to={`/dashboard/certificates/${c.certificateId}`} className="text-[0.875rem] font-semibold text-brass-dark">
                  Download
                </Link>
                <Link to={`/verify/${c.certificateId}`} className="inline-flex items-center gap-1 text-[0.875rem] font-semibold text-muted hover:text-ink">
                  Verify <ExternalLink aria-hidden className="h-3.5 w-3.5" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <>
          <h2 className="mt-12 font-serif text-[1.5rem]">Everything you've earned</h2>
          <p className="mt-1 text-muted">With the link anyone can use to check it.</p>
          <div className="table-scroll mt-4 rounded-2xl border border-line bg-paper">
            <table>
              <thead>
                <tr>
                  <th>Credential</th>
                  <th>Type</th>
                  <th>Earned</th>
                  <th>ID</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key}>
                    <td className="font-medium">
                      <span className="inline-flex items-center gap-2">
                        {r.type === "Certificate" ? <GraduationCap aria-hidden className="h-4 w-4 text-brass-dark" /> : <Award aria-hidden className="h-4 w-4 text-brass-dark" />}
                        {r.name}
                      </span>
                      {r.revoked && <span className="ml-2 text-[0.8125rem] font-semibold text-danger">Revoked</span>}
                    </td>
                    <td className="whitespace-nowrap">{r.type}</td>
                    <td className="whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="whitespace-nowrap">
                      <Link to={r.href} className="font-mono text-[0.8125rem] hover:text-brass-dark">
                        {r.id}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Page>
  );
}

/* ================================================================ Projects */

export function MyProjects() {
  const { practice } = useClassroom();
  return (
    <Page
      title="Projects"
      intro={
        practice.length
          ? "Practice projects you've submitted. Get every key number right to earn the project badge."
          : "Work a practice project on real business data, submit it, and earn a project badge with your work linked."
      }
    >
      {practice.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {practice.map((p) => {
            const project = findProject(p.projectId);
            return (
              <li key={p.id}>
                <Link to={`/projects/${p.projectId}#submit`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-paper hover:border-line-strong">
                  {project && <ProjectCover cover={project.cover} className="h-16 w-full" />}
                  <span className="flex flex-1 flex-col p-4">
                    <span className="font-semibold group-hover:text-brass-dark">{project?.title ?? p.projectId}</span>
                    <span className="mt-1 text-[0.8125rem] text-muted">Updated {formatDate(p.updatedAt)}</span>
                    <span className="mt-3 text-[0.875rem] font-semibold">
                      {p.reviewedAt ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <ShieldCheck aria-hidden className="h-4 w-4" /> Badge earned · Reviewed
                        </span>
                      ) : p.passed ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <Trophy aria-hidden className="h-4 w-4" /> Badge earned
                        </span>
                      ) : (
                        <span className="text-brass-dark">
                          {p.correct} of {p.total} right · keep going
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      <ButtonLink to="/projects" variant="secondary" className="mt-6">
        Browse practice projects
      </ButtonLink>
    </Page>
  );
}

/* ================================================================ Discussions */

/** Each course's own discussion: ask, answer and share with the other people taking it. */
export function MyDiscussions() {
  const { learning } = useClassroom();
  const { overview, reload } = useForum();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [composing, setComposing] = useState(false);
  const [stats, setStats] = useState<CourseDiscussionStats | null>(null);
  // The course asked for, or the one worked on most recently.
  const courses = [...learning].sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt)).map((l) => l.course);
  const current = courses.find((c) => c.slug === params.get("course")) ?? courses[0];
  const currentId = current?.id;

  useEffect(() => {
    setComposing(false);
    setStats(null);
    if (!currentId) return;
    let alive = true;
    void getBackend()
      .then((b) => b.courseStats(currentId))
      .then((n) => alive && setStats(n))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [currentId]);

  if (!current)
    return (
      <Page title="Discussions" intro="Every course has its own discussion, for the people taking it.">
        <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center">
          <p>Enrol in a course to join its discussion.</p>
          <ButtonLink to="/courses" variant="secondary" className="mt-4">
            Browse courses
          </ButtonLink>
        </div>
      </Page>
    );
  if (!overview) return <PageLoading />;
  const canPost = overview.isAdmin || (overview.acceptedGuidelines && !overview.muted);
  const href = (id: string) => `/classroom/discussions/${id}?course=${current.slug}`;

  return (
    <Page title="Discussions" intro="Ask a question, answer one, or share what you've made with the other people taking the same course.">
      {courses.length > 1 && (
        <div role="tablist" aria-label="Course" className="-mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1">
          {courses.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === current.id}
              onClick={() => setParams({ course: c.slug }, { replace: true })}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[0.875rem] font-semibold ${c.id === current.id ? "border-ink bg-ink text-ivory" : "border-line-strong bg-paper text-ink hover:border-ink"}`}
            >
              {c.title}
            </button>
          ))}
        </div>
      )}

      <div className="max-w-3xl space-y-5">
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-[1.3rem] leading-snug">{current.title}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[0.875rem] text-muted">
              <Users aria-hidden className="h-4 w-4 text-brass-dark" />
              {statsLine(stats)}
            </p>
          </div>
          {canPost && !composing && (
            <Button onClick={() => setComposing(true)} className="shrink-0">
              <MessagesSquare aria-hidden className="h-4 w-4" /> Ask or share
            </Button>
          )}
        </div>
        {overview.muted && <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-danger">Your account can't post right now. Contact the Academy team.</p>}
        {!canPost && !overview.muted && <Guidelines text={overview.guidelines} onAccepted={() => void reload()} />}
        {canPost && <ReplyEmails on={overview.emailReplies} onChanged={() => void reload()} />}
        {canPost && composing && (
          <Composer place={{ kind: "course", courseId: current.id, courseTitle: current.title }} isAdmin={overview.isAdmin} onCancel={() => setComposing(false)} onPosted={(id) => navigate(href(id))} />
        )}
        <PostFeed query={{ courseId: current.id }} hrefFor={href} empty="No questions yet. Stuck on a lesson, or found a neat trick? Start the conversation." />
      </div>
    </Page>
  );
}

/** "42 learning now · 118 completed", leaving out numbers too small to mean much. */
function statsLine(s: CourseDiscussionStats | null) {
  const parts = [s && s.learning >= 3 ? `${s.learning} learning now` : null, s && s.completed >= 3 ? `${s.completed} completed` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : "A place for the people taking this course";
}

export function MyDiscussion() {
  const { postId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { overview, reload } = useForum();
  const course = params.get("course");
  const back = course ? `/classroom/discussions?course=${course}` : "/classroom/discussions";
  if (!overview) return <PageLoading />;
  return (
    <div className="w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10 2xl:px-14">
      <PostView postId={postId} overview={overview} backHref={back} backLabel="All discussions" onGuidelinesAccepted={() => void reload()} onGone={() => navigate(back)} />
    </div>
  );
}
