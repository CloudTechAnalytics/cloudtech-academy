import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { getBackend, type Campaign, type CampaignCategory, type CampaignFaq, type CampaignInput, type CampaignStatus } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { CAMPAIGN_CATEGORIES, CAMPAIGN_STATUSES, DELIVERY_FORMATS, currentPrice, emptyCampaign, registrationState, slugify, validateCampaign } from "@/lib/campaigns";
import { Alert, TextArea, TextField } from "@/components/Form";
import { Button, ButtonLink } from "@/components/Button";
import { CheckField, ImageField, SelectField } from "@/components/FormExtras";
import { CampaignCard } from "@/components/CampaignPromo";
import { AdminHeading } from "./AdminLayout";

/** Admin → Challenges & Promotions → Create / Edit. Everything the landing page, the cards and the form show. */

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <legend className="px-1 font-serif text-[1.25rem]">{title}</legend>
      {note && <p className="-mt-1 mb-4 text-[0.875rem] text-muted">{note}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
const Wide = ({ children }: { children: ReactNode }) => <div className="sm:col-span-2">{children}</div>;

/** Lagos has no daylight saving: always UTC+1. datetime-local values are Lagos wall-clock time. */
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 3600e3).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? new Date(`${v}:00+01:00`).toISOString() : null);
const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v.replace(/,/g, "")));
const text = (v: string) => (v.trim() ? v : null);

type Lists = { tools: string; audience: string; outcomes: string; benefits: string; activities: string };
const listsOf = (c: CampaignInput): Lists => ({
  tools: c.tools.join(", "),
  audience: c.audience.join("\n"),
  outcomes: c.outcomes.join("\n"),
  benefits: c.benefits.join("\n"),
  activities: c.activities.join("\n"),
});
const strip = (c: Campaign): CampaignInput => {
  const { seatsTaken: _s, currentPrice: _p, registrationState: _r, createdAt: _c, updatedAt: _u, ...rest } = c;
  void _s; void _p; void _r; void _c; void _u;
  return rest;
};

export default function AdminCampaignForm() {
  const { campaignId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const editing = !!campaignId;
  const [c, setC] = useState<CampaignInput>(emptyCampaign());
  const [l, setL] = useState<Lists>(listsOf(emptyCampaign()));
  const [slugEdited, setSlugEdited] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(
    (location.state as { duplicated?: boolean } | null)?.duplicated ? { tone: "success", text: "Duplicated as a draft. Change the title, dates and prices, then publish." } : null,
  );
  const [busy, setBusy] = useState(false);
  const [seatsTaken, setSeatsTaken] = useState(0);

  useEffect(() => {
    if (!campaignId) return;
    void getBackend()
      .then((b) => b.admin.listAllCampaigns())
      .then((all) => {
        const found = all.find((x) => x.id === campaignId);
        if (!found) return setLoadError("Campaign not found.");
        setC(strip(found));
        setL(listsOf(found));
        setSeatsTaken(found.seatsTaken);
        setSlugEdited(true);
        setLoaded(true);
      })
      .catch((e: unknown) => setLoadError(e instanceof Error ? e.message : "Couldn't load the campaign."));
  }, [campaignId]);

  const set = <K extends keyof CampaignInput>(k: K, v: CampaignInput[K]) => {
    setC((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  const setList = (k: keyof Lists, v: string) => setL((x) => ({ ...x, [k]: v }));
  const setFaq = (i: number, f: Partial<CampaignFaq>) => set("faqs", c.faqs.map((x, j) => (j === i ? { ...x, ...f } : x)));

  const input = useMemo<CampaignInput>(
    () => ({
      ...c,
      tools: l.tools.split(/[,\n]/).map((x) => x.trim()).filter(Boolean),
      audience: lines(l.audience),
      outcomes: lines(l.outcomes),
      benefits: lines(l.benefits),
      activities: lines(l.activities),
      faqs: c.faqs.map((f) => ({ q: f.q.trim(), a: f.a.trim() })).filter((f) => f.q && f.a),
    }),
    [c, l],
  );
  const preview = useMemo<Campaign>(
    () => ({
      ...input,
      id: campaignId ?? "preview",
      title: input.title || "Your campaign title",
      createdAt: "",
      updatedAt: "",
      seatsTaken,
      currentPrice: currentPrice(input),
      registrationState: registrationState({ ...input, status: "published", seatsTaken }),
    }),
    [input, campaignId, seatsTaken],
  );

  const save = async (status?: CampaignStatus) => {
    setMsg(null);
    const toSave = { ...input, ...(status ? { status } : {}) };
    const e = validateCampaign(toSave);
    setErrors(e);
    if (Object.keys(e).length) {
      setMsg({ tone: "error", text: "Check the highlighted fields." });
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return;
    }
    setBusy(true);
    try {
      const saved = await (await getBackend()).admin.saveCampaign({ ...toSave, id: campaignId });
      setC(strip(saved));
      setL(listsOf(saved));
      setMsg({ tone: "success", text: saved.status === "published" ? "Saved and live." : `Saved as ${CAMPAIGN_STATUSES[saved.status].toLowerCase()}.` });
      if (!editing) navigate(`/admin/challenges/${saved.id}`, { replace: true });
    } catch (err) {
      setMsg({ tone: "error", text: err instanceof Error ? err.message : "Couldn't save the campaign." });
    }
    setBusy(false);
  };

  if (loadError)
    return (
      <>
        <AdminHeading title="Campaign" />
        <Alert tone="error">{loadError}</Alert>
        <Link to="/admin/challenges" className="mt-4 inline-block font-semibold text-brass-dark">
          ← All campaigns
        </Link>
      </>
    );
  if (!loaded) return <PageLoading />;

  return (
    <div>
      <Link to="/admin/challenges" className="text-[0.875rem] text-muted hover:text-ink">
        ← All campaigns
      </Link>
      <AdminHeading title={editing ? "Edit campaign" : "Create campaign"}>
        {editing && (
          <>
            <ButtonLink to={`/admin/challenges/${campaignId}/outline`} variant="secondary">
              Outline
            </ButtonLink>
            <ButtonLink to={`/admin/challenges/${campaignId}/registrations`} variant="secondary">
              Registrations
            </ButtonLink>
            <a href={`/challenges/${c.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-3 text-[0.9375rem] font-semibold text-brass-dark">
              {c.status === "published" ? "View page" : "Preview page"} <ExternalLink aria-hidden className="h-4 w-4" />
            </a>
          </>
        )}
      </AdminHeading>

      <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          noValidate
        >
          <Section title="Basic information">
            <Wide>
              <TextField
                label="Campaign title"
                value={c.title}
                onChange={(e) => {
                  set("title", e.target.value);
                  if (!slugEdited) set("slug", slugify(e.target.value));
                }}
                error={errors.title}
                placeholder="January 2027 Data Challenge"
              />
            </Wide>
            <Wide>
              <TextField label="Short headline" value={c.headline ?? ""} onChange={(e) => set("headline", text(e.target.value))} maxLength={200} placeholder="14 days. Excel, Power BI and SQL. One real portfolio project." />
            </Wide>
            <Wide>
              <TextArea label="Short description (cards and search results)" rows={2} value={c.shortDescription ?? ""} onChange={(e) => set("shortDescription", text(e.target.value))} error={errors.shortDescription} maxLength={400} />
            </Wide>
            <Wide>
              <TextArea label="Full programme description" rows={7} value={c.description ?? ""} onChange={(e) => set("description", text(e.target.value))} maxLength={12000} />
              <p className="mt-1 text-[0.8125rem] text-muted">Leave a blank line between paragraphs.</p>
            </Wide>
            <TextField
              label="URL slug"
              value={c.slug}
              onChange={(e) => {
                setSlugEdited(true);
                set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
              }}
              error={errors.slug}
              hint={`academy.cloudtechanalytics.com/challenges/${c.slug || "…"}`}
            />
            <SelectField label="Programme category" value={c.category} onChange={(v) => set("category", v as CampaignCategory)}>
              {(Object.keys(CAMPAIGN_CATEGORIES) as CampaignCategory[]).map((k) => (
                <option key={k} value={k}>
                  {CAMPAIGN_CATEGORIES[k]}
                </option>
              ))}
            </SelectField>
            <Wide>
              <ImageField label="Cover image / promotional flyer" value={c.coverImage} onChange={(v) => set("coverImage", v)} hint="PNG, JPEG or WebP, up to 2 MB. A 1200 × 630 image also makes the best link preview." />
            </Wide>
            <TextField label="Promotional video (optional)" type="url" value={c.videoUrl ?? ""} onChange={(e) => set("videoUrl", text(e.target.value))} error={errors.videoUrl} placeholder="https://youtube.com/watch?v=…" />
            <TextField label="Learning tools" value={l.tools} onChange={(e) => setList("tools", e.target.value)} hint="Separate with commas: Excel, Power BI, SQL" />
          </Section>

          <Section title="Programme information">
            <TextField label="Programme start date" type="date" value={c.startsOn ?? ""} onChange={(e) => set("startsOn", e.target.value || null)} error={errors.startsOn} />
            <TextField label="Programme end date" type="date" value={c.endsOn ?? ""} onChange={(e) => set("endsOn", e.target.value || null)} error={errors.endsOn} />
            <TextField label="Registration opens (Lagos time)" type="datetime-local" value={toLocal(c.registrationOpens)} onChange={(e) => set("registrationOpens", fromLocal(e.target.value))} hint="Empty: open as soon as it's published." />
            <TextField label="Registration closes (Lagos time)" type="datetime-local" value={toLocal(c.registrationCloses)} onChange={(e) => set("registrationCloses", fromLocal(e.target.value))} error={errors.registrationCloses} hint="Empty: open until the programme ends." />
            <TextField label="Live session time" value={c.sessionTime ?? ""} onChange={(e) => set("sessionTime", text(e.target.value))} maxLength={200} placeholder="Mon–Fri, 7–9pm WAT" />
            <SelectField label="Delivery format" value={c.deliveryFormat} onChange={(v) => set("deliveryFormat", v as Campaign["deliveryFormat"])}>
              {(Object.keys(DELIVERY_FORMATS) as Campaign["deliveryFormat"][]).map((k) => (
                <option key={k} value={k}>
                  {DELIVERY_FORMATS[k]}
                </option>
              ))}
            </SelectField>
            {c.deliveryFormat !== "online" && (
              <Wide>
                <TextField label="Venue / location" value={c.location ?? ""} onChange={(e) => set("location", text(e.target.value))} maxLength={300} />
              </Wide>
            )}
            <TextField label="Maximum participants" type="number" min={1} value={c.capacity ?? ""} onChange={(e) => set("capacity", numOrNull(e.target.value))} error={errors.capacity} hint="Empty: no limit. Counts verified and confirmed places." />
            <TextField label="Participants' WhatsApp link" type="url" value={c.whatsappUrl ?? ""} onChange={(e) => set("whatsappUrl", text(e.target.value))} error={errors.whatsappUrl} hint="Group invite or wa.me link. Empty: the Academy's WhatsApp." />
            <Wide>
              <TextArea label="Target audience (one per line)" rows={3} value={l.audience} onChange={(e) => setList("audience", e.target.value)} placeholder={"Graduates and NYSC members starting a data career\nProfessionals who want to report with Power BI"} />
            </Wide>
            <Wide>
              <TextArea label="Learning outcomes (one per line)" rows={4} value={l.outcomes} onChange={(e) => setList("outcomes", e.target.value)} />
            </Wide>
            <Wide>
              <TextArea label="Programme benefits (one per line)" rows={3} value={l.benefits} onChange={(e) => setList("benefits", e.target.value)} placeholder={"A certificate of completion\nA portfolio project reviewed by an instructor"} />
            </Wide>
            <Wide>
              <TextArea label="Projects and practical activities (one per line)" rows={4} value={l.activities} onChange={(e) => setList("activities", e.target.value)} />
            </Wide>
          </Section>

          <Section title="Pricing and payment" note="Leave the regular price empty for a free campaign. Each person's amount is fixed when they register.">
            <TextField label={`Regular price (${c.currency})`} inputMode="decimal" value={c.price ?? ""} onChange={(e) => set("price", numOrNull(e.target.value))} error={errors.price} />
            <TextField label={`Early-bird price (${c.currency})`} inputMode="decimal" value={c.earlyPrice ?? ""} onChange={(e) => set("earlyPrice", numOrNull(e.target.value))} error={errors.earlyPrice} hint="Optional. Must be below the regular price." />
            <TextField label="Early-bird deadline (Lagos time)" type="datetime-local" value={toLocal(c.earlyDeadline)} onChange={(e) => set("earlyDeadline", fromLocal(e.target.value))} hint="Empty: the early-bird price runs until registration closes." />
            <TextField label="Promotional pricing note" value={c.pricingNote ?? ""} onChange={(e) => set("pricingNote", text(e.target.value))} maxLength={400} placeholder="Save ₦5,000 when you register before 31 December." />
            <Wide>
              <TextArea label="Payment instructions" rows={3} value={c.paymentInstructions ?? ""} onChange={(e) => set("paymentInstructions", text(e.target.value))} maxLength={2000} />
              <p className="mt-1 text-[0.8125rem] text-muted">Shown with your bank accounts (Admin → Payments). Payment verification happens on the Registrations page.</p>
            </Wide>
          </Section>

          <Section title="Frequently asked questions">
            <Wide>
              <div className="space-y-4">
                {c.faqs.map((f, i) => (
                  <div key={i} className="rounded-xl border border-line p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-1 space-y-3">
                        <TextField label={`Question ${i + 1}`} value={f.q} onChange={(e) => setFaq(i, { q: e.target.value })} />
                        <TextArea label="Answer" rows={2} value={f.a} onChange={(e) => setFaq(i, { a: e.target.value })} />
                      </div>
                      <button type="button" onClick={() => set("faqs", c.faqs.filter((_, j) => j !== i))} aria-label={`Remove question ${i + 1}`} className="mt-7 rounded-lg p-2 text-danger hover:bg-danger/10">
                        <Trash2 aria-hidden className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <Button type="button" variant="secondary" onClick={() => set("faqs", [...c.faqs, { q: "", a: "" }])}>
                  <Plus aria-hidden className="h-4 w-4" /> Add a question
                </Button>
              </div>
            </Wide>
          </Section>

          <Section title="Display settings">
            <CheckField label="Show on the student dashboard" checked={c.showOnDashboard} onChange={(v) => set("showOnDashboard", v)} hint="A card learners can dismiss." />
            <CheckField label="Show a banner across the public website" checked={c.showBanner} onChange={(v) => set("showBanner", v)} hint="A slim strip above the menu. Use for one campaign at a time." />
            <CheckField label="Show on the Academy homepage" checked={c.showOnHomepage} onChange={(v) => set("showOnHomepage", v)} />
            <CheckField label="Featured campaign" checked={c.isFeatured} onChange={(v) => set("isFeatured", v)} hint="Gets the large card on the dashboard and goes first in lists." />
            <SelectField label="Who can see it" value={c.visibility} onChange={(v) => set("visibility", v as Campaign["visibility"])}>
              <option value="public">Everyone (public)</option>
              <option value="students">Signed-in students only</option>
            </SelectField>
            <SelectField label="Publication status" value={c.status} onChange={(v) => set("status", v as CampaignStatus)}>
              {(Object.keys(CAMPAIGN_STATUSES) as CampaignStatus[]).map((k) => (
                <option key={k} value={k}>
                  {CAMPAIGN_STATUSES[k]}
                </option>
              ))}
            </SelectField>
          </Section>

          <div aria-live="polite">{msg && <Alert tone={msg.tone}>{msg.text}</Alert>}</div>
          <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap gap-3 border-t border-line bg-cream/95 px-1 py-3 backdrop-blur">
            <Button type="submit" loading={busy}>
              Save
            </Button>
            {c.status !== "published" && (
              <Button type="button" variant="secondary" loading={busy} onClick={() => void save("published")}>
                Save and publish
              </Button>
            )}
            {editing && (
              <a href={`/challenges/${c.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-3 text-[0.9375rem] font-semibold text-brass-dark">
                Preview the page <ExternalLink aria-hidden className="h-4 w-4" />
              </a>
            )}
          </div>
        </form>

        <aside className="xl:sticky xl:top-6 xl:self-start">
          <p className="mb-3 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">Card preview</p>
          <div className="pointer-events-none" aria-hidden>
            <CampaignCard c={preview} place="list" />
          </div>
          <p className="mt-3 text-[0.8125rem] text-muted">
            {editing ? "Save, then use Preview the page to see the full landing page. Drafts are visible only to admins." : "Save the draft to preview the full landing page."}
          </p>
        </aside>
      </div>
    </div>
  );
}
