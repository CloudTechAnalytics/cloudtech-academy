import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, CalendarDays, CheckCircle2, Circle, Clock, ExternalLink, FileText, Lock, MessageCircle, PlayCircle, Video } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { PageLoading, useAuth } from "@/lib/auth";
import { getBackend, type CampaignRoom, type RoomDay } from "@/lib/backend";
import { REG_STATUSES, dateRange, formatDay, lagosToday } from "@/lib/campaigns";
import { whatsappLink } from "@/lib/site";
import { Alert } from "@/components/Form";
import { Button, ButtonLink, buttonClass } from "@/components/Button";

/** /challenges/:slug/room — where confirmed participants follow the challenge day by day. */

function DayCard({ d, today, onToggle, busy }: { d: RoomDay; today: boolean; onToggle: () => void; busy: boolean }) {
  const [open, setOpen] = useState(today);
  const tasks = (d.tasks ?? "").split("\n").map((t) => t.trim()).filter(Boolean);
  return (
    <li id={`day-${d.dayNumber}`} className={`scroll-mt-24 rounded-2xl border bg-paper ${today ? "border-brass shadow-[0_10px_30px_-18px_rgba(179,138,62,0.6)]" : "border-line"}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 p-4 text-left sm:p-5">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl font-serif text-[1.25rem] ${
            d.done ? "bg-success-bg text-success" : d.unlocked ? "bg-brass text-night" : "bg-sand text-muted"
          }`}
        >
          {d.done ? <CheckCircle2 aria-hidden className="h-6 w-6" /> : d.dayNumber}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.75rem] font-semibold uppercase tracking-wide text-muted">
            Day {d.dayNumber}
            {d.date ? ` · ${formatDay(d.date)}` : ""}
            {today && <span className="ml-2 rounded-full bg-brass-pale px-2 py-0.5 text-brass-deeper">Today</span>}
          </span>
          <span className="mt-0.5 block font-serif text-[1.2rem] leading-snug">{d.title}</span>
        </span>
        {!d.unlocked && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[0.8125rem] text-muted">
            <Lock aria-hidden className="h-4 w-4" /> <span className="hidden sm:inline">Opens soon</span>
          </span>
        )}
      </button>
      {open && (
        <div className="space-y-4 border-t border-line p-4 sm:p-5">
          {d.summary && <p className="leading-relaxed text-ink/85">{d.summary}</p>}
          {!d.unlocked ? (
            <p className="flex items-center gap-2 text-[0.9375rem] text-muted">
              <Lock aria-hidden className="h-4 w-4" /> The tasks and links for this day appear when your instructor opens it.
            </p>
          ) : (
            <>
              {(d.sessionUrl || d.recordingUrl) && (
                <div className="flex flex-wrap gap-2">
                  {d.sessionUrl && (
                    <a href={d.sessionUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}>
                      <Video aria-hidden className="h-4 w-4" /> Join the live class
                    </a>
                  )}
                  {d.recordingUrl && (
                    <a href={d.recordingUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
                      <PlayCircle aria-hidden className="h-4 w-4" /> Watch the recording
                    </a>
                  )}
                </div>
              )}
              {tasks.length > 0 && (
                <div>
                  <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">Today's tasks</h3>
                  <ol className="mt-2 space-y-2">
                    {tasks.map((t, i) => (
                      <li key={`${i}${t}`} className="flex gap-3">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brass-pale text-[0.75rem] font-bold text-brass-dark">{i + 1}</span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {d.resources.length > 0 && (
                <div>
                  <h3 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">Resources</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {d.resources.map((r) => (
                      <li key={r.url}>
                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[0.875rem] font-semibold hover:border-ink/40">
                          <FileText aria-hidden className="h-4 w-4 text-brass-dark" /> {r.label} <ExternalLink aria-hidden className="h-3.5 w-3.5 text-muted" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Button variant={d.done ? "secondary" : "primary"} onClick={onToggle} loading={busy}>
                {d.done ? (
                  <>
                    <CheckCircle2 aria-hidden className="h-4 w-4" /> Done · undo
                  </>
                ) : (
                  <>
                    <Circle aria-hidden className="h-4 w-4" /> Mark day {d.dayNumber} complete
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export default function ChallengeRoom() {
  const { slug = "" } = useParams();
  const auth = useAuth();
  useSeo({ title: "Challenge room | CloudTech Academy", description: "Your day-by-day challenge plan, live classes and progress.", noindex: true });
  const [room, setRoom] = useState<CampaignRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyDay, setBusyDay] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRoom(await (await getBackend()).getCampaignRoom(slug));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open the challenge room.");
    }
  }, [slug]);
  useEffect(() => {
    if (auth.status === "signed-in") void load();
  }, [auth.status, load]);

  if (auth.status === "loading") return <PageLoading />;
  if (auth.status === "signed-out") {
    const next = encodeURIComponent(`/challenges/${slug}/room`);
    return (
      <div className="container-page max-w-xl py-20 text-center">
        <h1 className="font-serif text-[2.2rem] leading-tight">Your challenge room</h1>
        <p className="mt-3 text-muted">
          Sign in with the email you registered with. New to CloudTech Academy? Create your free account with that same email and the room opens straight away.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <ButtonLink to={`/sign-in?next=${next}`}>Sign in</ButtonLink>
          <ButtonLink to={`/sign-up?next=${next}`} variant="secondary">
            Create free account
          </ButtonLink>
        </div>
      </div>
    );
  }
  if (error)
    return (
      <div className="container-page max-w-xl py-20">
        <Alert tone="error">{error}</Alert>
        <Link to="/challenges" className="mt-4 inline-block font-semibold text-brass-dark">
          ← Challenges
        </Link>
      </div>
    );
  if (!room) return <PageLoading />;

  const c = room.campaign;
  const whatsapp = c.whatsappUrl ?? whatsappLink(`Hello, I have a question about ${c.title}.`);

  if (room.access !== "open")
    return (
      <div className="container-page max-w-xl py-20 text-center">
        <h1 className="font-serif text-[2.2rem] leading-tight">{c.title}</h1>
        {room.access === "pending" && room.status ? (
          <>
            <p className="mt-4">
              <span className={`inline-block rounded-full px-3 py-1 text-[0.875rem] font-semibold ${REG_STATUSES[room.status].cls}`}>{REG_STATUSES[room.status].label}</span>
            </p>
            <p className="mt-3 text-muted">The room opens as soon as we verify your payment. {REG_STATUSES[room.status].note}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <ButtonLink to={`/challenges/${c.slug}/status?ref=${encodeURIComponent(room.reference ?? "")}`}>See payment details</ButtonLink>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
                <MessageCircle aria-hidden className="h-4 w-4" /> WhatsApp us
              </a>
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-muted">
              We couldn't find a registration for this challenge with {auth.user.email}. If you registered with a different email, sign in with that one, or register now.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <ButtonLink to={`/challenges/${c.slug}#register`}>Register</ButtonLink>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
                <MessageCircle aria-hidden className="h-4 w-4" /> WhatsApp us
              </a>
            </div>
          </>
        )}
      </div>
    );

  const total = room.days.length;
  const done = room.days.filter((d) => d.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const todayIso = lagosToday();
  const todayDay = room.days.find((d) => d.date === todayIso);
  const nextClass = room.days.find((d) => d.unlocked && d.sessionUrl && (!d.date || d.date >= todayIso));
  const started = !c.startsOn || c.startsOn <= todayIso;

  const toggle = async (d: RoomDay) => {
    setBusyDay(d.id);
    try {
      await (await getBackend()).setCampaignDayDone(d.id, !d.done);
      setRoom((r) => (r ? { ...r, days: r.days.map((x) => (x.id === d.id ? { ...x, done: !d.done } : x)) } : r));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save that.");
    }
    setBusyDay(null);
  };

  return (
    <>
      <section className="relative overflow-hidden bg-night text-cream">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(40rem 22rem at 90% 0%, rgba(201,164,92,0.18), transparent 60%)" }} />
        <div className="container-page relative py-10 sm:py-14">
          <Link to={`/challenges/${c.slug}`} className="inline-flex items-center gap-1.5 text-[0.875rem] text-cream/60 hover:text-cream">
            <ArrowLeft aria-hidden className="h-4 w-4" /> About this challenge
          </Link>
          <p className="mt-5 text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-brass-light">Your challenge room</p>
          <h1 className="mt-2 font-serif text-[2.2rem] leading-tight sm:text-[2.8rem]">{c.title}</h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] text-cream/80">
            {dateRange(c) && (
              <span className="inline-flex items-center gap-2">
                <CalendarDays aria-hidden className="h-4 w-4 text-brass-light" /> {dateRange(c)}
              </span>
            )}
            {c.sessionTime && (
              <span className="inline-flex items-center gap-2">
                <Clock aria-hidden className="h-4 w-4 text-brass-light" /> {c.sessionTime}
              </span>
            )}
            {room.reference && <span className="font-mono text-cream/60">{room.reference}</span>}
          </div>
          {total > 0 && (
            <div className="mt-6 max-w-md">
              <div className="h-2 rounded-full bg-cream/15">
                <div className="h-2 rounded-full bg-brass transition-all" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1.5 text-[0.8125rem] text-cream/70">
                {done} of {total} days complete · {pct}%
              </p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {nextClass && (
              <a href={nextClass.sessionUrl!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-brass px-5 py-3 font-semibold text-night hover:bg-brass-pale">
                <Video aria-hidden className="h-4 w-4" /> Join {nextClass.date === todayIso ? "today's" : `day ${nextClass.dayNumber}'s`} class
              </a>
            )}
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-cream/25 px-5 py-3 font-semibold text-cream hover:bg-cream/10">
              <MessageCircle aria-hidden className="h-4 w-4" /> Participants' WhatsApp
            </a>
          </div>
        </div>
      </section>

      <section className="container-page py-10 sm:py-12">
        {!started && c.startsOn && (
          <div className="mb-6">
            <Alert>
              You're in. The challenge starts on {formatDay(c.startsOn)}. Each day opens here when it begins: join the WhatsApp group so you don't miss the first class.
            </Alert>
          </div>
        )}
        {error && (
          <div className="mb-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}
        {total ? (
          <ol className="space-y-3">
            {room.days.map((d) => (
              <DayCard key={d.id} d={d} today={d === todayDay} busy={busyDay === d.id} onToggle={() => void toggle(d)} />
            ))}
          </ol>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-strong p-10 text-center">
            <p className="font-serif text-[1.3rem]">The day-by-day plan is on its way</p>
            <p className="mt-1 text-muted">Your instructor is preparing it. You'll find each day's tasks, class link and recordings here.</p>
          </div>
        )}
      </section>
    </>
  );
}
