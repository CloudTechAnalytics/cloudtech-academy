import { useState } from "react";
import { Link, useParams } from "react-router";
import { ChevronDown, ExternalLink, Lock, Plus, Trash2, Unlock, Wand2 } from "lucide-react";
import { getBackend, type Campaign, type CampaignDay, type CampaignDayInput } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { formatDay } from "@/lib/campaigns";
import { Alert, TextArea, TextField } from "@/components/Form";
import { Button } from "@/components/Button";
import { CheckField } from "@/components/FormExtras";
import { AdminHeading } from "./AdminLayout";
import { useAdminData } from "./useAdmin";

/** Admin → Challenges & Promotions → a campaign → Outline: the day-by-day plan participants follow in their room. */

type Msg = { tone: "success" | "error"; text: string } | null;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const resourcesText = (r: CampaignDay["resources"]) => r.map((x) => `${x.label} | ${x.url}`).join("\n");
/** "Label | https://…" per line. A bare link uses the link as its label. */
function parseResources(text: string): CampaignDay["resources"] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [a, b] = l.includes("|") ? l.split("|").map((x) => x.trim()) : [l, l];
      return { label: a || b, url: b };
    });
}

function DayEditor({ day, onSaved, onDeleted, note }: { day: CampaignDayInput; onSaved: (d: CampaignDay) => void; onDeleted: () => void; note: (m: Msg) => void }) {
  const [open, setOpen] = useState(!day.id);
  const [d, setD] = useState(day);
  const [resources, setResources] = useState(resourcesText(day.resources));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CampaignDayInput>(k: K, v: CampaignDayInput[K]) => setD((x) => ({ ...x, [k]: v }));
  const text = (v: string) => (v.trim() ? v : null);

  const save = async (patch: Partial<CampaignDayInput> = {}) => {
    const next = { ...d, ...patch, resources: parseResources(resources) };
    if (next.title.trim().length < 2) return note({ tone: "error", text: `Day ${next.dayNumber}: give it a title.` });
    const bad = [next.sessionUrl, next.recordingUrl, ...next.resources.map((r) => r.url)].find((u) => u && !/^https?:\/\/\S+$/.test(u));
    if (bad) return note({ tone: "error", text: `Day ${next.dayNumber}: "${bad}" isn't a full link. Start links with https://.` });
    setBusy(true);
    note(null);
    try {
      const saved = await (await getBackend()).admin.saveCampaignDay(next);
      setD(saved);
      onSaved(saved);
      note({ tone: "success", text: `Day ${saved.dayNumber} saved${patch.unlocked !== undefined ? (saved.unlocked ? " and unlocked for participants" : " and locked") : ""}.` });
    } catch (e) {
      note({ tone: "error", text: e instanceof Error ? e.message : "Couldn't save the day." });
    }
    setBusy(false);
  };
  const remove = async () => {
    if (d.id && !window.confirm(`Delete day ${d.dayNumber} (${d.title})? Participants' ticks for it are deleted too.`)) return;
    if (d.id) await (await getBackend()).admin.deleteCampaignDay(d.id);
    onDeleted();
  };

  return (
    <li className="rounded-2xl border border-line bg-paper">
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl font-serif text-[1.15rem] ${d.unlocked ? "bg-brass text-night" : "bg-sand text-muted"}`}>{d.dayNumber}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0">
            <span className="block truncate font-semibold">{d.title || "New day"}</span>
            <span className="block text-[0.8125rem] text-muted">
              {d.date ? formatDay(d.date) : "No date"} · {d.unlocked ? "Unlocked: participants see everything" : "Locked: participants see the title only"}
              {d.sessionUrl ? " · class link set" : ""}
              {d.recordingUrl ? " · recording added" : ""}
            </span>
          </span>
          <ChevronDown aria-hidden className={`ml-auto h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {d.id && (
          <Button variant="secondary" className="shrink-0" loading={busy} onClick={() => void save({ unlocked: !d.unlocked })}>
            {d.unlocked ? <Lock aria-hidden className="h-4 w-4" /> : <Unlock aria-hidden className="h-4 w-4" />}
            <span className="hidden sm:inline">{d.unlocked ? "Lock" : "Unlock"}</span>
          </Button>
        )}
      </div>
      {open && (
        <form
          className="grid gap-4 border-t border-line p-4 sm:grid-cols-[7rem_11rem_1fr] sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <TextField label="Day" type="number" min={1} value={d.dayNumber} onChange={(e) => set("dayNumber", Math.max(1, Number(e.target.value) || 1))} />
          <TextField label="Date" type="date" value={d.date ?? ""} onChange={(e) => set("date", e.target.value || null)} />
          <TextField label="Title" value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="Excel: cleaning messy data" />
          <div className="sm:col-span-3">
            <TextArea label="Summary (also shown on the public page)" rows={2} value={d.summary ?? ""} onChange={(e) => set("summary", text(e.target.value))} maxLength={1000} />
          </div>
          <div className="sm:col-span-3">
            <TextArea label="Today's tasks (one per line)" rows={4} value={d.tasks ?? ""} onChange={(e) => set("tasks", text(e.target.value))} maxLength={6000} />
          </div>
          <div className="sm:col-span-3 grid gap-4 sm:grid-cols-2">
            <TextField label="Live class link" type="url" value={d.sessionUrl ?? ""} onChange={(e) => set("sessionUrl", text(e.target.value))} placeholder="https://meet.google.com/…" />
            <TextField label="Recording link" type="url" value={d.recordingUrl ?? ""} onChange={(e) => set("recordingUrl", text(e.target.value))} placeholder="Add after the class" />
          </div>
          <div className="sm:col-span-3">
            <TextArea label="Resources (one per line: Label | link)" rows={3} value={resources} onChange={(e) => setResources(e.target.value)} placeholder={"Sales dataset | https://drive.google.com/…\nSlides | https://…"} />
          </div>
          <div className="sm:col-span-3">
            <CheckField label="Unlocked" checked={d.unlocked} onChange={(v) => set("unlocked", v)} hint="Participants see the tasks, links and resources only when the day is unlocked." />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button type="submit" loading={busy}>
              Save day
            </Button>
            <Button type="button" variant="ghost" className="text-danger" onClick={() => void remove()}>
              <Trash2 aria-hidden className="h-4 w-4" /> Delete
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}

export default function AdminCampaignOutline() {
  const { campaignId = "" } = useParams();
  const { data, error, reload } = useAdminData(async () => {
    const b = await getBackend();
    const [campaigns, days] = await Promise.all([b.admin.listAllCampaigns(), b.admin.listCampaignDays(campaignId)]);
    return { campaign: campaigns.find((c) => c.id === campaignId) ?? null, days };
  });
  const [drafts, setDrafts] = useState<CampaignDayInput[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <PageLoading />;
  const { campaign, days } = data;
  if (!campaign) return <Alert tone="error">Campaign not found.</Alert>;
  const c: Campaign = campaign;
  const numbers = [...days, ...drafts].map((d) => d.dayNumber);
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  const blank = (n: number): CampaignDayInput => ({
    campaignId, dayNumber: n, date: c.startsOn ? addDays(c.startsOn, n - 1) : null, title: "", summary: null, tasks: null,
    sessionUrl: null, recordingUrl: null, resources: [], unlocked: false,
  });
  const span = c.startsOn && c.endsOn ? Math.round((Date.parse(c.endsOn) - Date.parse(c.startsOn)) / 864e5) + 1 : 0;

  const generate = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const b = await getBackend();
      for (let n = 1; n <= span; n++) await b.admin.saveCampaignDay({ ...blank(n), title: `Day ${n}` });
      await reload();
      setMsg({ tone: "success", text: `${span} days created, one per date. Open each to give it a title, tasks and links.` });
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : "Couldn't create the days." });
    }
    setBusy(false);
  };
  const unlocked = days.filter((d) => d.unlocked).length;

  return (
    <>
      <Link to={`/admin/challenges/${c.id}`} className="text-[0.875rem] text-muted hover:text-ink">
        ← {c.title}
      </Link>
      <AdminHeading title="Challenge outline">
        <a href={`/challenges/${c.slug}/room`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-3 text-[0.9375rem] font-semibold text-brass-dark">
          Open the participants' room <ExternalLink aria-hidden className="h-4 w-4" />
        </a>
        <Button onClick={() => setDrafts((x) => [...x, blank(next)])}>
          <Plus aria-hidden className="h-4 w-4" /> Add a day
        </Button>
      </AdminHeading>
      <p className="-mt-2 mb-5 max-w-3xl text-muted">
        Confirmed participants follow this in their challenge room at /challenges/{c.slug}/room. Titles and summaries also appear on the public page as the day-by-day plan.
        Unlock each day when you want participants to see its tasks, class link and resources. {days.length > 0 && `${unlocked} of ${days.length} days unlocked.`}
      </p>
      <div aria-live="polite" className="mb-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </div>
      {days.length === 0 && drafts.length === 0 && (
        <div className="mb-6 rounded-2xl border border-dashed border-line-strong p-8 text-center">
          <p className="font-serif text-[1.3rem]">No outline yet</p>
          <p className="mt-1 text-muted">
            {span > 0 ? `Start with one day per date (${span} days, ${formatDay(c.startsOn!)} to ${formatDay(c.endsOn!)}), or add days one at a time.` : "Add the first day, or set the programme dates on the campaign to create one day per date."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {span > 0 && (
              <Button onClick={() => void generate()} loading={busy}>
                <Wand2 aria-hidden className="h-4 w-4" /> Create {span} days
              </Button>
            )}
            <Button variant="secondary" onClick={() => setDrafts([blank(1)])}>
              <Plus aria-hidden className="h-4 w-4" /> Add a day
            </Button>
          </div>
        </div>
      )}
      <ul className="space-y-3">
        {days.map((d) => (
          <DayEditor key={d.id} day={d} onSaved={() => void reload()} onDeleted={() => void reload()} note={setMsg} />
        ))}
        {drafts.map((d, i) => (
          <DayEditor
            key={`draft-${d.dayNumber}-${i}`}
            day={d}
            onSaved={() => {
              setDrafts((x) => x.filter((y) => y !== d));
              void reload();
            }}
            onDeleted={() => setDrafts((x) => x.filter((y) => y !== d))}
            note={setMsg}
          />
        ))}
      </ul>
    </>
  );
}
