import { useEffect, useMemo, useState } from "react";
import { Check, Clock, Copy, Gift, Landmark, MessageCircle, UserPlus, Wallet, GraduationCap } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { PageLoading, RequireAuth } from "@/lib/auth";
import { getBackend, type MyReferrals, type ReferralSettings, type ReferrerAccount } from "@/lib/backend";
import { referralLink } from "@/lib/referral";
import { REFERRAL_STATUS as STATUS, rewardLines } from "@/lib/referral-rules";
import { coursePrice, enrolmentState, formatPrice, isPaid } from "@/lib/commerce";
import { registrationState } from "@/lib/campaigns";
import { useProgrammes } from "@/lib/data";
import { useCampaigns } from "@/components/CampaignPromo";
import { Button, ButtonLink, buttonClass } from "@/components/Button";
import { Alert, TextField } from "@/components/Form";

/**
 * /refer: become a referrer (with the bank account commission is paid into), wait for us to approve you, then share
 * links that open a registration form with your code already filled in, and follow what you've earned.
 */

type Destination = { key: string; label: string; hint: string; path: string; message: string };

/** Where a referral link can send someone: the registration form of each open challenge, each programme taking
 * applications, or account sign-up. Paid challenges and programmes are what earn a commission. */
function useDestinations(): Destination[] {
  const { campaigns } = useCampaigns();
  const programmes = useProgrammes();
  return useMemo(() => {
    const open = (campaigns ?? []).filter((c) => registrationState(c) === "open");
    return [
      ...open.map((c) => ({
        key: `c:${c.slug}`,
        label: c.title,
        hint: "Challenge registration form",
        path: `/challenges/${c.slug}#register`,
        message: `They're running the ${c.title}: live classes on Excel, Power BI and SQL. Register here:`,
      })),
      ...programmes
        .filter((t) => isPaid(t) && !!coursePrice(t) && enrolmentState(t) === "open")
        .map((t) => ({
          key: `p:${t.slug}`,
          label: t.programmeName ?? t.title,
          hint: "Programme application form",
          path: `/apply/${t.slug}`,
          message: `Their ${t.programmeName ?? t.title} programme is taking applications. Apply here:`,
        })),
      { key: "signup", label: "Create a CloudTech account", hint: "Sign-up page", path: "/sign-up", message: "Create your account here:" },
    ];
  }, [campaigns, programmes]);
}

function BankForm({ account, onSaved, submitLabel }: { account: ReferrerAccount | null; onSaved: () => Promise<void>; submitLabel: string }) {
  const [f, setF] = useState({ bankName: account?.bankName ?? "", accountName: account?.accountName ?? "", accountNumber: account?.accountNumber ?? "", phone: account?.phone ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    setError(null);
    if (f.bankName.trim().length < 2) return setError("Enter your bank's name.");
    if (f.accountName.trim().length < 3) return setError("Enter the name on the account.");
    if (!/^[0-9]{10}$/.test(f.accountNumber.replace(/[^0-9]/g, ""))) return setError("Enter your 10-digit account number.");
    if (f.phone.replace(/[^0-9]/g, "").length < 7) return setError("Enter a phone number we can reach you on.");
    setBusy(true);
    try {
      await (await getBackend()).applyAsReferrer(f);
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save. Please try again.");
    }
    setBusy(false);
  };
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Bank" value={f.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder="e.g. GTBank" maxLength={100} />
        <TextField label="Account number" inputMode="numeric" value={f.accountNumber} onChange={(e) => set("accountNumber", e.target.value.replace(/[^0-9]/g, "").slice(0, 10))} placeholder="10 digits" />
        <TextField label="Account name" value={f.accountName} onChange={(e) => set("accountName", e.target.value)} hint="Exactly as your bank shows it." maxLength={120} />
        <TextField label="Phone (WhatsApp)" type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0803 123 4567" maxLength={30} />
      </div>
      <div aria-live="polite">{error && <Alert tone="error">{error}</Alert>}</div>
      <Button type="submit" loading={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}

function PayoutDetails({ account, onSaved }: { account: ReferrerAccount; onSaved: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  return (
    <section className="rounded-2xl border border-line bg-paper p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Landmark aria-hidden className="h-4 w-4 text-brass-dark" /> Where we pay you
        </h2>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-[0.875rem] font-semibold text-brass-dark hover:text-ink">
            {account.accountNumber ? "Change" : "Add bank details"}
          </button>
        )}
      </div>
      {editing ? (
        <div className="mt-4">
          <BankForm
            account={account}
            submitLabel="Save bank details"
            onSaved={async () => {
              await onSaved();
              setEditing(false);
            }}
          />
        </div>
      ) : account.accountNumber ? (
        <p className="mt-2 text-[0.9375rem]">
          {account.accountName}
          <span className="block text-muted">
            {account.bankName} · <span className="font-mono">{account.accountNumber}</span>
          </span>
        </p>
      ) : (
        <p className="mt-2 text-[0.9375rem] text-brass-dark">Add your bank details so we can pay your commission.</p>
      )}
    </section>
  );
}

function Inner() {
  const [settings, setSettings] = useState<ReferralSettings | null>(null);
  const [mine, setMine] = useState<MyReferrals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dest, setDest] = useState("");
  const [copied, setCopied] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const destinations = useDestinations();
  useSeo({ title: "Refer a friend | CloudTech Academy", description: "Become a CloudTech Academy referrer.", noindex: true });

  const load = async () => {
    const b = await getBackend();
    const s = await b.getReferralSettings();
    setSettings(s);
    if (!s.enabled) return;
    try {
      setMine(await b.getMyReferrals());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your referral details.");
    }
  };
  useEffect(() => {
    void load();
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

  const account = mine.account;
  const approved = account?.status === "approved" && !!mine.code;
  const lines = rewardLines(settings);
  const current = destinations.find((d) => d.key === dest) ?? destinations[0];
  const link = approved && current ? referralLink(mine.code!, current.path) : "";
  const message = current ? `I'm learning with CloudTech Academy and I think you'd like it. ${current.message} ${link}\nUse my referral code ${mine.code} when you register.` : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the link is on screen to copy by hand */
    }
  };
  const paying = mine.people.filter((p) => p.status === "challenge" || p.status === "enrolled").length;
  const due = Math.max(0, mine.earned - mine.paidOut);
  const stats = [
    { icon: UserPlus, label: "Referred", value: String(mine.people.length) },
    { icon: GraduationCap, label: "Paid", value: String(paying) },
    { icon: Wallet, label: "Earned", value: formatPrice(mine.earned, settings.currency) },
  ];
  const reload = async () => {
    setResubmitting(false);
    await load();
  };

  return (
    <div className="container-page py-12 sm:py-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div>
          <p className="kicker">Refer a friend</p>
          <h1 className="mt-3 font-serif text-[2.4rem] leading-tight sm:text-[2.9rem]">{approved ? "Share and earn" : "Become a referrer"}</h1>
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-brass/50 bg-brass-pale/30 p-4 text-[1.0625rem]">
            <Gift aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" />
            <div>
              <p className="font-semibold">What you earn</p>
              {lines.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
              {settings.reward.trim() && <p className="mt-1">{settings.reward}</p>}
              <p className="mt-2 text-[0.875rem] text-muted">Commission is paid on challenges and Professional programmes, once your friend's payment is confirmed. Free courses don't earn a commission.</p>
            </div>
          </div>

          {!account || (account.status === "rejected" && resubmitting) ? (
            <section className="mt-8 rounded-2xl border border-line-strong bg-paper p-6">
              <h2 className="font-serif text-[1.4rem]">Tell us where to pay you</h2>
              <p className="mt-1 text-[0.9375rem] text-muted">We check every request before giving you a referral link. This usually takes a day or two.</p>
              <div className="mt-5">
                <BankForm account={account} submitLabel={account ? "Send again for review" : "Send my request"} onSaved={reload} />
              </div>
            </section>
          ) : account.status === "rejected" ? (
            <section className="mt-8 rounded-2xl border border-danger/30 bg-paper p-6">
              <h2 className="font-serif text-[1.4rem]">We couldn't approve your request</h2>
              {account.adminNote && <p className="mt-2 text-[0.9375rem]">{account.adminNote}</p>}
              <Button className="mt-4" onClick={() => setResubmitting(true)}>
                Update and send again
              </Button>
            </section>
          ) : account.status === "pending" ? (
            <section className="mt-8 rounded-2xl border border-line-strong bg-paper p-6">
              <h2 className="flex items-center gap-2 font-serif text-[1.4rem]">
                <Clock aria-hidden className="h-5 w-5 text-brass-dark" /> We're reviewing your request
              </h2>
              <p className="mt-2 text-[0.9375rem] text-muted">You'll get your referral link here as soon as we approve you. Check your details below are right.</p>
            </section>
          ) : account.status === "suspended" ? (
            <section className="mt-8 rounded-2xl border border-danger/30 bg-paper p-6">
              <h2 className="font-serif text-[1.4rem]">Your referral link is paused</h2>
              <p className="mt-2 text-[0.9375rem] text-muted">{account.adminNote ?? "Please contact us on WhatsApp to find out more."}</p>
            </section>
          ) : (
            <section className="mt-8 rounded-2xl border border-line-strong bg-paper p-6">
              <h2 className="font-serif text-[1.4rem]">Your link</h2>
              <p className="mt-1 text-[0.9375rem] text-muted">It opens the registration form with your code already filled in, so your friend is linked to you.</p>
              <label className="mt-4 block text-[0.875rem] font-medium">
                Send your friend to
                <select
                  value={current?.key ?? ""}
                  onChange={(e) => setDest(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-line-strong bg-paper px-3 py-2.5 text-[0.9375rem]"
                >
                  {destinations.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label} ({d.hint})
                    </option>
                  ))}
                </select>
              </label>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input readOnly value={link} aria-label="Your referral link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-lg border border-line-strong bg-ivory px-3.5 py-2.5 font-mono text-[0.875rem]" />
                <button type="button" onClick={() => void copy()} className={buttonClass("secondary")}>
                  {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "mt-3 w-full sm:w-auto")}>
                <MessageCircle aria-hidden className="h-4 w-4" /> Share on WhatsApp
              </a>
              <p className="mt-4 text-[0.8125rem] text-muted">
                Your code is <strong className="font-mono text-ink">{mine.code}</strong>. Friends can also type it into any registration form. They count when they register, apply or create an account within 30 days of opening your link.
              </p>
            </section>
          )}

          {account && account.status !== "rejected" && (
            <div className="mt-6">
              <PayoutDetails account={account} onSaved={reload} />
            </div>
          )}

          {settings.terms && <p className="mt-6 whitespace-pre-line text-[0.8125rem] leading-relaxed text-muted">{settings.terms}</p>}
        </div>

        {(approved || mine.people.length > 0) && (
          <aside className="space-y-4 lg:sticky lg:top-24">
            <section className="rounded-2xl border border-line-strong bg-paper p-6">
              <div className="grid grid-cols-3 gap-3 text-center">
                {stats.map((s) => (
                  <div key={s.label}>
                    <s.icon aria-hidden className="mx-auto h-5 w-5 text-brass-dark" />
                    <p className="mt-1 font-serif text-[1.5rem] leading-none">{s.value}</p>
                    <p className="mt-1 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-muted">{s.label}</p>
                  </div>
                ))}
              </div>
              {mine.earned > 0 && (
                <p className="mt-4 border-t border-line pt-3 text-center text-[0.875rem] text-muted">
                  {due > 0 ? `${formatPrice(due, settings.currency)} on its way to you` : "All paid out. Thank you!"}
                </p>
              )}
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
                          {p.earned > 0 ? ` · ${formatPrice(p.earned, settings.currency)}${p.rewardPaid ? " paid" : " earned"}` : ""}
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
        )}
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
