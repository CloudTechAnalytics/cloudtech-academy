import { useEffect, useState } from "react";
import { Check, Copy, Gift, MessageCircle, UserPlus, ClipboardCheck, GraduationCap } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { PageLoading, RequireAuth } from "@/lib/auth";
import { getBackend, type MyReferrals, type ReferralSettings, type ReferralStatus } from "@/lib/backend";
import { referralLink } from "@/lib/referral";
import { ButtonLink, buttonClass } from "@/components/Button";
import { Alert } from "@/components/Form";

/** /refer: a learner's own referral link, ready to share, and how the friends they've referred are getting on. */

const STATUS: Record<ReferralStatus, { label: string; tone: string }> = {
  signed_up: { label: "Signed up", tone: "bg-sand text-ink" },
  applied: { label: "Applied", tone: "bg-brass-pale text-brass-dark" },
  enrolled: { label: "Enrolled", tone: "bg-success-bg text-success" },
};

const LINKS = [
  { path: "/live", label: "The free live class", hint: "Best for most friends: free, live and quick to join." },
  { path: "/programmes", label: "Professional programmes", hint: "For friends ready to commit to a career programme." },
  { path: "/courses", label: "Free courses", hint: "For friends who want to start learning on their own." },
] as const;

function Inner() {
  const [settings, setSettings] = useState<ReferralSettings | null>(null);
  const [mine, setMine] = useState<MyReferrals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<(typeof LINKS)[number]["path"]>("/live");
  const [copied, setCopied] = useState(false);
  useSeo({ title: "Refer a friend | CloudTech Academy", description: "Share CloudTech Academy with a friend.", noindex: true });

  useEffect(() => {
    void getBackend().then(async (b) => {
      const s = await b.getReferralSettings();
      setSettings(s);
      if (!s.enabled) return;
      try {
        setMine(await b.getMyReferrals());
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't load your referral link.");
      }
    });
  }, []);

  if (!settings || (settings.enabled && !mine && !error)) return <PageLoading />;

  if (!settings.enabled)
    return (
      <div className="container-page max-w-2xl py-16 sm:py-24">
        <p className="kicker">Refer a friend</p>
        <h1 className="mt-3 font-serif text-[2.3rem] leading-tight">Coming soon</h1>
        <p className="mt-3 text-[1.0625rem] text-muted">The referral programme isn't open yet. We'll let you know as soon as it is.</p>
        <ButtonLink to="/dashboard" className="mt-6" variant="secondary">
          Back to My Learning
        </ButtonLink>
      </div>
    );

  if (!mine)
    return (
      <div className="container-page max-w-2xl py-16">
        <Alert tone="error">{error}</Alert>
      </div>
    );

  const link = referralLink(mine.code, path);
  const message = `I'm learning with CloudTech Academy and I think you'd like it. ${
    path === "/live" ? "They run free live classes. Save your seat here:" : path === "/programmes" ? "Check out their professional programmes:" : "They have free courses you can start today:"
  } ${link}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the link is on screen to copy by hand */
    }
  };
  const count = (s: ReferralStatus) => mine.people.filter((p) => p.status === s).length;
  const stats = [
    { icon: UserPlus, label: "Referred", value: mine.people.length },
    { icon: ClipboardCheck, label: "Applied", value: count("applied") + count("enrolled") },
    { icon: GraduationCap, label: "Enrolled", value: count("enrolled") },
  ];

  return (
    <div className="container-page py-12 sm:py-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div>
          <p className="kicker">Refer a friend</p>
          <h1 className="mt-3 font-serif text-[2.4rem] leading-tight sm:text-[2.9rem]">Share what you're learning</h1>
          <p className="mt-4 flex items-start gap-3 rounded-xl border border-brass/50 bg-brass-pale/30 p-4 text-[1.0625rem]">
            <Gift aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" />
            <span>
              <strong>Your reward:</strong> {settings.reward}
            </span>
          </p>

          <section className="mt-8 rounded-2xl border border-line-strong bg-paper p-6">
            <h2 className="font-serif text-[1.4rem]">Your link</h2>
            <fieldset className="mt-4">
              <legend className="text-[0.875rem] font-medium">Send your friend to</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {LINKS.map((l) => (
                  <label key={l.path} className={`cursor-pointer rounded-xl border p-3 ${path === l.path ? "border-brass bg-brass-pale/30" : "border-line-strong"}`}>
                    <input type="radio" name="dest" className="sr-only" checked={path === l.path} onChange={() => setPath(l.path)} />
                    <span className="block text-[0.9375rem] font-semibold">{l.label}</span>
                    <span className="mt-0.5 block text-[0.8125rem] text-muted">{l.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <input readOnly value={link} aria-label="Your referral link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-lg border border-line-strong bg-ivory px-3.5 py-2.5 font-mono text-[0.875rem]" />
              <button type="button" onClick={() => void copy()} className={buttonClass("secondary")}>
                {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "mt-3 w-full sm:w-auto")}>
              <MessageCircle aria-hidden className="h-4 w-4" /> Share on WhatsApp
            </a>
            <p className="mt-4 text-[0.8125rem] text-muted">
              Your code is <strong className="font-mono text-ink">{mine.code}</strong>. Friends count when they create an account or apply within 30 days of opening your link.
            </p>
          </section>

          {settings.terms && <p className="mt-6 whitespace-pre-line text-[0.8125rem] leading-relaxed text-muted">{settings.terms}</p>}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="rounded-2xl border border-line-strong bg-paper p-6">
            <div className="grid grid-cols-3 gap-3 text-center">
              {stats.map((s) => (
                <div key={s.label}>
                  <s.icon aria-hidden className="mx-auto h-5 w-5 text-brass-dark" />
                  <p className="mt-1 font-serif text-[1.8rem] leading-none">{s.value}</p>
                  <p className="mt-1 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-muted">{s.label}</p>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-paper p-6">
            <h2 className="font-semibold">Your friends</h2>
            {mine.people.length ? (
              <ul className="mt-3 divide-y divide-line">
                {mine.people.map((p, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                    <span>
                      <span className="block font-medium">{p.firstName}</span>
                      <span className="text-[0.8125rem] text-muted">
                        {new Date(p.joinedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                        {p.status === "enrolled" ? (p.rewardPaid ? " · reward paid" : " · reward on its way") : ""}
                      </span>
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${STATUS[p.status].tone}`}>{STATUS[p.status].label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[0.9375rem] text-muted">No one yet. Share your link to get started.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function Refer() {
  return (
    <RequireAuth>
      <Inner />
    </RequireAuth>
  );
}
