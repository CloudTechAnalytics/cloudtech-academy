import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router";
import { ArrowLeft, ArrowRight, Award, CheckCircle2, ChevronRight, Clock, ExternalLink, ListTree, Lock, Maximize2, MessagesSquare, X } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { lessonPath, useCourse, useCourses, useHeldProgrammeFor, useLearner, useMyProgrammes, useProgrammes } from "@/lib/data";
import { moduleTaskIds, publishedLessons } from "@/lib/certificates";
import { RESET_AFTER_DAYS } from "@/lib/inactivity";
import { breadcrumbs } from "@/lib/schema";
import { getBackend } from "@/lib/backend";
import { PageLoading, useAuth } from "@/lib/auth";
import { useLmsShell } from "@/lib/lms";
import { LessonContent, lessonSections } from "@/components/LessonContent";
import { LessonVideoSection } from "@/components/CourseVideo";
import { LessonSidebar } from "@/components/LessonSidebar";
import { colabUrl, hasNotebook } from "@/lib/python/colab";
import { ProgressBar } from "@/components/ProgressBar";
import { Button, ButtonLink } from "@/components/Button";
import { isPaid, programmeCourseIds } from "@/lib/commerce";
import type { Course } from "@/content/types";
import type { Track } from "@/content/tracks";
import { EnrolDialog } from "@/components/EnrolDialog";
import NotFound from "./NotFound";

function CurriculumDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Course contents">
      <button type="button" aria-label="Close course contents" className="absolute inset-0 bg-night/40" onClick={onClose} />
      <div ref={panel} tabIndex={-1} className="absolute inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col bg-ivory shadow-xl outline-none">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="font-semibold">Course contents</p>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-sand">
            <X aria-hidden className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
      </div>
    </div>
  );
}


/** The classroom's curriculum: every course in the programme, with the current course's lessons open. */
function ProgrammeSidebar({ track, courses, current, lessonId, completed }: { track: Track; courses: Course[]; current: Course; lessonId: string; completed: string[] }) {
  const inOrder = programmeCourseIds(track)
    .map((id) => courses.find((c) => c.id === id))
    .filter((c): c is Course => !!c);
  return (
    <nav aria-label={`${track.programmeName ?? track.title} curriculum`}>
      <ol className="space-y-1">
        {inOrder.map((c, i) => {
          const first = publishedLessons(c)[0];
          if (c.id !== current.id)
            return (
              <li key={c.id}>
                <Link
                  to={first ? lessonPath(c.slug, first.slug, track.slug) : `/classroom/${track.slug}`}
                  className="flex items-start gap-2 rounded-md px-2.5 py-2 text-[0.875rem] leading-snug text-ink/80 hover:bg-sand"
                >
                  <ChevronRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-subtle" />
                  <span>
                    <span className="text-subtle">{i + 1}.</span> {c.title}
                  </span>
                </Link>
              </li>
            );
          return (
            <li key={c.id} className="rounded-lg border border-line bg-paper/60 py-1">
              <p className="px-2.5 py-1.5 text-[0.875rem] font-semibold leading-snug">
                <span className="text-subtle">{i + 1}.</span> {c.title}
              </p>
              <div className="pl-2">
                <LessonSidebar course={c} currentLessonId={lessonId} completed={completed} lessonHref={(slug) => lessonPath(c.slug, slug, track.slug)} />
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function Learn() {
  const params = useParams();
  const { course: courseSlug, lesson: lessonSlug } = params;
  // Inside the LMS the route is /classroom/:slug/:course/:lesson.
  const programmeSlug = params.programme ?? params.slug;
  const { course, loading } = useCourse(courseSlug);
  const learner = useLearner(course);
  const auth = useAuth();
  const shell = useLmsShell();
  const allCourses = useCourses();
  const programmes = useProgrammes();
  const { held, loading: heldLoading } = useMyProgrammes();
  // In the classroom (/classroom/<programme>/<course>/<lesson>) the lesson belongs to the programme: no "free" anywhere.
  const track = programmeSlug ? (programmes.find((t) => t.slug === programmeSlug && isPaid(t)) ?? null) : null;
  const inClassroom = !!track;
  const programmeHere = useHeldProgrammeFor(inClassroom ? undefined : course?.id);
  const url = (slug: string) => (course ? lessonPath(course.slug, slug, track?.slug) : "#");
  const [drawer, setDrawer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localDone, setLocalDone] = useState<string[]>([]);
  const [localExercises, setLocalExercises] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const lessons = course ? publishedLessons(course) : [];
  const index = lessons.findIndex((l) => l.slug === lessonSlug);
  const lesson = index >= 0 ? lessons[index] : null;
  const prev = index > 0 ? lessons[index - 1] : null;
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  const module = course?.modules.find((m) => m.id === lesson?.moduleId);
  const moduleNumber = course && module ? course.modules.indexOf(module) + 1 : 0;

  useSeo({
    title: lesson && course ? `${lesson.title} | ${course.title} | CloudTech Academy` : "Lesson not found | CloudTech Academy",
    description: lesson?.summary || course?.summary || "",
    noindex: !lesson,
    jsonLd:
      lesson && course
        ? breadcrumbs([
            ["Courses", "/courses"],
            [course.title, `/courses/${course.slug}`],
            [lesson.title, `/learn/${course.slug}/${lesson.slug}`],
          ])
        : undefined,
  });

  // Learners are never enrolled just by opening a lesson: they confirm first. Once enrolled, their place is remembered.
  useEffect(() => {
    if (!course || !lesson || !learner.signedIn || learner.loading || !learner.enrollment) return;
    void (async () => {
      await (await getBackend()).setLastLesson(course.id, lesson.id);
    })().catch(() => {});
  }, [course, lesson, learner.signedIn, learner.loading, learner.enrollment]);

  useEffect(() => {
    setMessage(null);
  }, [lessonSlug]);

  const completedLessons = useMemo(() => [...new Set([...learner.progress.completedLessons, ...localDone])], [learner.progress.completedLessons, localDone]);
  const completedExercises = useMemo(() => [...new Set([...learner.progress.completedExercises, ...localExercises])], [learner.progress.completedExercises, localExercises]);

  if (!course || !lesson) return loading ? <PageLoading /> : <NotFound />;
  if (programmeSlug && (!track || !programmeCourseIds(track).includes(course.id))) return <NotFound />;
  // A programme student who opens the public lesson is taken to the same lesson in their classroom.
  if (!inClassroom && programmeHere) return <Navigate to={lessonPath(course.slug, lesson.slug, programmeHere.slug)} replace />;
  if (inClassroom && auth.status === "signed-out")
    return <Navigate to={`/sign-in?next=${encodeURIComponent(url(lesson.slug))}`} replace />;
  if (inClassroom && (auth.status === "loading" || heldLoading)) return <PageLoading />;
  if (inClassroom && !held?.includes(track.id) && auth.user?.role !== "admin")
    return (
      <div className="container-page max-w-2xl py-16 sm:py-24">
        <Lock aria-hidden className="h-8 w-8 text-brass-dark" />
        <h1 className="mt-4 font-serif text-[2.2rem] leading-tight">This classroom is for students of {track.programmeName ?? track.title}</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">Enroll in the programme to open its classroom, live classes and assignments.</p>
        <ButtonLink to={`/programmes/${track.slug}`} className="mt-6">
          About the programme
        </ButtonLink>
      </div>
    );

  // A paid course's lessons only open for enrolled learners (and admins). The database enforces this too:
  // without access it sends no lesson text at all, so this screen is the friendly face of that rule.
  if (isPaid(course) && !learner.enrollment && !lesson.body) {
    if (learner.loading) return <PageLoading />;
    return (
      <div className="container-page max-w-2xl py-16 sm:py-24">
        <Lock aria-hidden className="h-8 w-8 text-brass-dark" />
        <h1 className="mt-4 font-serif text-[2.2rem] leading-tight">This lesson is part of a Professional Programme</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">
          {course.title} unlocks as soon as you enroll in a programme that includes it. Have a look at what's inside, and enroll when you're ready.
        </p>
        <ButtonLink to={`/courses/${course.slug}`} className="mt-6">
          See where this course fits
        </ButtonLink>
      </div>
    );
  }

  const done = completedLessons.includes(lesson.id);
  const requiredLeft = lesson.requiredExercises.filter((id) => !completedExercises.includes(id)).length;
  const percent = lessons.length ? Math.round((lessons.filter((l) => completedLessons.includes(l.id)).length / lessons.length) * 100) : 0;
  const sections = lessonSections(lesson.body);

  // Signed in but not enrolled: they can read and try things, but nothing is saved until they choose to enrol.
  const notEnrolled = !inClassroom && learner.signedIn && !learner.loading && !learner.enrollment && !isPaid(course);
  const confirmEnrol = async () => {
    await (await getBackend()).enroll(course.id);
    await learner.reload();
    setAsking(false);
  };

  const onExerciseSolved = async (exerciseId: string) => {
    setLocalExercises((x) => [...x, exerciseId]);
    if (!learner.signedIn || !learner.enrollment) return;
    try {
      await (await getBackend()).recordExercise(course.id, lesson.id, exerciseId);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Couldn't save that exercise.");
    }
  };

  const toggleComplete = async () => {
    if (notEnrolled) return setAsking(true);
    setSaving(true);
    setMessage(null);
    try {
      await (await getBackend()).setLessonComplete(course.id, lesson.id, !done);
      if (done) {
        setLocalDone((x) => x.filter((id) => id !== lesson.id));
        await learner.reload();
      } else setLocalDone((x) => [...x, lesson.id]);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Couldn't save your progress.");
    } finally {
      setSaving(false);
    }
  };

  // In short courses each module ends with a quick check that awards the module's badge.
  const badgeModule = module?.badge ? module : null;
  const badgeEarned = !!badgeModule && learner.badgeModules.has(badgeModule.id);
  const checkUrl = badgeModule ? `/courses/${course.slug}/modules/${badgeModule.id}/check` : "";
  const tasksLeft = badgeModule ? moduleTaskIds(badgeModule).filter((id) => !completedExercises.includes(id)).length : 0;
  const nextUrl = next ? url(next.slug) : `/courses/${course.slug}/assessment`;

  const sidebar = track ? (
    <ProgrammeSidebar track={track} courses={allCourses} current={course} lessonId={lesson.id} completed={completedLessons} />
  ) : (
    <LessonSidebar course={course} currentLessonId={lesson.id} completed={completedLessons} />
  );

  return (
    <>
      <EnrolDialog course={course} open={asking} onClose={() => setAsking(false)} onConfirm={confirmEnrol} />
      {notEnrolled && (
        <div className="border-b border-brass/30 bg-brass-pale/40">
          <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="text-[0.9375rem]">You are reading without being enrolled. Enrol to save your progress and earn badges.</p>
            <Button onClick={() => setAsking(true)}>Enrol in this course</Button>
          </div>
        </div>
      )}
    <div className={`container-page grid gap-8 py-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:py-10 ${shell?.focus ? "" : "xl:grid-cols-[16rem_minmax(0,1fr)_13rem]"}`}>
      {/* Curriculum */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1">
          {track ? (
            <Link to={`/classroom/${track.slug}`} className="mb-3 block px-2.5 hover:text-brass-dark">
              <span className="block text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-brass-dark">Your classroom</span>
              <span className="mt-0.5 block font-serif text-[1.1rem] leading-snug">{track.programmeName ?? track.title}</span>
            </Link>
          ) : (
            <Link to={`/courses/${course.slug}`} className="mb-3 block px-2.5 font-serif text-[1.1rem] leading-snug hover:text-brass-dark">
              {course.title}
            </Link>
          )}
          {sidebar}
        </div>
      </aside>

      <article className="min-w-0">
        <div className="mb-6 flex items-center justify-between gap-3 lg:hidden">
          <button type="button" onClick={() => setDrawer(true)} className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-paper px-3 py-2 text-[0.875rem] font-medium">
            <ListTree aria-hidden className="h-4 w-4" /> Course contents
          </button>
          <span className="text-[0.8125rem] text-muted">
            Lesson {index + 1} of {lessons.length}
          </span>
        </div>
        <CurriculumDrawer open={drawer} onClose={() => setDrawer(false)}>
          {sidebar}
        </CurriculumDrawer>

        <header className="border-b border-line pb-8">
          {track && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Link to={`/classroom/${track.slug}/courses`} className="inline-flex items-center gap-1.5 text-[0.8125rem] text-muted hover:text-ink">
                <ArrowLeft aria-hidden className="h-3.5 w-3.5" /> All courses
              </Link>
              {shell && !shell.focus && (
                <button type="button" onClick={() => shell.setFocus(true)} className="hidden items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1 text-[0.8125rem] font-medium hover:bg-sand lg:inline-flex">
                  <Maximize2 aria-hidden className="h-3.5 w-3.5" /> Focus
                </button>
              )}
            </div>
          )}
          <p className="kicker">
            Module {moduleNumber} · {course.title}
          </p>
          <h1 className="mt-3 font-serif text-[2.3rem] leading-[1.08] tracking-[-0.015em] sm:text-[2.9rem]">{lesson.title}</h1>
          {lesson.summary && <p className="mt-3 max-w-2xl text-[1.0625rem] text-muted">{lesson.summary}</p>}
          <p className="mt-4 flex items-center gap-4 text-[0.8125rem] text-muted">
            <span className="flex items-center gap-1.5">
              <Clock aria-hidden className="h-3.5 w-3.5" /> About {lesson.minutes} minutes
            </span>
            {done && (
              <span className="flex items-center gap-1.5 font-semibold text-success">
                <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> Completed
              </span>
            )}
            {!inClassroom && learner.enrollment && (
              <Link to={`/classroom/discussions?course=${course.slug}`} className="flex items-center gap-1.5 font-semibold text-brass-dark hover:text-ink">
                <MessagesSquare aria-hidden className="h-3.5 w-3.5" /> Ask the class
              </Link>
            )}
          </p>
          {hasNotebook(lesson.body) && (
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.875rem] text-muted">
              <a
                href={colabUrl(course.id, lesson.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-paper px-3 py-1.5 font-semibold text-ink hover:border-brass"
              >
                <ExternalLink aria-hidden className="h-4 w-4 text-brass-dark" /> Open in Colab
              </a>
              <span>Every example as a notebook you can run, edit and save to your Google Drive.</span>
            </p>
          )}
          {!inClassroom && !learner.signedIn && !learner.loading && (
            <p className="mt-5 rounded-lg border border-brass/40 bg-brass-pale/35 px-4 py-3 text-[0.9rem]">
              You can read and practise without an account.{" "}
              <Link to={`/sign-up?next=${encodeURIComponent(`/learn/${course.slug}/${lesson.slug}`)}`} className="font-semibold text-brass-dark underline underline-offset-2">
                Create a free account
              </Link>{" "}
              to save your progress and earn your badges.
            </p>
          )}
          {!inClassroom && learner.wasReset && (
            <p className="mt-5 rounded-lg border border-line-strong bg-sand px-4 py-3 text-[0.9rem]">
              It's been more than {RESET_AFTER_DAYS} days since you last worked on this course, so it has started over. Any badges you earned are still yours.
            </p>
          )}
        </header>

        <LessonVideoSection lessonId={lesson.id} />

        <div className="max-w-[46rem] pt-8">
          <LessonContent body={lesson.body} completedExercises={completedExercises} onExerciseSolved={onExerciseSolved} lessonKey={lesson.id} />
        </div>

        {badgeModule && (
          <section aria-labelledby="module-check" className="mt-14 max-w-[46rem] rounded-2xl border border-line-strong bg-paper p-6">
            {badgeEarned ? (
              <>
                <p id="module-check" className="flex items-center gap-2 font-semibold text-success">
                  <CheckCircle2 aria-hidden className="h-5 w-5" /> Module completed · Badge earned: {badgeModule.badge}
                </p>
                <p className="mt-2 text-[0.9375rem] text-muted">{next ? "On to the next module." : "Every module done. The final assessment is next."}</p>
                <ButtonLink to={nextUrl} className="mt-4">
                  {next ? "Next module" : "Final assessment"} <ArrowRight aria-hidden className="h-4 w-4" />
                </ButtonLink>
              </>
            ) : (
              <>
                <p className="kicker">Earn your badge</p>
                <h2 id="module-check" className="mt-2 font-serif text-[1.5rem] leading-tight">
                  Take the module check
                </h2>
                <p className="mt-2 text-[0.9375rem] text-muted">
                  Questions on this module. Pass and you earn the <strong className="font-semibold text-ink">{badgeModule.badge}</strong> badge{inClassroom ? "" : ", free"}.
                </p>
                {!learner.signedIn ? (
                  <ButtonLink to={`/sign-up?next=${encodeURIComponent(checkUrl)}`} className="mt-4">
                    <Award aria-hidden className="h-4 w-4" /> Create a free account to earn the badge
                  </ButtonLink>
                ) : tasksLeft > 0 ? (
                  <p className="mt-4 flex items-start gap-2 rounded-lg border border-line-strong bg-sand px-4 py-3 text-[0.9375rem]">
                    <Lock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brass-dark" />
                    <span>Complete {tasksLeft === 1 ? "the last task" : `the ${tasksLeft} tasks`} in this module to unlock the check. The badge says you can do this, so you do it first.</span>
                  </p>
                ) : (
                  <ButtonLink to={checkUrl} className="mt-4">
                    <Award aria-hidden className="h-4 w-4" /> Take the module check
                  </ButtonLink>
                )}
              </>
            )}
          </section>
        )}

        <footer className="mt-14 max-w-[46rem] border-t border-line pt-8">
          <div aria-live="polite">
            {message && <p className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-[0.9rem]">{message}</p>}
            {learner.signedIn && !done && requiredLeft > 0 && (
              <p className="mb-4 text-[0.875rem] text-muted">
                {requiredLeft} required exercise{requiredLeft === 1 ? "" : "s"} left in this lesson. You can mark the lesson complete now; the exercises still count towards the certificate.
              </p>
            )}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            {prev ? (
              <ButtonLink to={url(prev.slug)} variant="ghost">
                <ArrowLeft aria-hidden className="h-4 w-4" /> Previous lesson
              </ButtonLink>
            ) : (
              <span />
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              {badgeModule ? null : learner.signedIn ? (
                <Button variant={done ? "secondary" : "primary"} onClick={() => void toggleComplete()} loading={saving}>
                  {done ? (
                    <>
                      <CheckCircle2 aria-hidden className="h-4 w-4 text-success" /> Completed
                    </>
                  ) : (
                    "Mark complete"
                  )}
                </Button>
              ) : (
                <ButtonLink to={`/sign-in?next=${encodeURIComponent(url(lesson.slug))}`} variant="secondary">
                  Sign in to track progress
                </ButtonLink>
              )}
              {next ? (
                <ButtonLink to={url(next.slug)} variant={done && !badgeModule ? "primary" : "secondary"}>
                  {badgeModule ? "Next module" : "Next lesson"} <ArrowRight aria-hidden className="h-4 w-4" />
                </ButtonLink>
              ) : (
                <ButtonLink to={`/courses/${course.slug}/assessment`} variant={done && !badgeModule ? "primary" : "secondary"}>
                  Final assessment <ArrowRight aria-hidden className="h-4 w-4" />
                </ButtonLink>
              )}
            </div>
          </div>
        </footer>
      </article>

      {/* On this page + progress */}
      <aside className={shell?.focus ? "hidden" : "hidden xl:block"}>
        <div className="sticky top-24 space-y-8">
          {learner.signedIn && <ProgressBar value={percent} label="Course progress" />}
          <nav aria-label="On this page">
            <p className="mb-2 text-[0.8125rem] font-semibold text-muted">On this page</p>
            <ul className="space-y-1.5 border-l border-line">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ml-px block border-l border-transparent pl-3 text-[0.8125rem] text-muted hover:border-brass hover:text-ink">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </aside>
    </div>
    </>
  );
}
