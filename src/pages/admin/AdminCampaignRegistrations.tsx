import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { CheckCircle2, Download, Mail, MessageCircle, Trash2 } from "lucide-react";
import { getBackend, type Campaign, type CampaignRegistration, type CampaignRegistrationStatus } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { PARTICIPANT_STATUSES, REG_STATUSES, SKILL_LEVELS, downloadText, registrationsCsv } from "@/lib/campaigns";
import { formatPrice } from "@/lib/commerce";
import { formatDate } from "@/lib/format";
import { Alert, TextField } from "@/components/Form";
import { Button, buttonClass } from "@/components/Button";
import { AdminHeading } from "./AdminLayout";
import { useAdminData } from "./useAdmin";
import { useReferredBy } from "./useReferredBy";
import { waNumber } from "./AdminApplications";

/** Admin → Challenges & Promotions → Registrations: for one campaign, or all of them. */

type Msg = { tone: "success" | "error"; text: string } | null;
const field = "mt-1.5 block w-full rounded-lg border border-line-strong bg-paper px-3 py-2 text-[0.9375rem]";
const ORDER: CampaignRegistrationStatus[] = ["pending_payment", "payment_submitted", "payment_verified", "confirmed", "cancelled"];

const td = "px-3 py-2.5 align-top";

/** One registration: a table row, and its details and actions in a row underneath when opened. */
function RegistrationRow({ r, c, done, total, onChanged, note, referredBy }: { r: CampaignRegistration; c?: Campaign; done: number; total: number; onChanged: () => Promise<unknown>; note: (m: Msg) => void; referredBy?: string }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(r.status);
  const [amount, setAmount] = useState(String(r.amountPaid ?? r.amountDue));
  const [adminNote, setAdminNote] = useState(r.adminNote ?? "");
  const [busy, setBusy] = useState(false);
  const s = REG_STATUSES[r.status];
  const first = r.fullName.split(" ")[0];
  const wa = `https://wa.me/${waNumber(r.whatsapp)}?text=${encodeURIComponent(`Hello ${first}, this is CloudTech Academy about your registration for ${c?.title ?? "the challenge"} (${r.reference}).`)}`;
  const inChallenge = r.status === "payment_verified" || r.status === "confirmed";

  const save = async (next: CampaignRegistrationStatus) => {
    setBusy(true);
    note(null);
    try {
      const paid = amount.trim() === "" ? null : Number(amount.replace(/,/g, ""));
      if (paid !== null && !(paid >= 0)) throw new Error("Enter the amount received, or leave it empty.");
      if (next === "confirmed" && c?.capacity && c.seatsTaken >= c.capacity && !inChallenge) {
        if (!window.confirm(`${c.title} is already full (${c.capacity} places). Confirm ${r.fullName} anyway?`)) return setBusy(false);
      }
      await (await getBackend()).admin.updateCampaignRegistration(r.id, next, next === "payment_verified" || next === "confirmed" ? paid : r.amountPaid, adminNote);
      await onChanged();
      note({ tone: "success", text: `${r.fullName}: ${REG_STATUSES[next].label.toLowerCase()}.${next === "confirmed" && r.status !== "confirmed" ? " We've emailed their confirmation." : ""}` });
    } catch (e) {
      note({ tone: "error", text: e instanceof Error ? e.message : "Couldn't save." });
    }
    setBusy(false);
  };

  const remove = async () => {
    const paid = inChallenge && (r.amountPaid ?? r.amountDue) > 0;
    const warn = `Delete ${r.fullName}'s registration (${r.reference})?${paid ? " They're marked as paid: their place, payment record and progress will all be removed." : ""} This can't be undone.`;
    if (!window.confirm(warn)) return;
    setBusy(true);
    note(null);
    try {
      await (await getBackend()).admin.deleteCampaignRegistration(r.id);
      await onChanged();
      note({ tone: "success", text: `Deleted ${r.fullName}'s registration.` });
    } catch (e) {
      note({ tone: "error", text: e instanceof Error ? e.message : "Couldn't delete." });
      setBusy(false);
    }
  };

  return (
    <>
      <tr className={`cursor-pointer border-t border-line hover:bg-cream/40 ${open ? "bg-cream/40" : ""}`} onClick={() => setOpen((o) => !o)}>
        <td className={td}>
          <button type="button" aria-expanded={open} className="text-left font-semibold hover:text-brass-dark" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
            {r.fullName}
          </button>
          <div className="font-mono text-[0.75rem] text-muted">{r.reference}</div>
          {referredBy && <div className="text-[0.75rem] font-medium text-brass-dark">Referred by {referredBy}</div>}
        </td>
        <td className={`${td} hidden md:table-cell`}>
          <div className="max-w-[14rem] truncate">{r.email}</div>
          <div className="text-[0.8125rem] text-muted">{r.whatsapp}</div>
        </td>
        <td className={`${td} hidden lg:table-cell text-[0.8125rem]`}>{PARTICIPANT_STATUSES[r.currentStatus]}</td>
        <td className={td}>
          <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${s.cls}`}>{s.label}</span>
          {r.status === "payment_submitted" && r.payerReference && <div className="mt-0.5 max-w-[10rem] truncate text-[0.75rem] text-muted">{r.payerReference}</div>}
        </td>
        <td className={`${td} whitespace-nowrap text-right`}>
          {r.amountDue > 0 ? formatPrice(r.amountDue, r.currency) : "Free"}
          {inChallenge && r.amountPaid !== null && r.amountPaid !== r.amountDue && <div className="text-[0.75rem] text-muted">paid {formatPrice(r.amountPaid, r.currency)}</div>}
        </td>
        <td className={`${td} hidden sm:table-cell`}>
          {inChallenge && total > 0 ? (
            <div className="w-24">
              <div className="h-1.5 rounded-full bg-sand">
                <div className="h-1.5 rounded-full bg-brass" style={{ width: `${Math.round((done / total) * 100)}%` }} />
              </div>
              <div className="mt-1 text-[0.75rem] text-muted">
                {done} / {total} days
              </div>
            </div>
          ) : (
            <span className="text-muted">—</span>
          )}
        </td>
        <td className={`${td} hidden whitespace-nowrap text-[0.8125rem] text-muted lg:table-cell`}>{formatDate(r.createdAt)}</td>
        <td className={`${td} whitespace-nowrap text-right`} onClick={(e) => e.stopPropagation()}>
          {(r.status === "pending_payment" || r.status === "payment_submitted") && (
            <Button className="!min-h-9 !px-3 !py-1.5 text-[0.8125rem]" loading={busy} onClick={() => void save("confirmed")}>
              <CheckCircle2 aria-hidden className="h-4 w-4" /> Confirm
            </Button>
          )}
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            title="Delete registration"
            aria-label={`Delete ${r.fullName}'s registration`}
            className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-lg align-middle text-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
          >
            <Trash2 aria-hidden className="h-4 w-4" />
          </button>
        </td>
      </tr>
      {open && (
        <tr className="bg-cream/40">
          <td colSpan={8} className="px-3 pb-4">
            <div className="rounded-xl border border-line bg-paper p-4">
              <div className="flex flex-wrap gap-2">
                <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}>
                  <MessageCircle aria-hidden className="h-4 w-4" /> WhatsApp {r.whatsapp}
                </a>
                <a href={`mailto:${r.email}?subject=${encodeURIComponent(`Your registration ${r.reference}`)}`} className={buttonClass("secondary")}>
                  <Mail aria-hidden className="h-4 w-4" /> {r.email}
                </a>
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-2 text-[0.9375rem] sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Campaign", c?.title ?? "—"],
                  ["Does now", PARTICIPANT_STATUSES[r.currentStatus]],
                  ["Laptop", r.hasLaptop ? "Yes" : "No"],
                  ["Excel", SKILL_LEVELS[r.excelLevel]],
                  ["Power BI", SKILL_LEVELS[r.powerbiLevel]],
                  ["SQL", SKILL_LEVELS[r.sqlLevel]],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[0.8125rem] text-muted">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
                <div className="sm:col-span-2 lg:col-span-4">
                  <dt className="text-[0.8125rem] text-muted">Hopes to achieve</dt>
                  <dd className="whitespace-pre-line">{r.goal}</dd>
                </div>
                <div className="lg:col-span-2">
                  <dt className="text-[0.8125rem] text-muted">Heard about us</dt>
                  <dd>{r.heardFrom || "—"}</dd>
                  {referredBy && <dd className="mt-1 font-medium text-brass-dark">Referred by {referredBy}</dd>}
                </div>
              </dl>
              {(r.payerReference || r.submittedAt) && (
                <div className="mt-4 rounded-xl border border-brass/40 bg-brass-pale/30 p-3 text-[0.9375rem]">
                  <p className="font-semibold">They say they've paid{r.submittedAt ? ` (${formatDate(r.submittedAt)})` : ""}</p>
                  {r.payerReference && <p>Transfer name or reference: {r.payerReference}</p>}
                  {r.payerNote && <p className="text-muted">“{r.payerNote}”</p>}
                </div>
              )}
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="block text-[0.875rem] font-medium">
                  Status
                  <select className={field} value={status} onChange={(e) => setStatus(e.target.value as CampaignRegistrationStatus)}>
                    {ORDER.map((k) => (
                      <option key={k} value={k}>
                        {REG_STATUSES[k].label}
                      </option>
                    ))}
                  </select>
                </label>
                <TextField label={`Amount received (${r.currency})`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <TextField label="Private note" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="e.g. matched GTB transfer 18 Dec" />
                <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
                  <Button variant="secondary" onClick={() => void save(status)} loading={busy} disabled={status === r.status && adminNote === (r.adminNote ?? "") && amount === String(r.amountPaid ?? r.amountDue)}>
                    Save
                  </Button>
                  <Button variant="secondary" className="!text-red-700" onClick={() => void remove()} disabled={busy}>
                    <Trash2 aria-hidden className="h-4 w-4" /> Delete
                  </Button>
                  <p className="text-[0.8125rem] text-muted">Confirming emails them a link to the challenge room. "Payment verified" records the money without confirming the place yet.</p>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function AdminCampaignRegistrations() {
  const { campaignId } = useParams();
  const { data, error, reload } = useAdminData(async () => {
    const b = await getBackend();
    const [campaigns, registrations] = await Promise.all([b.admin.listAllCampaigns(), b.admin.listCampaignRegistrations(campaignId)]);
    // Progress through each campaign's outline, for the campaigns these registrations belong to.
    const ids = [...new Set(registrations.map((r) => r.campaignId))];
    const per = await Promise.all(ids.map(async (id) => [id, await b.admin.campaignProgress(id), (await b.admin.listCampaignDays(id)).length] as const));
    const progress: Record<string, number> = Object.assign({}, ...per.map(([, p]) => p));
    const dayCount: Record<string, number> = Object.fromEntries(per.map(([id, , n]) => [id, n]));
    return { campaigns, registrations, progress, dayCount };
  });
  const [msg, setMsg] = useState<Msg>(null);
  const referredBy = useReferredBy();
  const [status, setStatus] = useState<CampaignRegistrationStatus | "">("");
  const [campaign, setCampaign] = useState(campaignId ?? "");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.registrations ?? []).filter(
      (r) =>
        (!campaign || r.campaignId === campaign) &&
        (!status || r.status === status) &&
        (!term || [r.fullName, r.email, r.whatsapp, r.reference, r.payerReference ?? ""].some((v) => v.toLowerCase().includes(term))),
    );
  }, [data, campaign, status, q]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <PageLoading />;
  const { campaigns, registrations, progress, dayCount } = data;
  const current = campaigns.find((c) => c.id === campaignId);
  const scoped = registrations.filter((r) => !campaign || r.campaignId === campaign);
  const count = (s: CampaignRegistrationStatus) => scoped.filter((r) => r.status === s).length;
  const live = scoped.filter((r) => r.status !== "cancelled").length;
  const verified = count("payment_verified") + count("confirmed");
  const scopedCampaign = campaigns.find((c) => c.id === campaign);
  const left = scopedCampaign?.capacity != null ? Math.max(0, scopedCampaign.capacity - scopedCampaign.seatsTaken) : null;
  const revenue = scoped.filter((r) => r.status === "payment_verified" || r.status === "confirmed").reduce((n, r) => n + (r.amountPaid ?? r.amountDue), 0);

  const exportCsv = () => {
    const name = scopedCampaign?.slug ?? "all-challenges";
    downloadText(registrationsCsv(list, campaigns), `${name}-registrations-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <>
      <Link to={current ? `/admin/challenges/${current.id}` : "/admin/challenges"} className="text-[0.875rem] text-muted hover:text-ink">
        ← {current ? current.title : "All campaigns"}
      </Link>
      <AdminHeading title={current ? `Registrations: ${current.title}` : "Challenge registrations"}>
        {current && (
          <Link to={`/admin/challenges/${current.id}/outline`} className={buttonClass("secondary")}>
            Outline
          </Link>
        )}
        <Button variant="secondary" onClick={exportCsv} disabled={!list.length}>
          <Download aria-hidden className="h-4 w-4" /> Export CSV ({list.length})
        </Button>
      </AdminHeading>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Registrations", live],
          ["Pending payment", count("pending_payment")],
          ["To verify", count("payment_submitted")],
          ["Verified / confirmed", verified],
          ["Places left", left ?? (scopedCampaign ? "No limit" : "—")],
          ["Revenue verified", formatPrice(revenue, scopedCampaign?.currency ?? "NGN")],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-paper px-4 py-3">
            <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-muted">{k}</p>
            <p className="mt-1 font-serif text-[1.5rem] leading-none">{v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {ORDER.map((s) => (
          <button key={s} type="button" onClick={() => setStatus(status === s ? "" : s)} className={`rounded-full border px-3 py-1 text-[0.8125rem] ${status === s ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>
            {REG_STATUSES[s].label} · {count(s)}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {!campaignId && (
          <select className={field} value={campaign} onChange={(e) => setCampaign(e.target.value)} aria-label="Campaign">
            <option value="">All campaigns</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
        <input className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone or reference" aria-label="Search" />
      </div>

      <div aria-live="polite" className="mt-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </div>

      {list.length ? (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full text-left text-[0.9375rem]">
            <thead className="bg-cream/50 text-[0.75rem] font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5">Participant</th>
                <th className="hidden px-3 py-2.5 md:table-cell">Contact</th>
                <th className="hidden px-3 py-2.5 lg:table-cell">Does now</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Fee</th>
                <th className="hidden px-3 py-2.5 sm:table-cell">Progress</th>
                <th className="hidden px-3 py-2.5 lg:table-cell">Registered</th>
                <th className="px-3 py-2.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <RegistrationRow
                  key={`${r.id}${r.updatedAt}`}
                  r={r}
                  c={campaigns.find((c) => c.id === r.campaignId)}
                  done={progress[r.id] ?? 0}
                  total={dayCount[r.campaignId] ?? 0}
                  onChanged={reload}
                  note={setMsg}
                  referredBy={referredBy[r.email.toLowerCase()]}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 text-muted">{registrations.length ? "No registrations match." : "No registrations yet. Share the campaign's page to get the first ones."}</p>
      )}
    </>
  );
}
