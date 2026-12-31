import { useEffect, useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Mail, Trash2 } from "lucide-react";
import { getBackend, type IntroductionRequest, type IntroductionStatus } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { Alert } from "@/components/Form";
import { Button } from "@/components/Button";
import { AdminHeading } from "./AdminLayout";

/** Where the form lives, on the CloudTech Analytics website. */
const FORM_URL = "https://www.cloudtechanalytics.com/meet-cloudtech";

const STATUSES: { value: IntroductionStatus; label: string; hint: string }[] = [
  { value: "new", label: "New", hint: "Not contacted yet" },
  { value: "contacted", label: "Contacted", hint: "You've emailed or messaged them" },
  { value: "scheduled", label: "Scheduled", hint: "They have a Zoom date" },
  { value: "closed", label: "Closed", hint: "Done, or no longer relevant" },
];

const panel = "rounded-2xl border border-line bg-paper p-5 sm:p-6";

function csv(rows: IntroductionRequest[]) {
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const head = ["Date", "Name", "Email", "Organisation", "Country", "Interests", "Message", "Status", "Note"];
  const body = rows.map((r) =>
    [r.createdAt.slice(0, 10), r.name, r.email, r.organisation ?? "", r.country, r.interests.join("; "), r.message ?? "", r.status, r.adminNote ?? ""].map(cell).join(","),
  );
  return [head.map(cell).join(","), ...body].join("\n");
}

function RequestCard({ r, onChange, onDelete }: { r: IntroductionRequest; onChange: (patch: { status: IntroductionStatus; adminNote: string }) => Promise<void>; onDelete: () => Promise<void> }) {
  const [status, setStatus] = useState<IntroductionStatus>(r.status);
  const [note, setNote] = useState(r.adminNote ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = status !== r.status || note.trim() !== (r.adminNote ?? "");
  const save = async () => {
    setBusy(true);
    try {
      await onChange({ status, adminNote: note });
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={panel}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-serif text-[1.25rem] leading-tight">{r.name}</p>
          <p className="mt-1 text-[0.875rem] text-muted">
            {[r.organisation, r.country].filter(Boolean).join(" · ")}
          </p>
          <a href={`mailto:${r.email}`} className="mt-1 inline-flex items-center gap-1.5 break-all text-[0.875rem] font-medium text-brass-dark hover:underline">
            <Mail aria-hidden className="h-3.5 w-3.5 shrink-0" /> {r.email}
          </a>
        </div>
        <p className="shrink-0 text-[0.8125rem] text-subtle">
          {formatDate(r.createdAt)}
          {r.updatedAt.slice(0, 16) !== r.createdAt.slice(0, 16) && <span className="block">Updated {formatDate(r.updatedAt)}</span>}
        </p>
      </div>

      <ul className="mt-4 flex flex-wrap gap-1.5">
        {r.interests.map((i) => (
          <li key={i} className="rounded-full border border-line-strong bg-sand px-2.5 py-0.5 text-[0.75rem] text-ink/80">
            {i}
          </li>
        ))}
      </ul>
      {r.message && <p className="mt-4 whitespace-pre-line rounded-lg bg-sand/60 p-3 text-[0.9rem] leading-relaxed text-ink/90">{r.message}</p>}

      <div className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
        <label className="text-[0.8125rem] font-medium">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as IntroductionStatus)} className="mt-1 block w-full rounded-lg border border-line-strong bg-paper px-3 py-2 text-[0.9rem]">
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.8125rem] font-medium">
          Your note
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1500} placeholder="e.g. Invited to the 15 Jan session" className="mt-1 block w-full rounded-lg border border-line-strong bg-paper px-3 py-2 text-[0.9rem]" />
        </label>
        <div className="flex gap-2">
          <Button onClick={save} disabled={!dirty || busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
          <button
            type="button"
            onClick={async () => {
              if (window.confirm(`Delete ${r.name}'s request? This can't be undone.`)) await onDelete();
            }}
            className="inline-flex items-center justify-center rounded-lg border border-line-strong px-3 text-muted hover:border-danger hover:text-danger"
            aria-label={`Delete ${r.name}'s request`}
          >
            <Trash2 aria-hidden className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

export default function AdminIntroductions() {
  const [rows, setRows] = useState<IntroductionRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<IntroductionStatus | "all">("all");
  const [interest, setInterest] = useState("");
  const [copied, setCopied] = useState(false);

  const load = async () => {
    try {
      setRows(await (await getBackend()).admin.listIntroductions());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the requests.");
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const interests = useMemo(() => [...new Set((rows ?? []).flatMap((r) => r.interests))].sort(), [rows]);
  const shown = useMemo(
    () => (rows ?? []).filter((r) => (filter === "all" || r.status === filter) && (!interest || r.interests.includes(interest))),
    [rows, filter, interest],
  );

  if (!rows && !error) return <PageLoading />;

  const count = (s: IntroductionStatus) => (rows ?? []).filter((r) => r.status === s).length;
  const countries = new Set((rows ?? []).map((r) => r.country.trim().toLowerCase())).size;

  const copyEmails = async () => {
    await navigator.clipboard.writeText(shown.map((r) => r.email).join(", "));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([csv(shown)], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `zoom-interest-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <AdminHeading title="Zoom interest">
        <a href={FORM_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-4 py-2 text-[0.875rem] font-semibold hover:border-ink/40">
          Open the form <ExternalLink aria-hidden className="h-4 w-4" />
        </a>
      </AdminHeading>

      <p className="-mt-4 mb-6 max-w-2xl text-[0.9375rem] text-muted">
        People who asked for an introductory Zoom conversation on the CloudTech website's Meet CloudTech page. Everyone here agreed to be contacted.
      </p>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Requests", (rows ?? []).length],
          ["Not contacted yet", count("new")],
          ["Scheduled", count("scheduled")],
          ["Countries", countries],
        ].map(([label, n]) => (
          <div key={label} className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-subtle">{label}</p>
            <p className="mt-1 font-serif text-[1.75rem]">{n}</p>
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {([{ value: "all", label: "All" }, ...STATUSES] as { value: IntroductionStatus | "all"; label: string }[]).map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setFilter(s.value)}
              aria-pressed={filter === s.value}
              className={`rounded-full border px-3 py-1 text-[0.8125rem] ${filter === s.value ? "border-ink bg-ink text-paper" : "border-line-strong text-ink/80 hover:border-ink/40"}`}
            >
              {s.label}
              {s.value !== "all" && ` (${count(s.value)})`}
            </button>
          ))}
        </div>
        {interests.length > 0 && (
          <select value={interest} onChange={(e) => setInterest(e.target.value)} aria-label="Filter by interest" className="rounded-lg border border-line-strong bg-paper px-3 py-1.5 text-[0.875rem]">
            <option value="">Every interest</option>
            {interests.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        )}
        {shown.length > 0 && (
          <div className="flex gap-2 sm:ml-auto">
            <button type="button" onClick={copyEmails} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[0.8125rem] font-semibold hover:border-ink/40">
              <Copy aria-hidden className="h-3.5 w-3.5" /> {copied ? "Copied" : `Copy ${shown.length} ${shown.length === 1 ? "email" : "emails"}`}
            </button>
            <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[0.8125rem] font-semibold hover:border-ink/40">
              <Download aria-hidden className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line-strong p-8 text-center text-[0.9375rem] text-muted">
          {(rows ?? []).length === 0 ? "No requests yet. Share the Meet CloudTech page and they'll appear here." : "Nothing matches these filters."}
        </p>
      ) : (
        <ul className="space-y-4">
          {shown.map((r) => (
            <RequestCard
              key={`${r.id}:${r.status}:${r.adminNote ?? ""}`}
              r={r}
              onChange={async (patch) => {
                try {
                  await (await getBackend()).admin.updateIntroduction(r.id, patch);
                  await load();
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Couldn't save.");
                }
              }}
              onDelete={async () => {
                try {
                  await (await getBackend()).admin.deleteIntroduction(r.id);
                  await load();
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Couldn't delete.");
                }
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}
