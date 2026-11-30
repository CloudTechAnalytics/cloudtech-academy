import { useEffect, useMemo, useState } from "react";
import { getBackend, type AdminReferral, type ReferralSettings, type ReferralStatus } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { SITE } from "@/lib/site";
import { Alert, TextArea, TextField } from "@/components/Form";
import { CheckField } from "@/components/FormExtras";
import { Button } from "@/components/Button";
import { AdminHeading } from "./AdminLayout";

/**
 * Admin → Referrals: switch the referral programme on, say what the reward is, and see who referred whom. The status
 * (signed up, applied, enrolled) comes from the applications and enrolments themselves. Rewards are paid by hand,
 * then marked paid here.
 */

const STATUS: Record<ReferralStatus, { label: string; tone: string }> = {
  signed_up: { label: "Signed up", tone: "bg-sand text-ink" },
  applied: { label: "Applied", tone: "bg-brass-pale text-brass-dark" },
  enrolled: { label: "Enrolled", tone: "bg-success-bg text-success" },
};

function Settings({ initial }: { initial: ReferralSettings }) {
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (form.enabled && !form.reward.trim()) return setMsg({ tone: "error", text: "Say what the reward is before switching the programme on." });
    setBusy(true);
    setMsg(null);
    try {
      await (await getBackend()).admin.saveReferralSettings(form);
      setMsg({ tone: "success", text: form.enabled ? "Saved. Learners now see Refer a friend in their menu and dashboard." : "Saved. The programme is off, so learners don't see it." });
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
        hint="Learners get a personal link at /refer. Friends count when they create an account or apply within 30 days."
        checked={form.enabled}
        onChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
      />
      <TextField
        label="The reward, in words"
        value={form.reward}
        maxLength={200}
        onChange={(e) => setForm((f) => ({ ...f, reward: e.target.value }))}
        hint="Exactly what you'll give, e.g. “NGN 10,000 for every friend who enrolls in a Professional Programme”. Only promise what you'll pay."
      />
      <TextArea label="Terms (optional)" rows={3} maxLength={1000} value={form.terms ?? ""} onChange={(e) => setForm((f) => ({ ...f, terms: e.target.value || null }))} />
      <div aria-live="polite">{msg && <Alert tone={msg.tone}>{msg.text}</Alert>}</div>
      <Button type="submit" loading={busy}>
        Save
      </Button>
    </form>
  );
}

function Row({ r, onSaved }: { r: AdminReferral; onSaved: (r: AdminReferral) => void }) {
  const [note, setNote] = useState(r.rewardNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = async (paid: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await (await getBackend()).admin.setReferralReward(r.id, paid, note);
      onSaved({ ...r, rewardPaid: paid, rewardNote: note.trim() || null });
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
        {r.programme && <p className="mt-1 text-[0.8125rem] text-muted">{r.programme}</p>}
      </td>
      <td className="py-3">
        {r.status === "enrolled" ? (
          <div className="space-y-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note, e.g. paid by transfer 12 Jan"
              aria-label={`Reward note for ${r.fullName ?? r.email}`}
              className="w-full min-w-[12rem] rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[0.875rem]"
            />
            <div className="flex items-center gap-3">
              <span className={`text-[0.8125rem] font-semibold ${r.rewardPaid ? "text-success" : "text-brass-dark"}`}>{r.rewardPaid ? "Reward paid" : "Reward due"}</span>
              <Button variant="secondary" className="!min-h-8 !px-3 !py-1 text-[0.8125rem]" loading={busy} onClick={() => void set(!r.rewardPaid)}>
                {r.rewardPaid ? "Mark unpaid" : "Mark paid"}
              </Button>
            </div>
            {error && <p className="text-[0.8125rem] text-danger">{error}</p>}
          </div>
        ) : (
          <span className="text-[0.8125rem] text-muted">Not yet: they haven't enrolled.</span>
        )}
      </td>
    </tr>
  );
}

export default function AdminReferrals() {
  const [settings, setSettings] = useState<ReferralSettings | null>(null);
  const [rows, setRows] = useState<AdminReferral[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | ReferralStatus | "due">("all");

  useEffect(() => {
    void getBackend()
      .then(async (b) => {
        setSettings(await b.getReferralSettings());
        setRows(await b.admin.listReferrals());
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load referrals. Has the referrals migration been run?"));
  }, []);

  const shown = useMemo(
    () => (rows ?? []).filter((r) => (filter === "all" ? true : filter === "due" ? r.status === "enrolled" && !r.rewardPaid : r.status === filter)),
    [rows, filter],
  );

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!settings || !rows) return <PageLoading />;

  const due = rows.filter((r) => r.status === "enrolled" && !r.rewardPaid).length;
  const tiles = [
    { label: "Referred", value: rows.length },
    { label: "Applied", value: rows.filter((r) => r.status !== "signed_up").length },
    { label: "Enrolled", value: rows.filter((r) => r.status === "enrolled").length },
    { label: "Rewards due", value: due },
  ];

  return (
    <>
      <AdminHeading title="Referrals" />
      <div className="grid gap-8 xl:grid-cols-[24rem_minmax(0,1fr)] xl:items-start">
        <div className="space-y-4">
          <Settings initial={settings} />
          <p className="text-[0.8125rem] text-muted">
            Learners share links like <span className="font-mono">{SITE.url}/live?ref=CODE</span>. The person who referred someone first keeps the credit.
          </p>
        </div>
        <div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl border border-line bg-paper p-4">
                <p className="font-serif text-[1.8rem] leading-none">{t.value}</p>
                <p className="mt-1 text-[0.8125rem] text-muted">{t.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {(
              [
                ["all", "All"],
                ["due", `Rewards due (${due})`],
                ["enrolled", "Enrolled"],
                ["applied", "Applied"],
                ["signed_up", "Signed up"],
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
                    <th className="pb-2 font-semibold">Reward</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((r) => (
                    <Row key={r.id} r={r} onSaved={(n) => setRows((all) => (all ?? []).map((x) => (x.id === n.id ? n : x)))} />
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="py-6 text-center text-muted">{rows.length ? "Nothing matches this filter." : "No referrals yet."}</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
