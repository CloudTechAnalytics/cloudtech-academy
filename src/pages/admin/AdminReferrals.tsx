import { useEffect, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { getBackend, type AdminReferral, type AdminReferrer, type ReferralRateType, type ReferralSettings, type ReferralStatus, type ReferrerStatus } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { SITE } from "@/lib/site";
import { Alert, TextArea, TextField } from "@/components/Form";
import { CheckField, SelectField } from "@/components/FormExtras";
import { formatPrice } from "@/lib/commerce";
import { REFERRAL_STATUS as STATUS, hasReward, rewardLines } from "@/lib/referral-rules";
import { Button } from "@/components/Button";
import { AdminHeading } from "./AdminLayout";

/**
 * Admin → Referrals: switch the referral programme on, set the commission on paid challenges and Professional
 * programmes, and see who referred whom and what they've earned. Free classes and courses earn nothing. Commission is
 * worked out from what the friend actually paid; it's paid by hand, then marked paid here.
 */

const due = (r: AdminReferral) => Math.max(0, r.earnings.earned - r.paidOut);

/** One commission setting: percent or fixed, and the number. */
function RateField({ label, type, rate, currency, onType, onRate }: { label: string; type: ReferralRateType; rate: number; currency: string; onType: (t: ReferralRateType) => void; onRate: (n: number) => void }) {
  return (
    <fieldset className="rounded-xl border border-line p-4">
      <legend className="px-1 text-[0.9375rem] font-semibold">{label}</legend>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Paid as" value={type} onChange={(v) => onType(v as ReferralRateType)}>
          <option value="percent">% of what they pay</option>
          <option value="fixed">Fixed amount ({currency})</option>
        </SelectField>
        <TextField label={type === "percent" ? "Percent" : `Amount (${currency})`} type="number" min={0} max={type === "percent" ? 100 : undefined} step="any" value={String(rate)} onChange={(e) => onRate(Math.max(0, Number(e.target.value) || 0))} />
      </div>
    </fieldset>
  );
}

function Settings({ initial }: { initial: ReferralSettings }) {
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (form.enabled && !hasReward(form)) return setMsg({ tone: "error", text: "Set a commission for challenges or programmes before switching the programme on." });
    if ((form.programmeRateType === "percent" && form.programmeRate > 100) || (form.challengeRateType === "percent" && form.challengeRate > 100)) return setMsg({ tone: "error", text: "A percentage can't be more than 100." });
    setBusy(true);
    setMsg(null);
    try {
      await (await getBackend()).admin.saveReferralSettings(form);
      setMsg({ tone: "success", text: form.enabled ? "Saved. Learners see Refer a friend in their menu and dashboard, with these commissions." : "Saved. The programme is off, so learners don't see it." });
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : "Couldn't save." });
    }
    setBusy(false);
  };
  return (
    <form
      noValidate
      className="space-y-5 rounded-2xl border border-line bg-paper p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <CheckField
        label="The referral programme is on"
        hint="Learners get a personal link at /refer. Friends count when they create an account, apply or register for a challenge within 30 days."
        checked={form.enabled}
        onChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
      />
      <RateField
        label="Challenges"
        type={form.challengeRateType}
        rate={form.challengeRate}
        currency={form.currency}
        onType={(t) => setForm((f) => ({ ...f, challengeRateType: t }))}
        onRate={(n) => setForm((f) => ({ ...f, challengeRate: n }))}
      />
      <RateField
        label="Professional programmes"
        type={form.programmeRateType}
        rate={form.programmeRate}
        currency={form.currency}
        onType={(t) => setForm((f) => ({ ...f, programmeRateType: t }))}
        onRate={(n) => setForm((f) => ({ ...f, programmeRate: n }))}
      />
      <p className="text-[0.8125rem] text-muted">
        Free live classes and free courses never earn a commission. Set a rate to 0 to pay nothing for that kind.
        {rewardLines(form).length > 0 && (
          <>
            {" "}Learners will see: <span className="text-ink">{rewardLines(form).join("; ")}.</span>
          </>
        )}
      </p>
      <TextField
        label="Anything else about the reward (optional)"
        value={form.reward}
        maxLength={200}
        onChange={(e) => setForm((f) => ({ ...f, reward: e.target.value }))}
        hint="Shown under the commission, e.g. “Paid by bank transfer within 7 days of their payment”."
      />
      <TextArea label="Terms (optional)" rows={3} maxLength={1000} value={form.terms ?? ""} onChange={(e) => setForm((f) => ({ ...f, terms: e.target.value || null }))} />
      <div aria-live="polite">{msg && <Alert tone={msg.tone}>{msg.text}</Alert>}</div>
      <Button type="submit" loading={busy}>
        Save
      </Button>
    </form>
  );
}

function Row({ r, currency, onSaved }: { r: AdminReferral; currency: string; onSaved: (r: AdminReferral) => void }) {
  const [note, setNote] = useState(r.rewardNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = async (paid: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await (await getBackend()).admin.setReferralReward(r.id, paid, note);
      onSaved({ ...r, rewardPaid: paid, paidOut: paid ? r.earnings.earned : 0, rewardNote: note.trim() || null });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    }
    setBusy(false);
  };
  return (
    <tr className="align-top">
      <td className="py-3 pr-4">
        <p className="font-medium">{r.fullName ?? "No name"}</p>
        <p className="text-[0.8125rem] text-muted">{r.email}</p>
        <p className="text-[0.75rem] text-subtle">
          {r.source === "signup" ? "Created an account" : "Applied"} · {formatDate(r.createdAt)}
        </p>
      </td>
      <td className="py-3 pr-4">
        <p className="font-medium">{r.referrerName || "Unknown"}</p>
        <p className="text-[0.8125rem] text-muted">{r.referrerEmail}</p>
        {r.code && <p className="font-mono text-[0.75rem] text-subtle">{r.code}</p>}
      </td>
      <td className="py-3 pr-4">
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${STATUS[r.status].tone}`}>{STATUS[r.status].label}</span>
        {r.challenge && <p className="mt-1 text-[0.8125rem] text-muted">{r.challenge}</p>}
        {r.programme && <p className="mt-1 text-[0.8125rem] text-muted">{r.programme}</p>}
      </td>
      <td className="py-3">
        {r.earnings.earned > 0 ? (
          <div className="space-y-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note, e.g. paid by transfer 12 Jan"
              aria-label={`Reward note for ${r.fullName ?? r.email}`}
              className="w-full min-w-[12rem] rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[0.875rem]"
            />
            <div className="text-[0.8125rem]">
              <p className="font-serif text-[1.15rem] text-ink">{formatPrice(r.earnings.earned, currency)}</p>
              {r.earnings.challengeEarned > 0 && (
                <p className="text-muted">
                  Challenges: {formatPrice(r.earnings.challengeEarned, currency)} on {formatPrice(r.earnings.challengePaid, currency)} paid
                </p>
              )}
              {r.earnings.programmeEarned > 0 && (
                <p className="text-muted">
                  Programme: {formatPrice(r.earnings.programmeEarned, currency)} on {formatPrice(r.earnings.programmePaid, currency)} paid
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-[0.8125rem] font-semibold ${due(r) === 0 ? "text-success" : "text-brass-dark"}`}>{due(r) === 0 ? "Paid out" : `${formatPrice(due(r), currency)} due`}</span>
              <Button variant="secondary" className="!min-h-8 !px-3 !py-1 text-[0.8125rem]" loading={busy} onClick={() => void set(due(r) > 0)}>
                {due(r) > 0 ? "Mark paid" : "Mark unpaid"}
              </Button>
            </div>
            {error && <p className="text-[0.8125rem] text-danger">{error}</p>}
          </div>
        ) : (
          <span className="text-[0.8125rem] text-muted">{r.status === "challenge" || r.status === "enrolled" ? "Nothing earned: the commission for this is 0." : "Nothing yet: they haven't paid for a challenge or programme."}</span>
        )}
      </td>
    </tr>
  );
}

const REFERRER_STATUS: Record<ReferrerStatus, { label: string; tone: string }> = {
  pending: { label: "Waiting for review", tone: "bg-brass-pale text-brass-dark" },
  approved: { label: "Approved", tone: "bg-success-bg text-success" },
  rejected: { label: "Rejected", tone: "bg-danger/10 text-danger" },
  suspended: { label: "Suspended", tone: "bg-sand text-ink" },
};

/** One referrer: who they are, where to pay them, what they've earned, and the review buttons. */
function ReferrerCard({ r, currency, referrals, onChanged }: { r: AdminReferrer; currency: string; referrals: AdminReferral[]; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const owed = Math.max(0, r.earned - r.paidOut);
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    }
    setBusy(false);
  };
  const review = (status: ReferrerStatus) => {
    let note = "";
    if (status === "rejected" || status === "suspended") {
      const answer = window.prompt(status === "rejected" ? `Why can't you approve ${r.fullName}? They'll see this.` : `Why is ${r.fullName}'s link paused? They'll see this.`, "");
      if (answer === null) return;
      note = answer;
    }
    void act(async () => (await getBackend()).admin.reviewReferrer(r.userId, status, note));
  };
  const payAll = () => {
    const note = window.prompt(`Record ${formatPrice(owed, currency)} paid to ${r.fullName}? Add a note (optional), e.g. the transfer date.`, `Paid ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`);
    if (note === null) return;
    void act(async () => {
      const b = await getBackend();
      for (const x of referrals.filter((x) => x.referrerId === r.userId && x.earnings.earned > x.paidOut)) await b.admin.setReferralReward(x.id, true, note);
    });
  };
  const copyBank = async () => {
    try {
      await navigator.clipboard.writeText(`${r.accountName} · ${r.bankName} · ${r.accountNumber}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* shown on screen */
    }
  };
  return (
    <li className="rounded-2xl border border-line bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">
            {r.fullName || "No name"} {r.code && <span className="ml-1 font-mono text-[0.8125rem] font-normal text-muted">{r.code}</span>}
          </p>
          <p className="text-[0.8125rem] text-muted">
            {r.email}
            {r.phone ? ` · ${r.phone}` : ""}
          </p>
          <p className="text-[0.75rem] text-subtle">Asked {formatDate(r.appliedAt)}{r.reviewedAt ? ` · reviewed ${formatDate(r.reviewedAt)}` : ""}</p>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${REFERRER_STATUS[r.status].tone}`}>{REFERRER_STATUS[r.status].label}</span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-cream/40 p-3 text-[0.9375rem]">
          <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-muted">Pay commission to</p>
          {r.accountNumber ? (
            <>
              <p className="mt-1 font-medium">{r.accountName}</p>
              <p>
                {r.bankName} · <span className="font-mono">{r.accountNumber}</span>
              </p>
              <button type="button" onClick={() => void copyBank()} className="mt-1 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-brass-dark hover:text-ink">
                <Copy aria-hidden className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy details"}
              </button>
              {r.detailsUpdatedAt && <p className="mt-1 text-[0.75rem] text-brass-dark">Details changed {formatDate(r.detailsUpdatedAt)}: check before paying.</p>}
            </>
          ) : (
            <p className="mt-1 text-muted">No bank details yet.</p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-2 text-[0.875rem]">
          {[
            ["Referred", String(r.referred)],
            ["Paid", String(r.paying)],
            ["Earned", formatPrice(r.earned, currency)],
            ["Due", formatPrice(owed, currency)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className={`font-serif text-[1.15rem] ${k === "Due" && owed > 0 ? "text-brass-dark" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {r.adminNote && <p className="mt-3 text-[0.8125rem] text-muted">Note to them: {r.adminNote}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {r.status !== "approved" && (
          <Button className="!min-h-9 !py-1.5 text-[0.875rem]" loading={busy} onClick={() => review("approved")}>
            Approve
          </Button>
        )}
        {r.status === "pending" && (
          <Button variant="secondary" className="!min-h-9 !py-1.5 text-[0.875rem]" disabled={busy} onClick={() => review("rejected")}>
            Reject
          </Button>
        )}
        {r.status === "approved" && (
          <Button variant="secondary" className="!min-h-9 !py-1.5 text-[0.875rem]" disabled={busy} onClick={() => review("suspended")}>
            Suspend link
          </Button>
        )}
        {owed > 0 && (
          <Button variant="secondary" className="!min-h-9 !py-1.5 text-[0.875rem]" disabled={busy || !r.accountNumber} onClick={payAll}>
            Mark {formatPrice(owed, currency)} paid
          </Button>
        )}
      </div>
      {error && <p className="mt-2 text-[0.8125rem] text-danger">{error}</p>}
    </li>
  );
}

function Referrers({ currency, referrals, onPaid }: { currency: string; referrals: AdminReferral[]; onPaid: () => Promise<void> }) {
  const [list, setList] = useState<AdminReferrer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<ReferrerStatus | "all" | "due">("all");
  const load = async () => {
    try {
      setList(await (await getBackend()).admin.listReferrers());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load referrers.");
    }
  };
  useEffect(() => {
    void load();
  }, []);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!list) return <PageLoading />;
  const count = (s: ReferrerStatus) => list.filter((r) => r.status === s).length;
  const owing = list.filter((r) => r.earned > r.paidOut);
  const shown = list.filter((r) => (show === "all" ? true : show === "due" ? r.earned > r.paidOut : r.status === show));
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", `All (${list.length})`],
            ["pending", `Waiting for review (${count("pending")})`],
            ["approved", `Approved (${count("approved")})`],
            ["due", `To pay (${owing.length})`],
            ["rejected", `Rejected (${count("rejected")})`],
            ["suspended", `Suspended (${count("suspended")})`],
          ] as const
        ).map(([v, l]) => (
          <button key={v} type="button" onClick={() => setShow(v)} className={`rounded-full border px-3 py-1 text-[0.8125rem] font-semibold ${show === v ? "border-ink bg-ink text-ivory" : "border-line-strong text-ink"}`}>
            {l}
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="mt-4 space-y-3">
          {shown.map((r) => (
            <ReferrerCard
              key={r.userId}
              r={r}
              currency={currency}
              referrals={referrals}
              onChanged={async () => {
                await load();
                await onPaid();
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-muted">{list.length ? "No referrers here." : "No one has asked to become a referrer yet. Learners ask from Refer a friend in their menu."}</p>
      )}
    </>
  );
}

export default function AdminReferrals() {
  const [settings, setSettings] = useState<ReferralSettings | null>(null);
  const [rows, setRows] = useState<AdminReferral[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "due" | "paying" | "interested" | ReferralStatus>("all");
  const [tab, setTab] = useState<"referrers" | "people">("referrers");
  const loadRows = async () => setRows(await (await getBackend()).admin.listReferrals());

  useEffect(() => {
    void getBackend()
      .then(async (b) => {
        setSettings(await b.getReferralSettings());
        setRows(await b.admin.listReferrals());
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load referrals. Has the referrals migration been run?"));
  }, []);

  const shown = useMemo(
    () =>
      (rows ?? []).filter((r) =>
        filter === "all"
          ? true
          : filter === "due"
            ? due(r) > 0
            : filter === "paying"
              ? r.status === "challenge" || r.status === "enrolled"
              : filter === "interested"
                ? r.status === "applied" || r.status === "registered"
                : r.status === filter,
      ),
    [rows, filter],
  );

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!settings || !rows) return <PageLoading />;

  const currency = settings.currency;
  const dueCount = rows.filter((r) => due(r) > 0).length;
  const earned = rows.reduce((n, r) => n + r.earnings.earned, 0);
  const owed = rows.reduce((n, r) => n + due(r), 0);
  const tiles = [
    { label: "Referred", value: String(rows.length) },
    { label: "Paid for a challenge or programme", value: String(rows.filter((r) => r.status === "challenge" || r.status === "enrolled").length) },
    { label: "Commission earned", value: formatPrice(earned, currency) },
    { label: `Commission due${dueCount ? ` (${dueCount})` : ""}`, value: formatPrice(owed, currency) },
  ];

  return (
    <>
      <AdminHeading title="Referrals" />
      <div className="grid gap-8 xl:grid-cols-[24rem_minmax(0,1fr)] xl:items-start">
        <div className="space-y-4">
          <Settings initial={settings} />
          <p className="text-[0.8125rem] text-muted">
            Learners ask to become referrers from Refer a friend, with their bank details. Once you approve them they get links like{" "}
            <span className="break-all font-mono">{SITE.url}/challenges/…?ref=CODE</span>, which open a registration form with their code filled in. Friends can also type the code. Whoever referred someone first keeps the credit.
          </p>
        </div>
        <div>
          <div role="tablist" aria-label="Referrals" className="mb-5 flex gap-1 border-b border-line">
            {(
              [
                ["referrers", "Referrers"],
                ["people", "Referred people"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`-mb-px border-b-2 px-3 py-2 text-[0.9375rem] font-medium ${tab === k ? "border-brass-dark text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {l}
              </button>
            ))}
          </div>
          {tab === "referrers" ? (
            <Referrers currency={currency} referrals={rows} onPaid={loadRows} />
          ) : (
          <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl border border-line bg-paper p-4">
                <p className="font-serif text-[1.6rem] leading-none">{t.value}</p>
                <p className="mt-1 text-[0.8125rem] text-muted">{t.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {(
              [
                ["all", "All"],
                ["due", `Commission due (${dueCount})`],
                ["paying", "Paid"],
                ["interested", "Applied or registered"],
                ["signed_up", "Signed up only"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => setFilter(v)}
                className={`rounded-full border px-3 py-1 text-[0.8125rem] font-semibold ${filter === v ? "border-ink bg-ink text-ivory" : "border-line-strong text-ink"}`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper p-4 sm:p-5">
            {shown.length ? (
              <table className="w-full text-left text-[0.9375rem]">
                <thead className="text-[0.75rem] uppercase tracking-[0.1em] text-muted">
                  <tr>
                    <th className="pb-2 pr-4 font-semibold">Referred</th>
                    <th className="pb-2 pr-4 font-semibold">By</th>
                    <th className="pb-2 pr-4 font-semibold">Status</th>
                    <th className="pb-2 font-semibold">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((r) => (
                    <Row key={r.id} r={r} currency={currency} onSaved={(n) => setRows((all) => (all ?? []).map((x) => (x.id === n.id ? n : x)))} />
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="py-6 text-center text-muted">{rows.length ? "Nothing matches this filter." : "No referrals yet."}</p>
            )}
          </div>
          </>
          )}
        </div>
      </div>
    </>
  );
}
