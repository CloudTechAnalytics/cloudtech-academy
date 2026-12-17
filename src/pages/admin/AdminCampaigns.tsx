import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Archive, CalendarRange, Copy, ExternalLink, Eye, EyeOff, Pencil, Plus, Star, Trash2, Users } from "lucide-react";
import { getBackend, type Campaign, type CampaignStats, type CampaignStatus } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { CAMPAIGN_CATEGORIES, CAMPAIGN_STATUSES, REG_STATE_LABEL, dateRange, duplicateOf, priceLabel, registrationState } from "@/lib/campaigns";
import { formatPrice } from "@/lib/commerce";
import { Alert } from "@/components/Form";
import { Button, ButtonLink } from "@/components/Button";
import { AdminHeading } from "./AdminLayout";
import { useAdminData } from "./useAdmin";

/** Admin → Challenges & Promotions: every campaign with its numbers, and the actions to run it. */

type Msg = { tone: "success" | "error"; text: string } | null;
const STATUS_CLS: Record<CampaignStatus, string> = {
  draft: "bg-sand text-ink",
  published: "bg-success-bg text-success",
  unpublished: "bg-brass-pale text-brass-deeper",
  archived: "bg-line text-muted",
};
const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 1000) / 10}%` : "–");

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-paper px-4 py-3">
      <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 font-serif text-[1.6rem] leading-none">{value}</p>
      {note && <p className="mt-1 text-[0.75rem] text-muted">{note}</p>}
    </div>
  );
}

function CampaignRow({ c, st, all, onChanged, note }: { c: Campaign; st?: CampaignStats; all: Campaign[]; onChanged: () => Promise<unknown>; note: (m: Msg) => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const state = registrationState({ ...c, seatsTaken: st?.seatsTaken ?? c.seatsTaken });
  const spots = c.capacity !== null ? Math.max(0, c.capacity - (st?.seatsTaken ?? 0)) : null;
  const regs = st?.registrations ?? 0;

  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    note(null);
    try {
      const text = await fn();
      await onChanged();
      if (text) note({ tone: "success", text });
    } catch (e) {
      note({ tone: "error", text: e instanceof Error ? e.message : "Something went wrong." });
    }
    setBusy(false);
  };
  const setStatus = (status: CampaignStatus) =>
    run(async () => {
      if (status === "published" && (!c.shortDescription?.trim() || !c.startsOn)) {
        throw new Error("Add a short description and a start date before publishing. Open Edit to fill them in.");
      }
      const { id, seatsTaken: _s, currentPrice: _p, registrationState: _r, createdAt: _c, updatedAt: _u, ...rest } = c;
      void _s; void _p; void _r; void _c; void _u;
      await (await getBackend()).admin.saveCampaign({ ...rest, id, status });
      return `${c.title}: ${CAMPAIGN_STATUSES[status].toLowerCase()}.`;
    });
  const toggleFeatured = () =>
    run(async () => {
      const { id, seatsTaken: _s, currentPrice: _p, registrationState: _r, createdAt: _c, updatedAt: _u, ...rest } = c;
      void _s; void _p; void _r; void _c; void _u;
      await (await getBackend()).admin.saveCampaign({ ...rest, id, isFeatured: !c.isFeatured });
      return c.isFeatured ? `${c.title} is no longer featured.` : `${c.title} is now the featured campaign.`;
    });
  const duplicate = () =>
    run(async () => {
      const copy = await (await getBackend()).admin.saveCampaign(duplicateOf(c, all.map((x) => x.slug)));
      navigate(`/admin/challenges/${copy.id}`, { state: { duplicated: true } });
    });
  const remove = () => {
    if (!window.confirm(`Delete ${c.title}? This can't be undone.`)) return;
    void run(async () => {
      await (await getBackend()).admin.deleteCampaign(c.id);
      return "Campaign deleted.";
    });
  };

  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-paper">
      <div className="grid gap-4 p-4 sm:grid-cols-[8rem_1fr] sm:p-5">
        {c.coverImage ? (
          <img src={c.coverImage} alt="" className="hidden aspect-[4/3] w-full rounded-lg border border-line object-cover sm:block" />
        ) : (
          <div aria-hidden className="hidden aspect-[4/3] w-full rounded-lg bg-night-2 sm:block" />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${STATUS_CLS[c.status]}`}>{CAMPAIGN_STATUSES[c.status]}</span>
            {c.status === "published" && <span className="text-[0.8125rem] text-muted">{REG_STATE_LABEL[state]}</span>}
            {c.isFeatured && (
              <span className="inline-flex items-center gap-1 text-[0.75rem] font-semibold text-brass-dark">
                <Star aria-hidden className="h-3.5 w-3.5 fill-current" /> Featured
              </span>
            )}
            <span className="text-[0.75rem] text-muted">{CAMPAIGN_CATEGORIES[c.category]}</span>
          </div>
          <h3 className="mt-1.5 font-serif text-[1.3rem] leading-snug">
            <Link to={`/admin/challenges/${c.id}`} className="hover:text-brass-dark">
              {c.title}
            </Link>
          </h3>
          <p className="text-[0.8125rem] text-muted">
            /challenges/{c.slug} · {dateRange(c) ?? "No dates yet"} · {priceLabel(c)}
            {[c.showOnDashboard && "dashboard", c.showBanner && "site banner", c.showOnHomepage && "homepage"].filter(Boolean).length > 0 &&
              ` · shown on ${[c.showOnDashboard && "dashboard", c.showBanner && "site banner", c.showOnHomepage && "homepage"].filter(Boolean).join(", ")}`}
            {c.visibility === "students" && " · signed-in students only"}
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-[0.8125rem] sm:grid-cols-6">
            {[
              ["Registered", regs],
              ["Pending", (st?.pending ?? 0) + (st?.submitted ?? 0)],
              ["Verified", st?.verified ?? 0],
              ["Places left", spots ?? "∞"],
              ["Page views", st?.views ?? 0],
              ["Conversion", pct(regs, st?.views ?? 0)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-cream/40 px-2.5 py-1.5">
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t border-line bg-cream/20 px-3 py-2">
        <Link to={`/admin/challenges/${c.id}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand">
          <Pencil aria-hidden className="h-4 w-4" /> Edit
        </Link>
        <Link to={`/admin/challenges/${c.id}/registrations`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand">
          <Users aria-hidden className="h-4 w-4" /> Registrations{st?.submitted ? ` (${st.submitted} to verify)` : ""}
        </Link>
        <Link to={`/admin/challenges/${c.id}/outline`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand">
          <CalendarRange aria-hidden className="h-4 w-4" /> Outline
        </Link>
        <a href={`/challenges/${c.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand">
          <ExternalLink aria-hidden className="h-4 w-4" /> {c.status === "published" ? "View page" : "Preview"}
        </a>
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
        {c.status !== "published" ? (
          <button type="button" disabled={busy} onClick={() => void setStatus("published")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold text-success hover:bg-success-bg disabled:opacity-50">
            <Eye aria-hidden className="h-4 w-4" /> Publish
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void setStatus("unpublished")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand disabled:opacity-50">
            <EyeOff aria-hidden className="h-4 w-4" /> Unpublish
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => void toggleFeatured()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand disabled:opacity-50">
          <Star aria-hidden className="h-4 w-4" /> {c.isFeatured ? "Unfeature" : "Feature"}
        </button>
        <button type="button" disabled={busy} onClick={() => void duplicate()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand disabled:opacity-50">
          <Copy aria-hidden className="h-4 w-4" /> Duplicate
        </button>
        {c.status !== "archived" && (
          <button type="button" disabled={busy} onClick={() => void setStatus("archived")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold hover:bg-sand disabled:opacity-50">
            <Archive aria-hidden className="h-4 w-4" /> Archive
          </button>
        )}
        {regs === 0 && (st?.cancelled ?? 0) === 0 && (
          <button type="button" disabled={busy} onClick={remove} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold text-danger hover:bg-danger/10 disabled:opacity-50">
            <Trash2 aria-hidden className="h-4 w-4" /> Delete
          </button>
        )}
      </div>
    </li>
  );
}

export default function AdminCampaigns() {
  const { data, error, reload } = useAdminData(async () => {
    const b = await getBackend();
    const [campaigns, stats] = await Promise.all([b.admin.listAllCampaigns(), b.admin.campaignStats()]);
    return { campaigns, stats };
  });
  const [msg, setMsg] = useState<Msg>(null);
  const [showArchived, setShowArchived] = useState(false);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <PageLoading />;
  const { campaigns, stats } = data;
  const of = (id: string) => stats.find((s) => s.campaignId === id);
  const list = campaigns.filter((c) => showArchived || c.status !== "archived");
  const total = stats.reduce(
    (t, s) => ({
      regs: t.regs + s.registrations,
      pending: t.pending + s.pending + s.submitted,
      verified: t.verified + s.verified,
      revenue: t.revenue + s.revenue,
      views: t.views + s.views,
      impressions: t.impressions + s.impressions,
      clicks: t.clicks + s.clicks,
    }),
    { regs: 0, pending: 0, verified: 0, revenue: 0, views: 0, impressions: 0, clicks: 0 },
  );
  const archived = campaigns.filter((c) => c.status === "archived").length;

  return (
    <>
      <AdminHeading title="Challenges & Promotions">
        <ButtonLink to="/admin/challenges/registrations" variant="secondary">
          All registrations
        </ButtonLink>
        <ButtonLink to="/admin/challenges/new">
          <Plus aria-hidden className="h-4 w-4" /> Create campaign
        </ButtonLink>
      </AdminHeading>
      <p className="-mt-2 mb-6 max-w-3xl text-muted">
        Each campaign gets its own landing page at /challenges/…, a registration form and, if you choose, a card on the student dashboard, a banner across the site and a place on the homepage.
      </p>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Stat label="Registrations" value={total.regs} />
        <Stat label="Awaiting payment" value={total.pending} />
        <Stat label="Verified" value={total.verified} />
        <Stat label="Revenue verified" value={formatPrice(total.revenue)} />
        <Stat label="Page views" value={total.views} />
        <Stat label="Card clicks" value={total.clicks} note={`${pct(total.clicks, total.impressions)} of ${total.impressions} impressions`} />
        <Stat label="Conversion" value={pct(total.regs, total.views)} note="registrations ÷ page views" />
      </div>

      <div aria-live="polite" className="mb-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </div>

      {list.length ? (
        <ul className="space-y-4">
          {list.map((c) => (
            <CampaignRow key={`${c.id}${c.updatedAt}`} c={c} st={of(c.id)} all={campaigns} onChanged={reload} note={setMsg} />
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong p-10 text-center">
          <p className="font-serif text-[1.4rem]">No campaigns yet</p>
          <p className="mt-2 text-muted">Create your first challenge: its landing page, registration form and promotion come with it.</p>
          <ButtonLink to="/admin/challenges/new" className="mt-5">
            <Plus aria-hidden className="h-4 w-4" /> Create campaign
          </ButtonLink>
        </div>
      )}
      {archived > 0 && (
        <Button variant="ghost" className="mt-4" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? "Hide archived" : `Show ${archived} archived`}
        </Button>
      )}
    </>
  );
}
