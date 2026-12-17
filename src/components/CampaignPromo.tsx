import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CalendarDays, Clock, Sparkles, X } from "lucide-react";
import { getBackend, type Campaign, type CampaignTicket } from "@/lib/backend";
import {
  CAMPAIGN_CATEGORIES,
  REG_STATE_LABEL,
  REG_STATUSES,
  lagosToday,
  dateRange,
  dismissCampaign,
  earlyBirdRunning,
  isDismissed,
  isFree,
  isLive,
  onceThisSession,
  priceLabel,
} from "@/lib/campaigns";
import { formatPrice } from "@/lib/commerce";

/** Published, not-yet-ended challenges this visitor may see. null while loading. */
export function useCampaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setCampaigns((await (await getBackend()).listCampaigns()).filter(isLive));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the challenges.");
      setCampaigns((x) => x ?? []);
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { campaigns, error, reload };
}

const track = (c: Campaign, kind: "impression" | "click") => void getBackend().then((b) => b.trackCampaign(c.id, kind));
/** One impression per campaign, place and browser session. */
function useImpression(c: Campaign | undefined, place: string) {
  useEffect(() => {
    if (c && onceThisSession(`cta:imp:${place}:${c.id}`)) track(c, "impression");
  }, [c, place]);
}

export function StateChip({ c, light }: { c: Campaign; light?: boolean }) {
  const open = c.registrationState === "open";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${
        open ? (light ? "bg-brass-light/20 text-brass-light" : "bg-success-bg text-success") : light ? "bg-cream/10 text-cream/75" : "bg-sand text-muted"
      }`}
    >
      {open && <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {REG_STATE_LABEL[c.registrationState]}
    </span>
  );
}

/** The flyer, or a quiet branded panel when there isn't one. */
export function CampaignArt({ c, className = "" }: { c: Campaign; className?: string }) {
  return c.coverImage ? (
    <img src={c.coverImage} alt="" loading="lazy" className={`object-cover ${className}`} />
  ) : (
    <div aria-hidden className={`relative overflow-hidden bg-night-2 ${className}`}>
      <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(28rem 18rem at 85% 10%, rgba(201,164,92,0.28), transparent 60%)" }} />
      <div className="absolute bottom-4 left-5 right-5">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-brass-light">{CAMPAIGN_CATEGORIES[c.category]}</p>
        <p className="mt-1 font-serif text-[1.4rem] leading-tight text-cream">{c.title}</p>
      </div>
    </div>
  );
}

function PriceLine({ c, light }: { c: Campaign; light?: boolean }) {
  const early = earlyBirdRunning(c);
  return (
    <p className={`text-[0.9375rem] ${light ? "text-cream/80" : "text-muted"}`}>
      <span className={`font-semibold ${light ? "text-cream" : "text-ink"}`}>{priceLabel(c)}</span>
      {early && c.price !== null && (
        <>
          {" "}
          <s className="opacity-60">{formatPrice(c.price, c.currency)}</s> <span className={light ? "text-brass-light" : "text-brass-dark"}>early bird</span>
        </>
      )}
    </p>
  );
}

/** A card for lists: the challenges page, the homepage and the dashboard's "more" row. */
export function CampaignCard({ c, place }: { c: Campaign; place: string }) {
  useImpression(place === "list" ? undefined : c, place);
  const dates = dateRange(c);
  return (
    <Link
      to={`/challenges/${c.slug}`}
      onClick={() => place !== "list" && track(c, "click")}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-paper transition-shadow hover:shadow-[0_12px_32px_-18px_rgba(23,23,23,0.35)]"
    >
      <CampaignArt c={c} className="aspect-[16/9] w-full transition-transform duration-500 group-hover:scale-[1.02]" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-brass-dark">{CAMPAIGN_CATEGORIES[c.category]}</span>
          <StateChip c={c} />
        </div>
        <h3 className="mt-2 font-serif text-[1.35rem] leading-snug">{c.title}</h3>
        {c.shortDescription && <p className="mt-1.5 line-clamp-3 text-[0.9375rem] text-muted">{c.shortDescription}</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
          <div className="space-y-0.5">
            {dates && <p className="text-[0.8125rem] text-muted">{dates}</p>}
            <PriceLine c={c} />
          </div>
          <span className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-brass-dark">
            Explore <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/** The student dashboard: the featured challenge as a large card, the others in a row below. Each can be dismissed. */
export function DashboardPromos() {
  const { campaigns } = useCampaigns();
  const [, setTick] = useState(0);
  const shown = (campaigns ?? []).filter((c) => c.showOnDashboard && !isDismissed(c));
  const featured = shown.find((c) => c.isFeatured) ?? shown[0];
  const rest = shown.filter((c) => c !== featured).slice(0, 3);
  useImpression(featured, "dashboard");
  if (!featured) return null;
  const dismiss = (c: Campaign) => {
    dismissCampaign(c);
    setTick((t) => t + 1);
  };
  const dates = dateRange(featured);
  const cta = featured.registrationState === "open" ? "Register now" : "Explore programme";
  return (
    <section aria-labelledby="promo-title" className="mb-8">
      <div className="relative overflow-hidden rounded-2xl border border-brass/30 bg-night text-cream">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(40rem 22rem at 90% 0%, rgba(201,164,92,0.18), transparent 60%)" }} />
        <button
          type="button"
          onClick={() => dismiss(featured)}
          aria-label={`Hide ${featured.title}`}
          title="Hide this"
          className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-night/60 text-cream/70 backdrop-blur hover:bg-night hover:text-cream"
        >
          <X aria-hidden className="h-4 w-4" />
        </button>
        <div className="relative grid md:grid-cols-[1.1fr_1fr]">
          <div className="p-6 sm:p-8">
            <p className="flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.18em] text-brass-light">
              <Sparkles aria-hidden className="h-3.5 w-3.5" /> {featured.isFeatured ? "Featured challenge" : "New from the Academy"}
            </p>
            <h2 id="promo-title" className="mt-3 font-serif text-[1.8rem] leading-tight sm:text-[2.2rem]">
              {featured.headline || featured.title}
            </h2>
            {featured.headline && <p className="mt-1 text-[0.9375rem] font-semibold text-cream/85">{featured.title}</p>}
            {featured.shortDescription && <p className="mt-3 max-w-xl text-[0.9375rem] leading-relaxed text-cream/70">{featured.shortDescription}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.875rem] text-cream/75">
              <StateChip c={featured} light />
              {dates && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays aria-hidden className="h-4 w-4 text-brass-light" /> {dates}
                </span>
              )}
              {featured.sessionTime && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock aria-hidden className="h-4 w-4 text-brass-light" /> {featured.sessionTime}
                </span>
              )}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link
                to={`/challenges/${featured.slug}`}
                onClick={() => track(featured, "click")}
                className="inline-flex items-center gap-2 rounded-xl bg-brass px-5 py-3 font-semibold text-night hover:bg-brass-pale"
              >
                {cta} <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              {!isFree(featured) && <PriceLine c={featured} light />}
            </div>
          </div>
          <CampaignArt c={featured} className="hidden h-full min-h-56 w-full md:block" />
        </div>
      </div>
      {rest.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-3 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-muted">More challenges</h3>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((c) => (
              <li key={c.id} className="relative">
                <CampaignCard c={c} place="dashboard" />
                <button
                  type="button"
                  onClick={() => dismiss(c)}
                  aria-label={`Hide ${c.title}`}
                  title="Hide this"
                  className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-night/60 text-cream/80 backdrop-blur hover:bg-night"
                >
                  <X aria-hidden className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A slim announcement across the top of the public site, for the campaign marked "show banner". */
export function CampaignBanner() {
  const { campaigns } = useCampaigns();
  const [, setTick] = useState(0);
  const c = (campaigns ?? []).find((x) => x.showBanner && x.registrationState !== "closed" && !isDismissed(x));
  useImpression(c, "banner");
  if (!c) return null;
  return (
    <div className="relative bg-night text-cream">
      <div className="container-page flex items-center justify-center gap-3 py-2.5 pr-10 text-center text-[0.875rem]">
        <Sparkles aria-hidden className="hidden h-4 w-4 shrink-0 text-brass-light sm:block" />
        <p>
          <span className="font-semibold">{c.headline || c.title}</span>
          {c.registrationState === "open" && <span className="hidden text-cream/70 sm:inline"> · Registration is open</span>}
        </p>
        <Link
          to={`/challenges/${c.slug}`}
          onClick={() => track(c, "click")}
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-brass-light underline-offset-4 hover:underline"
        >
          Learn more <ArrowRight aria-hidden className="h-3.5 w-3.5" />
        </Link>
      </div>
      <button
        type="button"
        onClick={() => {
          dismissCampaign(c);
          setTick((t) => t + 1);
        }}
        aria-label="Hide this announcement"
        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-cream/60 hover:bg-cream/10 hover:text-cream"
      >
        <X aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

/** The homepage section, for campaigns marked "show on homepage". */
export function HomeCampaigns() {
  const { campaigns } = useCampaigns();
  const list = (campaigns ?? []).filter((c) => c.showOnHomepage).slice(0, 3);
  if (!list.length) return null;
  return (
    <section aria-labelledby="challenges-title" className="border-b border-line bg-paper py-16 sm:py-20">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-brass-dark">Challenges</p>
            <h2 id="challenges-title" className="mt-3 font-serif text-[2rem] leading-tight sm:text-[2.5rem]">
              Learn by doing, with a cohort
            </h2>
            <p className="mt-2 max-w-xl text-muted">Short, live, project-based challenges. Join others, build real work and finish with something to show.</p>
          </div>
          <Link to="/challenges" className="inline-flex items-center gap-1 font-semibold text-brass-dark">
            All challenges <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <li key={c.id}>
              <CampaignCard c={c} place="homepage" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** On the dashboard: the learner's own challenge registrations that are still current, with their status. */
export function MyChallengeTickets() {
  const [tickets, setTickets] = useState<CampaignTicket[]>([]);
  useEffect(() => {
    void getBackend()
      .then((b) => b.listMyCampaignRegistrations())
      .then((t) => setTickets(t.filter((x) => x.status !== "cancelled" && (!x.campaign.endsOn || x.campaign.endsOn >= lagosToday()))))
      .catch(() => setTickets([]));
  }, []);
  if (!tickets.length) return null;
  return (
    <section aria-labelledby="my-challenges" className="mb-6">
      <h2 id="my-challenges" className="mb-3 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-muted">
        Your challenges
      </h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {tickets.map((t) => {
          const s = REG_STATUSES[t.status];
          return (
            <li key={t.reference} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 sm:p-5">
              <div className="min-w-0">
                <p className="font-serif text-[1.2rem] leading-snug">{t.campaign.title}</p>
                <p className="mt-0.5 text-[0.8125rem] text-muted">
                  {t.reference}
                  {dateRange(t.campaign) ? ` · ${dateRange(t.campaign)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${s.cls}`}>{s.label}</span>
                {t.status === "confirmed" || t.status === "payment_verified" ? (
                  <Link to={`/challenges/${t.campaign.slug}/room`} className="rounded-lg bg-brass px-3 py-1.5 text-[0.875rem] font-semibold text-night hover:bg-brass-pale">
                    Open room
                  </Link>
                ) : (
                  <Link to={`/challenges/${t.campaign.slug}/status?ref=${encodeURIComponent(t.reference)}`} className="text-[0.875rem] font-semibold text-brass-dark">
                    {t.status === "pending_payment" ? "Pay" : "Details"}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
