import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { ArrowRight, CalendarDays, CalendarPlus, Check, Clock, Globe, Laptop, MessageCircle, Mic, Share2, Sparkles, Users, Video } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { useCommunity } from "@/lib/community";
import { getBackend, type AcademyEvent } from "@/lib/backend";
import { eventDateLabel, eventPhase, eventTimeLabel, googleCalendarUrl, registrationState, spotsLeft, upcomingEvents } from "@/lib/events";
import { SITE, whatsappLink } from "@/lib/site";
import { track } from "@/lib/tracking";
import { AcademyLogo } from "@/components/Logo";
import { Alert, TextField } from "@/components/Form";
import { Button, ButtonLink, buttonClass } from "@/components/Button";
import { Countdown } from "@/components/Countdown";
import { Tracking } from "@/components/Tracking";

/**
 * /live: the landing page for the free live class that ads and posts send people to. It shows the next class (or
 * /live/<event-slug> for a particular one) with a countdown and a three-field sign-up, then sends people to the class
 * WhatsApp group. It runs on the Events system: an admin creates the class as an event that needs registration.
 * No site navigation, so the page has one job.
 */

const PREFERRED = ["masterclass", "webinar", "workshop", "training", "practical_session", "bootcamp"];

/** The class this page is about: the featured one first, then the soonest class-like event taking sign-ups. */
function pickClass(events: AcademyEvent[]) {
  const soon = upcomingEvents(events).filter((e) => e.status !== "draft" && registrationState(e) !== "cancelled");
  const score = (e: AcademyEvent) => (e.isFeatured ? 0 : 2) + (PREFERRED.includes(e.eventType) ? 0 : 1);
  return [...soon].sort((a, b) => score(a) - score(b) || a.startDatetime.localeCompare(b.startDatetime))[0] ?? null;
}

const minutes = (e: AcademyEvent) => (e.endDatetime ? Math.round((new Date(e.endDatetime).getTime() - new Date(e.startDatetime).getTime()) / 60000) : null);
const lengthLabel = (m: number | null) => (m === null ? null : m < 90 ? `${m} minutes` : `${Math.round((m / 60) * 2) / 2} hours`);

const AUDIENCE = [
  { title: "Students and graduates", text: "Learn a skill employers ask for, and leave with something you can show." },
  { title: "Working professionals", text: "Get faster at the work you already do, or start moving into tech." },
  { title: "Business owners", text: "See how data and AI can save you hours every week." },
];

const FAQ = [
  ["Is it really free?", "Yes. The live class is free. You only need to save your seat so we can send you the link."],
  ["Do I need experience?", "No. The class starts from the basics and builds up step by step."],
  ["What do I need?", "A laptop or a phone with a good internet connection. A laptop is best if you want to follow along."],
  ["How do I get the link?", "Right after you sign up, join the class WhatsApp group. The link and reminders are posted there, and on this page."],
] as const;

function SignUp({ event, onDone }: { event: AcademyEvent; onDone: (email: string) => void }) {
  const auth = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"fullName" | "email" | "phone", string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const left = spotsLeft(event);

  useEffect(() => {
    if (auth.status === "signed-in") {
      setFullName((n) => n || auth.user.fullName);
      setEmail((m) => m || auth.user.email);
    }
  }, [auth]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    if (fullName.trim().length < 2) er.fullName = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) er.email = "Enter a valid email address.";
    if (!/^[0-9+()\-\s]{7,20}$/.test(phone.trim())) er.phone = "Enter your WhatsApp number, e.g. 0803 000 0000.";
    setErrors(er);
    setError(null);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const b = await getBackend();
      await b.registerForEvent(event.id, { fullName: fullName.trim(), email: email.trim(), phone: phone.trim() });
      track("class_signup", { item: event.title });
      onDone(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your seat. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
      <TextField label="Your name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} error={errors.fullName} />
      <TextField label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
      <TextField
        label="WhatsApp number"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder="0803 000 0000"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={errors.phone}
        hint="For the class link and a reminder. Add your country code outside Nigeria."
      />
      <div aria-live="polite">{error && <Alert tone="error">{error}</Alert>}</div>
      <Button type="submit" loading={busy} className="w-full !min-h-12 text-[1rem]">
        Save my free seat
      </Button>
      <p className="text-center text-[0.8125rem] text-muted">
        Free · No account needed{left !== null && left > 0 && left <= 50 ? ` · ${left} seats left` : ""}
      </p>
    </form>
  );
}

function Done({ event, email }: { event: AcademyEvent; email: string }) {
  const { community } = useCommunity();
  const [link, setLink] = useState<string | null>(event.meetingUrl);
  useEffect(() => {
    void getBackend()
      .then((b) => b.revealEventLink(event.id, email))
      .then((l) => l && setLink(l))
      .catch(() => undefined);
  }, [event.id, email]);
  const group = event.whatsappUrl ?? community?.whatsappUrl ?? null;
  const page = `${SITE.url}/live/${event.slug}`;
  const shareText = `I just saved my seat for a free live class: "${event.title}" on ${eventDateLabel(event)}. Join me: ${page}`;

  return (
    <div className="space-y-5" aria-live="polite">
      <p className="flex items-start gap-3 rounded-xl border border-success/40 bg-success-bg px-4 py-3">
        <Check aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        <span>
          <strong className="block">Your seat is saved.</strong>
          <span className="text-[0.9375rem] text-ink/80">
            {eventDateLabel(event)}, {eventTimeLabel(event)}.
          </span>
        </span>
      </p>
      <div>
        <p className="text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-brass-dark">Next step</p>
        {group ? (
          <>
            <p className="mt-1 text-[0.9375rem] text-ink/85">Join the class WhatsApp group. The link and reminders are posted there.</p>
            <a href={group} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "mt-3 w-full !min-h-12 text-[1rem]")}>
              <MessageCircle aria-hidden className="h-5 w-5" /> Join the WhatsApp group
            </a>
          </>
        ) : (
          <>
            <p className="mt-1 text-[0.9375rem] text-ink/85">Message us on WhatsApp so we can send you the link and a reminder.</p>
            <a
              href={whatsappLink(`Hi CloudTech Academy, I just signed up for "${event.title}" (${email}). Please send me the class link.`)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("primary", "mt-3 w-full !min-h-12 text-[1rem]")}
            >
              <MessageCircle aria-hidden className="h-5 w-5" /> Message us on WhatsApp
            </a>
          </>
        )}
      </div>
      {link && eventPhase(event) !== "past" && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("secondary", "w-full")}
          onClick={() => void getBackend().then((b) => b.eventCheckIn(event.id, email))}
        >
          <Video aria-hidden className="h-4 w-4" /> Class link
        </a>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4">
        <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-brass-dark">
          <CalendarPlus aria-hidden className="h-4 w-4" /> Add to calendar
        </a>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-brass-dark"
        >
          <Share2 aria-hidden className="h-4 w-4" /> Invite a friend
        </a>
      </div>
    </div>
  );
}

function Closed({ event }: { event: AcademyEvent }) {
  const state = registrationState(event);
  const { community } = useCommunity();
  const text =
    state === "full"
      ? "This class is full."
      : state === "closed"
        ? "Sign-ups for this class have closed."
        : state === "ended"
          ? "This class has ended."
          : state === "cancelled"
            ? "This class was cancelled."
            : null;
  return (
    <div className="space-y-4">
      {text && <p className="rounded-xl border border-line-strong bg-sand px-4 py-3 text-[0.9375rem]">{text} Get told about the next one on WhatsApp.</p>}
      {state === "not_required" && event.meetingUrl && (
        <a href={event.meetingUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "w-full !min-h-12")}>
          <Video aria-hidden className="h-5 w-5" /> Join the class
        </a>
      )}
      {state === "external" && event.registrationUrl && (
        <a href={event.registrationUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "w-full !min-h-12")}>
          Save my free seat <ArrowRight aria-hidden className="h-4 w-4" />
        </a>
      )}
      <a
        href={community?.whatsappUrl ?? whatsappLink("Hi CloudTech Academy, please let me know when the next free live class is.")}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass(state === "not_required" || state === "external" ? "secondary" : "primary", "w-full")}
      >
        <MessageCircle aria-hidden className="h-4 w-4" /> {community ? "Join our WhatsApp community" : "Tell me about the next class"}
      </a>
    </div>
  );
}

/** Nothing scheduled: keep the visitor with a way to hear about the next class, and a free course to start now. */
function NoClass() {
  const { community } = useCommunity();
  return (
    <section className="bg-night text-cream">
      <div className="container-page max-w-3xl py-20 text-center sm:py-28">
        <p className="text-[0.8125rem] font-semibold uppercase tracking-[0.2em] text-brass-light">Free live classes</p>
        <h1 className="mt-4 font-serif text-[2.4rem] leading-[1.05] sm:text-[3.4rem]">The next free class is being scheduled</h1>
        <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-cream/75">
          Every class is live, practical and free. Get the date first on WhatsApp, and start a free course while you wait.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a
            href={community?.whatsappUrl ?? whatsappLink("Hi CloudTech Academy, please tell me when the next free live class is.")}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass("primary", "!min-h-12 px-7 text-[1rem]")}
          >
            <MessageCircle aria-hidden className="h-5 w-5" /> Get the date on WhatsApp
          </a>
          <ButtonLink to="/courses" variant="secondary">
            Browse free courses
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export default function Live() {
  const { slug } = useParams();
  const [events, setEvents] = useState<AcademyEvent[] | null>(null);
  const [doneEmail, setDoneEmail] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getBackend()
      .then((b) => b.listEvents())
      .then((list) => alive && setEvents(list))
      .catch(() => alive && setEvents([]));
    return () => {
      alive = false;
    };
  }, []);

  const event = useMemo(() => (events ? (slug ? (events.find((e) => e.slug === slug) ?? null) : pickClass(events)) : null), [events, slug]);
  useSeo({
    title: event ? `Free live class: ${event.title} | CloudTech Academy` : "Free live class | CloudTech Academy",
    description: event?.shortDescription ?? "A free, practical live class from CloudTech Academy. Save your seat in under a minute.",
    image: event?.coverImage ?? undefined,
  });

  const state = event ? registrationState(event) : null;
  const canSignUp = state === "open" && !doneEmail;
  const length = event ? lengthLabel(minutes(event)) : null;

  const header = (
    <header className="border-b border-cream/10 bg-night">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" aria-label="CloudTech Academy home">
          <AcademyLogo size="sm" light />
        </Link>
        {canSignUp && (
          <a href="#seat" className="hidden rounded-lg bg-brass-button px-4 py-2 text-[0.875rem] font-semibold text-on-brass sm:inline-flex">
            Save my free seat
          </a>
        )}
      </div>
    </header>
  );

  if (events === null)
    return (
      <div className="min-h-screen bg-night">
        {header}
        <div className="container-page py-24 text-center text-cream/60">Loading the next class…</div>
        <Tracking />
      </div>
    );

  if (!event)
    return (
      <div className="flex min-h-screen flex-col bg-ivory">
        {header}
        <main className="flex-1">
          <NoClass />
        </main>
        <Tracking />
      </div>
    );

  const panel = (
    <div id="seat" className="scroll-mt-24 rounded-2xl border border-line-strong bg-paper p-6 text-ink shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] sm:p-7">
      {doneEmail ? (
        <Done event={event} email={doneEmail} />
      ) : (
        <>
          <p className="font-serif text-[1.6rem] leading-tight">{state === "open" ? "Save your free seat" : "About this class"}</p>
          <p className="mt-1 mb-5 text-[0.9375rem] text-muted">
            {eventDateLabel(event)} · {eventTimeLabel(event)}
          </p>
          {state === "open" ? <SignUp event={event} onDone={setDoneEmail} /> : <Closed event={event} />}
        </>
      )}
    </div>
  );

  const facts = [
    { icon: CalendarDays, label: eventDateLabel(event) },
    { icon: Clock, label: eventTimeLabel(event) },
    { icon: Globe, label: event.format === "online" ? "Live online" : event.format === "physical" ? (event.venue ?? "In person") : "Online and in person" },
    ...(length ? [{ icon: Sparkles, label: `${length}, free` }] : [{ icon: Sparkles, label: "Free" }]),
  ];

  return (
    <div className="min-h-screen bg-ivory">
      {header}
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-night text-cream">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_500px_at_85%_-10%,rgba(201,164,92,0.22),transparent_70%)]" />
          <div className="container-page relative grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start lg:gap-14 lg:py-20 xl:grid-cols-[minmax(0,1fr)_28rem]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-brass/40 bg-brass/10 px-3 py-1 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-brass-light">
                <span className="h-1.5 w-1.5 rounded-full bg-brass-light" aria-hidden /> Free live class
              </p>
              <h1 className="mt-5 font-serif text-[2.3rem] leading-[1.04] tracking-[-0.015em] sm:text-[3.4rem] xl:text-[3.9rem]">{event.title}</h1>
              {event.shortDescription && <p className="mt-5 max-w-2xl text-[1.0625rem] leading-relaxed text-cream/75 sm:text-[1.1875rem]">{event.shortDescription}</p>}
              <ul className="mt-7 grid gap-x-6 gap-y-2.5 text-[0.9375rem] text-cream/90 sm:grid-cols-2">
                {facts.map((f) => (
                  <li key={f.label} className="flex items-center gap-2.5">
                    <f.icon aria-hidden className="h-4 w-4 shrink-0 text-brass-light" /> {f.label}
                  </li>
                ))}
              </ul>
              {eventPhase(event) === "upcoming" && (
                <div className="mt-8">
                  <Countdown to={event.startDatetime} tone="dark" size="lg" label="Class starts in" />
                </div>
              )}
              {eventPhase(event) === "live" && (
                <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-success-bg px-3 py-1.5 text-[0.875rem] font-semibold text-success">Happening now</p>
              )}
            </div>
            {panel}
          </div>
        </section>

        {/* What you'll learn */}
        <section className="container-page grid gap-10 py-14 sm:py-20 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <p className="kicker">In this class</p>
            <h2 className="mt-3 font-serif text-[2rem] leading-tight sm:text-[2.4rem]">What you'll walk away with</h2>
            {event.learnPoints.length > 0 ? (
              <ul className="mt-6 space-y-3.5">
                {event.learnPoints.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[1.0625rem]">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brass-pale text-brass-dark">
                      <Check aria-hidden className="h-3.5 w-3.5" />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 text-[1.0625rem] leading-relaxed text-muted">A practical, hands-on session. You'll follow along live and leave with something you can use straight away.</p>
            )}
            {event.description && (
              <div className="mt-6 space-y-3 text-[1rem] leading-relaxed text-ink/80">
                {event.description.split(/\n{2,}/).map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))}
              </div>
            )}
          </div>
          <figure className="overflow-hidden rounded-2xl border border-line">
            <img
              src={event.coverImage ?? "/images/hero-learners.jpg"}
              alt={event.coverImage ? "" : "Two learners working through a lesson on a laptop with their instructor"}
              className="aspect-[4/3] w-full object-cover object-[50%_35%]"
              loading="lazy"
            />
          </figure>
        </section>

        {/* Speaker */}
        {event.speakerName && (
          <section className="border-y border-line bg-paper">
            <div className="container-page flex flex-col gap-6 py-12 sm:flex-row sm:items-center">
              {event.speakerImage ? (
                <img src={event.speakerImage} alt="" className="h-24 w-24 shrink-0 rounded-full object-cover object-top" />
              ) : (
                <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-brass-pale text-brass-dark">
                  <Mic aria-hidden className="h-8 w-8" />
                </span>
              )}
              <div>
                <p className="kicker">Your instructor</p>
                <p className="mt-1 font-serif text-[1.6rem] leading-tight">{event.speakerName}</p>
                {event.speakerTitle && <p className="mt-1 text-[1rem] text-muted">{event.speakerTitle}</p>}
              </div>
            </div>
          </section>
        )}

        {/* Who it's for */}
        <section className="container-page py-14 sm:py-20">
          <p className="kicker">Who it's for</p>
          <h2 className="mt-3 font-serif text-[2rem] leading-tight sm:text-[2.4rem]">Made for people who want to get ahead</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {AUDIENCE.map((a, i) => (
              <li key={a.title} className="rounded-2xl border border-line bg-paper p-6">
                {[<Users key="u" aria-hidden className="h-6 w-6 text-brass-dark" />, <Laptop key="l" aria-hidden className="h-6 w-6 text-brass-dark" />, <Sparkles key="s" aria-hidden className="h-6 w-6 text-brass-dark" />][i]}
                <p className="mt-4 font-semibold">{a.title}</p>
                <p className="mt-1 text-[0.9375rem] text-muted">{a.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section className="bg-sand/70">
          <div className="container-page py-14 sm:py-20">
            <h2 className="font-serif text-[2rem] leading-tight sm:text-[2.4rem]">How it works</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                ["Save your seat", "Three quick details. It's free and you don't need an account."],
                ["Join the WhatsApp group", "That's where the class link and a reminder are posted."],
                ["Show up and build", "Follow along live, ask questions, and leave with real skills."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4 rounded-2xl border border-line bg-paper p-6">
                  <span className="font-serif text-[2rem] leading-none text-brass-dark">{i + 1}</span>
                  <span>
                    <span className="block font-semibold">{t}</span>
                    <span className="mt-1 block text-[0.9375rem] text-muted">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ */}
        <section className="container-page max-w-3xl py-14 sm:py-20">
          <h2 className="font-serif text-[2rem] leading-tight sm:text-[2.4rem]">Questions</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span aria-hidden className="text-brass-dark transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing call */}
        <section className="bg-night text-cream">
          <div className="container-page flex flex-col items-start gap-6 py-14 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-serif text-[1.9rem] leading-tight sm:text-[2.2rem]">{canSignUp ? "Your seat is one minute away." : "Want to keep learning?"}</p>
              <p className="mt-2 text-cream/70">{canSignUp ? `${eventDateLabel(event)}, ${eventTimeLabel(event)}. Free.` : "Start a free course today, at your own pace."}</p>
            </div>
            {canSignUp ? (
              <a href="#seat" className={buttonClass("primary", "!min-h-12 px-7 text-[1rem]")}>
                Save my free seat <ArrowRight aria-hidden className="h-4 w-4" />
              </a>
            ) : (
              <ButtonLink to="/courses" arrow>
                Browse free courses
              </ButtonLink>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-ivory">
        <div className="container-page flex flex-col gap-2 py-6 text-[0.8125rem] text-muted sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} CloudTech Academy, part of CloudTech Analytics.</span>
          <span className="flex gap-4">
            <Link to="/courses" className="hover:text-ink">
              Free courses
            </Link>
            <Link to="/programmes" className="hover:text-ink">
              Professional programmes
            </Link>
          </span>
        </div>
      </footer>

      {/* On phones, the sign-up stays one tap away. */}
      {canSignUp && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 p-3 backdrop-blur sm:hidden">
          <a href="#seat" className={buttonClass("primary", "w-full !min-h-12 text-[1rem]")}>
            Save my free seat
          </a>
        </div>
      )}
      {canSignUp && <div aria-hidden className="h-20 sm:hidden" />}
      <Tracking />
    </div>
  );
}
