import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Laptop,
  MapPin,
  MessageCircle,
  PlayCircle,
  Target,
  Timer,
  Users,
  Wrench,
} from "lucide-react";
import { useSeo } from "@/lib/seo";
import { PageLoading, useAuth } from "@/lib/auth";
import { getBackend, type Campaign, type CampaignOutlineDay, type CampaignRegisterInput, type CampaignTicket, type ParticipantStatus, type SkillLevel } from "@/lib/backend";
import {
  CAMPAIGN_CATEGORIES,
  DELIVERY_FORMATS,
  PARTICIPANT_STATUSES,
  REG_STATE_LABEL,
  REG_STATUSES,
  SKILL_LEVELS,
  dateRange,
  durationDays,
  earlyBirdRunning,
  formatDay,
  instantFmt,
  isFree,
  onceThisSession,
  priceLabel,
} from "@/lib/campaigns";
import { formatPrice } from "@/lib/commerce";
import { creditCampaignRegistration, initialReferralCode } from "@/lib/referral";
import { ReferralCodeField } from "@/components/ReferralCodeField";
import { SITE, whatsappLink } from "@/lib/site";
import { CampaignArt, CampaignCard, StateChip, useCampaigns } from "@/components/CampaignPromo";
import { Reveal } from "@/components/Reveal";
import { Alert, TextArea, TextField } from "@/components/Form";
import { SelectField } from "@/components/FormExtras";
import { Button, ButtonLink, buttonClass } from "@/components/Button";

/* ================================================================== the list */

export default function ChallengesList() {
  useSeo({
    title: "Challenges | CloudTech Academy",
    description: "Short, live, project-based data and business challenges from CloudTech Academy. Join a cohort, build real work and finish with something to show.",
  });
  const { campaigns, error } = useCampaigns();
  return (
    <>
      <section className="relative overflow-hidden bg-night text-cream">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(46rem 26rem at 85% 0%, rgba(201,164,92,0.16), transparent 60%)" }} />
        <div className="container-page relative py-16 sm:py-20">
          <p className="text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-brass-light">CloudTech Academy</p>
          <h1 className="mt-4 max-w-3xl font-serif text-[2.6rem] leading-[1.05] tracking-[-0.02em] sm:text-[3.4rem]">Challenges</h1>
          <p className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-cream/75">
            Short, live, project-based programmes. Learn with a cohort, build something real, and finish with work you can show an employer.
          </p>
        </div>
      </section>
      <section className="container-page py-12 sm:py-16">
        {error && <Alert tone="error">{error}</Alert>}
        {!campaigns ? (
          <PageLoading />
        ) : campaigns.length ? (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {campaigns.map((c, i) => (
              <Reveal as="li" key={c.id} delay={(i % 3) * 60}>
                <CampaignCard c={c} place="list" />
              </Reveal>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-strong p-10 text-center">
            <p className="font-serif text-[1.4rem]">No challenges are open right now.</p>
            <p className="mt-2 text-muted">New ones are announced on our WhatsApp community and here. Meanwhile, start a free course.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/courses" arrow>
                Browse free courses
              </ButtonLink>
              <a href={whatsappLink("Hello, I'd like to hear about the next CloudTech Academy challenge.")} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
                <MessageCircle aria-hidden className="h-4 w-4" /> Ask on WhatsApp
              </a>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

/* ================================================================== the landing page */

const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** A YouTube or Vimeo link as an embeddable address; null for anything else. */
function embedUrl(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

function Section({ id, kicker, title, children, tone = "plain" }: { id: string; kicker: string; title: string; children: ReactNode; tone?: "plain" | "paper" }) {
  return (
    <section aria-labelledby={id} className={`py-14 sm:py-20 ${tone === "paper" ? "border-y border-line bg-paper" : ""}`}>
      <div className="container-page">
        <Reveal>
          <p className="text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-brass-dark">{kicker}</p>
          <h2 id={id} className="mt-3 max-w-3xl font-serif text-[1.9rem] leading-tight sm:text-[2.4rem]">
            {title}
          </h2>
        </Reveal>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function PointList({ items, icon: Icon = Check }: { items: string[]; icon?: typeof Check }) {
  return (
    <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map((p, i) => (
        <Reveal as="li" key={p} delay={(i % 4) * 50} className="flex gap-3">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brass-pale text-brass-dark">
            <Icon aria-hidden className="h-4 w-4" />
          </span>
          <span className="text-[1rem] leading-relaxed">{p}</span>
        </Reveal>
      ))}
    </ul>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brass-pale/70 text-brass-dark">
        <Icon aria-hidden className="h-4 w-4" />
      </span>
      <div>
        <dt className="text-[0.8125rem] text-muted">{label}</dt>
        <dd className="font-medium">{children}</dd>
      </div>
    </div>
  );
}

export function ChallengeDetail() {
  const { slug = "" } = useParams();
  const auth = useAuth();
  const [c, setC] = useState<Campaign | null | undefined>(undefined);
  const [outline, setOutline] = useState<CampaignOutlineDay[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setC(undefined);
    void getBackend()
      .then((b) => b.getCampaign(slug))
      .then(setC)
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Couldn't load this challenge.");
        setC(null);
      });
    void getBackend()
      .then((b) => b.getCampaignOutline(slug))
      .then(setOutline)
      .catch(() => setOutline([]));
    // An admin seeing a draft gets it; signing in can reveal a students-only campaign.
  }, [slug, auth.status]);

  useEffect(() => {
    if (c?.status === "published" && onceThisSession(`cta:view:${c.id}`)) void getBackend().then((b) => b.trackCampaign(c.id, "view"));
  }, [c]);

  // A referral link ends in #register: once the page has loaded, go straight to the form.
  useEffect(() => {
    if (c && window.location.hash === "#register") requestAnimationFrame(() => document.getElementById("register")?.scrollIntoView({ block: "start" }));
  }, [c]);

  const description = c?.shortDescription || c?.headline || "A live, project-based challenge from CloudTech Academy.";
  useSeo({
    title: c ? `${c.title} | CloudTech Academy` : "Challenge | CloudTech Academy",
    description,
    image: c?.coverImage ?? undefined,
    noindex: !c || c.status !== "published" || c.visibility !== "public",
    jsonLd: c
      ? {
          "@context": "https://schema.org",
          "@type": "Course",
          name: c.title,
          description,
          provider: { "@type": "Organization", name: SITE.name, sameAs: SITE.url },
          ...(c.startsOn ? { hasCourseInstance: { "@type": "CourseInstance", courseMode: c.deliveryFormat === "physical" ? "onsite" : "online", startDate: c.startsOn, ...(c.endsOn ? { endDate: c.endsOn } : {}) } } : {}),
          ...(!isFree(c) ? { offers: { "@type": "Offer", price: c.currentPrice, priceCurrency: c.currency, category: "Paid" } } : {}),
        }
      : undefined,
  });

  if (c === undefined) return <PageLoading />;
  if (!c)
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-serif text-[2rem]">Challenge not found</h1>
        <p className="mt-2 text-muted">{error ?? "It may have ended, or the link may be mistyped."}</p>
        <ButtonLink to="/challenges" arrow className="mt-6">
          See current challenges
        </ButtonLink>
      </div>
    );

  const dates = dateRange(c);
  const days = durationDays(c);
  const video = c.videoUrl ? embedUrl(c.videoUrl) : null;
  const spotsLeft = c.capacity !== null ? Math.max(0, c.capacity - c.seatsTaken) : null;
  const whatsapp = c.whatsappUrl ?? whatsappLink(`Hello, I have a question about ${c.title}.`);
  const open = c.registrationState === "open";

  return (
    <>
      {c.status !== "published" && (
        <div className="bg-brass-pale text-center text-[0.875rem] font-semibold text-brass-deeper">
          <p className="container-page flex items-center justify-center gap-2 py-2">
            <Eye aria-hidden className="h-4 w-4" /> Preview: this campaign is {c.status}. Only admins can see this page.
            <Link to="/admin/challenges" className="underline underline-offset-4">
              Back to admin
            </Link>
          </p>
        </div>
      )}

      {/* ------------------------------------------------------------ hero */}
      <section className="relative overflow-hidden bg-night text-cream">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(50rem 30rem at 85% 5%, rgba(201,164,92,0.16), transparent 60%), linear-gradient(115deg, transparent 60%, rgba(255,255,255,0.025) 60%)" }} />
        <div className="container-page relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <Reveal>
            <Link to="/challenges" className="inline-flex items-center gap-1.5 text-[0.875rem] text-cream/60 hover:text-cream">
              <ArrowLeft aria-hidden className="h-4 w-4" /> All challenges
            </Link>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-brass-light">{CAMPAIGN_CATEGORIES[c.category]}</span>
              <StateChip c={c} light />
            </div>
            <h1 className="mt-4 font-serif text-[2.5rem] leading-[1.05] tracking-[-0.02em] sm:text-[3.4rem] lg:text-[3.8rem]">{c.title}</h1>
            {c.headline && <p className="mt-4 text-[1.2rem] leading-snug text-brass-light sm:text-[1.35rem]">{c.headline}</p>}
            {c.shortDescription && <p className="mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-cream/75">{c.shortDescription}</p>}
            <dl className="mt-7 flex flex-wrap gap-x-7 gap-y-3 text-[0.9375rem] text-cream/80">
              {dates && (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Dates</dt>
                  <CalendarDays aria-hidden className="h-4 w-4 text-brass-light" />
                  <dd>{dates}</dd>
                </div>
              )}
              {c.sessionTime && (
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Live sessions</dt>
                  <Clock aria-hidden className="h-4 w-4 text-brass-light" />
                  <dd>{c.sessionTime}</dd>
                </div>
              )}
              <div className="flex items-center gap-2">
                <dt className="sr-only">Format</dt>
                <MapPin aria-hidden className="h-4 w-4 text-brass-light" />
                <dd>{DELIVERY_FORMATS[c.deliveryFormat]}</dd>
              </div>
            </dl>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href="#register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-brass px-6 py-3.5 font-semibold text-night hover:bg-brass-pale">
                {open ? "Register now" : "Registration details"} <ArrowRight aria-hidden className="h-4 w-4" />
              </a>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-cream/25 px-5 py-3.5 font-semibold text-cream hover:bg-cream/10">
                <MessageCircle aria-hidden className="h-4 w-4" /> Ask on WhatsApp
              </a>
            </div>
            <p className="mt-5 text-[0.9375rem] text-cream/70">
              <span className="font-serif text-[1.5rem] text-cream">{priceLabel(c)}</span>
              {earlyBirdRunning(c) && c.price !== null && (
                <>
                  {" "}
                  <s className="opacity-60">{formatPrice(c.price, c.currency)}</s> · early bird{c.earlyDeadline ? ` until ${instantFmt(c.earlyDeadline)}` : ""}
                </>
              )}
              {spotsLeft !== null && open && <> · {spotsLeft} {spotsLeft === 1 ? "place" : "places"} left</>}
            </p>
          </Reveal>
          <Reveal delay={120} className="min-w-0">
            <CampaignArt
              c={c}
              className={`w-full rounded-2xl border border-cream/10 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] ${c.coverImage ? "h-auto" : "aspect-[4/3] lg:aspect-[4/5]"}`}
            />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ about */}
      {(c.description || video || c.videoUrl) && (
        <Section id="about" kicker="The programme" title="What this challenge is about">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div className="max-w-2xl space-y-4 text-[1.0625rem] leading-relaxed text-ink/85">
              {c.description ? paragraphs(c.description).map((p) => <p key={p}>{p}</p>) : <p>{c.shortDescription}</p>}
            </div>
            {video ? (
              <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-night">
                <iframe src={video} title={`${c.title} video`} className="h-full w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" loading="lazy" />
              </div>
            ) : (
              c.videoUrl && (
                <a href={c.videoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 self-start rounded-2xl border border-line bg-paper p-5 font-semibold hover:border-ink/30">
                  <PlayCircle aria-hidden className="h-8 w-8 text-brass-dark" /> Watch the introduction
                </a>
              )
            )}
          </div>
        </Section>
      )}

      {/* ------------------------------------------------------------ tools */}
      {c.tools.length > 0 && (
        <section aria-labelledby="tools" className="border-y border-line bg-paper py-10">
          <div className="container-page flex flex-col gap-4 sm:flex-row sm:items-center">
            <h2 id="tools" className="flex shrink-0 items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.16em] text-muted">
              <Wrench aria-hidden className="h-4 w-4" /> Tools you'll use
            </h2>
            <ul className="flex flex-wrap gap-2.5">
              {c.tools.map((t) => (
                <li key={t} className="rounded-full border border-line-strong bg-cream/40 px-4 py-1.5 text-[0.9375rem] font-semibold">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {outline.length > 0 && (
        <Section id="plan" kicker="Day by day" title={`The ${outline.length}-day plan`}>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {outline.map((d, i) => (
              <Reveal as="li" key={d.dayNumber} delay={(i % 3) * 50} className="flex gap-4 rounded-2xl border border-line bg-paper p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brass-pale font-serif text-[1.15rem] text-brass-dark">{d.dayNumber}</span>
                <div className="min-w-0">
                  <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-muted">
                    Day {d.dayNumber}
                    {d.date ? ` · ${formatDay(d.date)}` : ""}
                  </p>
                  <p className="font-semibold leading-snug">{d.title}</p>
                  {d.summary && <p className="mt-1 text-[0.875rem] text-muted">{d.summary}</p>}
                </div>
              </Reveal>
            ))}
          </ol>
        </Section>
      )}

      {c.activities.length > 0 && (
        <Section id="activities" kicker="Hands-on" title="Projects and practical activities">
          <PointList items={c.activities} icon={Target} />
        </Section>
      )}

      {(c.outcomes.length > 0 || c.benefits.length > 0) && (
        <Section id="gain" kicker="Outcomes" title="What you'll gain" tone="paper">
          <div className="grid gap-12 lg:grid-cols-2">
            {c.outcomes.length > 0 && (
              <div>
                <h3 className="mb-5 font-serif text-[1.35rem]">You'll be able to</h3>
                <ul className="space-y-3">
                  {c.outcomes.map((o) => (
                    <li key={o} className="flex gap-3">
                      <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {c.benefits.length > 0 && (
              <div>
                <h3 className="mb-5 font-serif text-[1.35rem]">You'll leave with</h3>
                <ul className="space-y-3">
                  {c.benefits.map((o) => (
                    <li key={o} className="flex gap-3">
                      <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>
      )}

      {c.audience.length > 0 && (
        <Section id="audience" kicker="Who it's for" title="This challenge is for you if…">
          <PointList items={c.audience} icon={Users} />
        </Section>
      )}

      {/* ------------------------------------------------------------ details and fee */}
      <Section id="details" kicker="The details" title="Dates, schedule and fee" tone="paper">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <dl className="grid gap-6 rounded-2xl border border-line bg-cream/30 p-6 sm:grid-cols-2 sm:p-8">
            <Fact icon={CalendarDays} label="Dates">
              {dates ?? "To be announced"}
            </Fact>
            {days && (
              <Fact icon={Timer} label="Duration">
                {days} days
              </Fact>
            )}
            <Fact icon={Clock} label="Live sessions">
              {c.sessionTime ?? "Shared with participants"}
            </Fact>
            <Fact icon={MapPin} label="Format">
              {DELIVERY_FORMATS[c.deliveryFormat]}
              {c.location && c.deliveryFormat !== "online" ? ` · ${c.location}` : ""}
            </Fact>
            <Fact icon={Check} label="Registration">
              {REG_STATE_LABEL[c.registrationState]}
              {c.registrationState === "not_open" && c.registrationOpens ? ` · opens ${instantFmt(c.registrationOpens)}` : ""}
              {open && c.registrationCloses ? ` · closes ${instantFmt(c.registrationCloses)}` : ""}
            </Fact>
            {c.capacity !== null && (
              <Fact icon={Users} label="Places">
                {c.capacity} in total{spotsLeft !== null && open ? ` · ${spotsLeft} left` : ""}
              </Fact>
            )}
            <Fact icon={Laptop} label="You'll need">
              A laptop and a stable internet connection
            </Fact>
          </dl>
          <div className="flex flex-col rounded-2xl border border-brass/40 bg-night p-6 text-cream sm:p-8">
            <p className="text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-brass-light">Programme fee</p>
            <p className="mt-3 font-serif text-[2.6rem] leading-none">{priceLabel(c)}</p>
            {earlyBirdRunning(c) && c.price !== null && (
              <p className="mt-3 text-cream/75">
                Early-bird price. Regular price <s>{formatPrice(c.price, c.currency)}</s>
                {c.earlyDeadline ? `, from ${instantFmt(c.earlyDeadline)}.` : "."}
              </p>
            )}
            {c.pricingNote && <p className="mt-3 text-cream/75">{c.pricingNote}</p>}
            <p className="mt-4 text-[0.875rem] text-cream/60">
              {isFree(c) ? "Register below to save your place." : "Register first. You'll get a reference and our payment details; your place is confirmed when we verify your payment."}
            </p>
            <a href="#register" className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-brass px-5 py-3 font-semibold text-night hover:bg-brass-pale">
              {open ? "Register now" : "Registration details"} <ArrowRight aria-hidden className="h-4 w-4" />
            </a>
          </div>
        </div>
      </Section>

      {c.faqs.length > 0 && (
        <Section id="faq" kicker="Questions" title="Frequently asked questions">
          <div className="max-w-3xl divide-y divide-line rounded-2xl border border-line bg-paper">
            {c.faqs.map((f) => (
              <details key={f.q} className="group p-5 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span aria-hidden className="text-[1.4rem] leading-none text-brass-dark transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <div className="mt-3 space-y-3 leading-relaxed text-ink/80">
                  {paragraphs(f.a).map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </Section>
      )}

      {/* ------------------------------------------------------------ registration */}
      <section id="register" aria-labelledby="register-title" className="scroll-mt-20 border-t border-line bg-paper py-14 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-brass-dark">Join the cohort</p>
            <h2 id="register-title" className="mt-3 font-serif text-[2rem] leading-tight sm:text-[2.5rem]">
              {open ? "Register for this challenge" : REG_STATE_LABEL[c.registrationState]}
            </h2>
            <p className="mt-3 text-muted">
              {open
                ? "It takes two minutes. You'll get a reference number straight away, and a confirmation by email."
                : c.registrationState === "not_open"
                  ? `Registration opens ${c.registrationOpens ? instantFmt(c.registrationOpens) : "soon"}. Message us on WhatsApp to be told when it does.`
                  : c.registrationState === "full"
                    ? "Every place has been taken. Message us on WhatsApp to join the waiting list or hear about the next one."
                    : "Registration for this challenge has closed. Message us on WhatsApp to hear about the next one."}
            </p>
            <div className="mt-6 space-y-3 text-[0.9375rem]">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-semibold text-brass-dark">
                <MessageCircle aria-hidden className="h-4 w-4" /> Questions? Chat with us on WhatsApp
              </a>
              <Link to={`/challenges/${c.slug}/status`} className="flex items-center gap-2 font-semibold text-brass-dark">
                <Check aria-hidden className="h-4 w-4" /> Already registered? Check your status
              </Link>
            </div>
          </div>
          {open ? <RegisterForm c={c} /> : null}
        </div>
      </section>
    </>
  );
}

/* ================================================================== registration */

type Errors = Partial<Record<keyof CampaignRegisterInput, string>>;

function RegisterForm({ c }: { c: Campaign }) {
  const auth = useAuth();
  const [f, setF] = useState<CampaignRegisterInput & { laptop: "" | "yes" | "no"; status: "" | ParticipantStatus }>({
    fullName: "",
    email: "",
    whatsapp: "",
    currentStatus: "student",
    status: "",
    excelLevel: "none",
    powerbiLevel: "none",
    sqlLevel: "none",
    hasLaptop: true,
    laptop: "",
    goal: "",
    heardFrom: "",
  });
  const [errors, setErrors] = useState<Errors & { laptop?: string; status?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState<CampaignTicket | null>(null);
  const [refCode, setRefCode] = useState(initialReferralCode);

  useEffect(() => {
    if (auth.status === "signed-in") setF((x) => ({ ...x, fullName: x.fullName || auth.user.fullName, email: x.email || auth.user.email }));
  }, [auth]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const er: typeof errors = {};
    if (f.fullName.trim().split(/\s+/).length < 2 || f.fullName.trim().length < 3) er.fullName = "Enter your first and last name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) er.email = "Enter a valid email address.";
    const digits = f.whatsapp.replace(/[^0-9]/g, "").length;
    if (digits < 7 || digits > 15) er.whatsapp = "Enter your WhatsApp number, e.g. 0803 123 4567.";
    if (!f.status) er.status = "Choose one.";
    if (!f.laptop) er.laptop = "Choose one.";
    if (f.goal.trim().length < 3) er.goal = "Tell us in a sentence what you want from this programme.";
    setErrors(er);
    if (Object.values(er).some(Boolean)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("#register [aria-invalid='true']")?.focus());
      return;
    }
    setBusy(true);
    try {
      const t = await (await getBackend()).registerForCampaign(c.slug, {
        ...f,
        currentStatus: f.status as ParticipantStatus,
        hasLaptop: f.laptop === "yes",
      });
      setTicket(t);
      void creditCampaignRegistration(t.reference, t.email, refCode);
      requestAnimationFrame(() => document.getElementById("register")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't register you. Please try again.");
    }
    setBusy(false);
  };

  if (ticket) return <TicketPanel ticket={ticket} email={f.email} onChange={setTicket} justRegistered />;

  const level = (k: "excelLevel" | "powerbiLevel" | "sqlLevel", label: string) => (
    <SelectField label={label} value={f[k]} onChange={(v) => set(k, v as SkillLevel)}>
      {(Object.keys(SKILL_LEVELS) as SkillLevel[]).map((l) => (
        <option key={l} value={l}>
          {SKILL_LEVELS[l]}
        </option>
      ))}
    </SelectField>
  );

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-5 rounded-2xl border border-line bg-cream/30 p-5 sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <TextField label="Full name" autoComplete="name" value={f.fullName} onChange={(e) => set("fullName", e.target.value)} error={errors.fullName} required />
        </div>
        <TextField label="Email address" type="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} error={errors.email} required />
        <TextField label="WhatsApp number" type="tel" autoComplete="tel" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} error={errors.whatsapp} placeholder="0803 123 4567" required />
        <div>
          <SelectField label="What do you do now?" value={f.status} onChange={(v) => set("status", v as ParticipantStatus)} hint={errors.status && <span className="text-danger">{errors.status}</span>}>
            <option value="">Choose…</option>
            {(Object.keys(PARTICIPANT_STATUSES) as ParticipantStatus[]).map((s) => (
              <option key={s} value={s}>
                {PARTICIPANT_STATUSES[s]}
              </option>
            ))}
          </SelectField>
        </div>
        <div>
          <SelectField label="Do you have access to a laptop?" value={f.laptop} onChange={(v) => set("laptop", v as "yes" | "no")} hint={errors.laptop && <span className="text-danger">{errors.laptop}</span>}>
            <option value="">Choose…</option>
            <option value="yes">Yes</option>
            <option value="no">No, not yet</option>
          </SelectField>
        </div>
      </div>
      <fieldset>
        <legend className="text-[0.875rem] font-semibold">Your experience so far</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          {level("excelLevel", "Excel")}
          {level("powerbiLevel", "Power BI")}
          {level("sqlLevel", "SQL")}
        </div>
      </fieldset>
      <TextArea label="What do you hope to achieve from this programme?" rows={3} value={f.goal} onChange={(e) => set("goal", e.target.value)} error={errors.goal} maxLength={1000} />
      <TextField label="How did you hear about CloudTech Academy? (optional)" value={f.heardFrom} onChange={(e) => set("heardFrom", e.target.value)} maxLength={120} placeholder="Instagram, a friend, WhatsApp…" />
      <ReferralCodeField value={refCode} onChange={setRefCode} />
      <div aria-live="polite">{error && <Alert tone="error">{error}</Alert>}</div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[0.8125rem] text-muted">
          {isFree(c) ? "Free. " : `Fee: ${priceLabel(c)}. You pay after registering; `}
          {isFree(c) ? "Your place is confirmed when you register." : "registering doesn't confirm your place until we verify payment."}
        </p>
        <Button type="submit" loading={busy} className="shrink-0">
          Register <ArrowRight aria-hidden className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}

/* ================================================================== a registration: status, how to pay, "I've paid" */

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(text).then(() => {
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      })}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[0.8125rem] font-semibold text-brass-dark hover:bg-brass-pale/60"
    >
      {done ? <Check aria-hidden className="h-3.5 w-3.5" /> : <Copy aria-hidden className="h-3.5 w-3.5" />} {done ? "Copied" : "Copy"}
    </button>
  );
}

export function TicketPanel({ ticket: t, email, onChange, justRegistered }: { ticket: CampaignTicket; email: string; onChange: (t: CampaignTicket) => void; justRegistered?: boolean }) {
  const [payer, setPayer] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = REG_STATUSES[t.status];
  const needsPayment = t.amountDue > 0 && (t.status === "pending_payment" || t.status === "payment_submitted");
  const whatsapp = t.campaign.whatsappUrl ?? whatsappLink(`Hello, my reference for ${t.campaign.title} is ${t.reference}.`);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (payer.trim().length < 2) return setError("Enter the name or reference on your transfer, so we can find it.");
    setBusy(true);
    try {
      onChange(await (await getBackend()).submitCampaignPayment(t.reference, email, payer, note));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send that. Please try again.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-5 rounded-2xl border border-line bg-paper p-5 sm:p-7" aria-live="polite">
      {justRegistered && (
        <div className="flex items-start gap-3">
          <CheckCircle2 aria-hidden className="mt-0.5 h-7 w-7 shrink-0 text-success" />
          <div>
            <p className="font-serif text-[1.5rem] leading-tight">You're registered, {t.fullName.split(" ")[0]}.</p>
            <p className="mt-1 text-muted">We've emailed this to {t.email}. Keep your reference: you'll need it to pay and to check your status.</p>
          </div>
        </div>
      )}
      <dl className="grid gap-4 rounded-xl bg-cream/40 p-4 sm:grid-cols-3">
        <div>
          <dt className="text-[0.8125rem] text-muted">Reference</dt>
          <dd className="flex items-center gap-1 font-mono text-[1.05rem] font-semibold">
            {t.reference} <CopyButton text={t.reference} />
          </dd>
        </div>
        <div>
          <dt className="text-[0.8125rem] text-muted">Status</dt>
          <dd>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold ${status.cls}`}>{status.label}</span>
          </dd>
        </div>
        <div>
          <dt className="text-[0.8125rem] text-muted">{t.amountDue > 0 ? "Amount" : "Fee"}</dt>
          <dd className="font-semibold">{t.amountDue > 0 ? formatPrice(t.amountDue, t.currency) : "Free"}</dd>
        </div>
      </dl>
      <p className="text-[0.9375rem]">{status.note}</p>

      {needsPayment && (
        <>
          <div>
            <h3 className="font-serif text-[1.25rem]">How to pay</h3>
            <div className="mt-3 space-y-3">
              {t.accounts.map((a) => (
                <div key={`${a.label}${a.accountNumber}`} className="rounded-xl border border-line p-4">
                  <p className="font-semibold">{a.label}</p>
                  <dl className="mt-2 grid gap-1 text-[0.9375rem] sm:grid-cols-[9rem_1fr]">
                    {a.bankName && (
                      <>
                        <dt className="text-muted">Bank</dt>
                        <dd>{a.bankName}</dd>
                      </>
                    )}
                    {a.accountName && (
                      <>
                        <dt className="text-muted">Account name</dt>
                        <dd>{a.accountName}</dd>
                      </>
                    )}
                    {a.accountNumber && (
                      <>
                        <dt className="text-muted">Account number</dt>
                        <dd className="flex items-center gap-1 font-mono font-semibold">
                          {a.accountNumber} <CopyButton text={a.accountNumber} />
                        </dd>
                      </>
                    )}
                  </dl>
                  {a.instructions && <p className="mt-2 text-[0.875rem] text-muted">{a.instructions}</p>}
                </div>
              ))}
              {!t.accounts.length && <p className="text-muted">We'll send our account details on WhatsApp.</p>}
              {t.campaign.paymentInstructions && <p className="whitespace-pre-line text-[0.9375rem]">{t.campaign.paymentInstructions}</p>}
              <p className="text-[0.9375rem] font-semibold">
                Pay {formatPrice(t.amountDue, t.currency)} and use <span className="font-mono">{t.reference}</span> as your transfer reference.
              </p>
            </div>
          </div>
          <form onSubmit={(e) => void submit(e)} className="space-y-3 rounded-xl border border-brass/40 bg-brass-pale/25 p-4">
            <p className="font-semibold">{t.status === "payment_submitted" ? "Paid again or made a mistake? Update it here." : "Paid? Tell us so we can verify it."}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Name or reference on your transfer" value={payer} onChange={(e) => setPayer(e.target.value)} maxLength={120} />
              <TextField label="Anything else? (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. paid from my mum's account" />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
            <Button type="submit" loading={busy}>
              I've paid
            </Button>
          </form>
        </>
      )}

      <div className="flex flex-wrap gap-3 border-t border-line pt-4">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
          <MessageCircle aria-hidden className="h-4 w-4" /> {needsPayment ? "Send your receipt on WhatsApp" : "WhatsApp us"}
        </a>
        {t.status === "confirmed" || t.status === "payment_verified" ? (
          <Link to={`/challenges/${t.campaign.slug}/room`} className={buttonClass("primary")}>
            Open your challenge room
          </Link>
        ) : (
          <Link to={`/challenges/${t.campaign.slug}/status?ref=${encodeURIComponent(t.reference)}`} className={buttonClass("ghost")}>
            Check status later
          </Link>
        )}
      </div>
      {t.campaign.startsOn && (
        <p className="text-[0.8125rem] text-muted">
          Starts {formatDay(t.campaign.startsOn)}
          {t.campaign.sessionTime ? ` · ${t.campaign.sessionTime}` : ""}
        </p>
      )}
    </div>
  );
}

/* ================================================================== status lookup */

export function ChallengeStatus() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const auth = useAuth();
  useSeo({ title: "Your registration | CloudTech Academy", description: "Check your challenge registration and payment status.", noindex: true });
  const [reference, setReference] = useState(params.get("ref") ?? "");
  const [email, setEmail] = useState("");
  const [ticket, setTicket] = useState<CampaignTicket | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Signed in with the same email: show their registration for this challenge without asking.
  useEffect(() => {
    if (auth.status !== "signed-in") return;
    setEmail((e) => e || auth.user.email);
    void getBackend()
      .then((b) => b.listMyCampaignRegistrations())
      .then(async (mine) => {
        const t = mine.find((x) => x.campaign.slug === slug);
        if (t) setTicket(await (await getBackend()).lookupCampaignRegistration(t.reference, t.email));
      })
      .catch(() => undefined);
  }, [auth, slug]);

  const lookup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const t = await (await getBackend()).lookupCampaignRegistration(reference, email);
      if (!t) setError("We couldn't find a registration with that reference and email. Check both, or message us on WhatsApp.");
      setTicket(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't look that up.");
    }
    setBusy(false);
  };

  return (
    <div className="container-page max-w-3xl py-12 sm:py-16">
      <Link to={`/challenges/${slug}`} className="inline-flex items-center gap-1.5 text-[0.875rem] text-muted hover:text-ink">
        <ArrowLeft aria-hidden className="h-4 w-4" /> Back to the challenge
      </Link>
      <h1 className="mt-4 font-serif text-[2.2rem] leading-tight">{ticket ? ticket.campaign.title : "Check your registration"}</h1>
      {ticket ? (
        <div className="mt-6">
          <TicketPanel ticket={ticket} email={ticket.email} onChange={setTicket} />
        </div>
      ) : (
        <form onSubmit={(e) => void lookup(e)} className="mt-6 space-y-4 rounded-2xl border border-line bg-paper p-5 sm:p-7">
          <p className="text-muted">Enter the reference from your confirmation email and the email you registered with.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="CH-2701-AB12C" required />
            <TextField label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" loading={busy}>
            Check status
          </Button>
        </form>
      )}
    </div>
  );
}
