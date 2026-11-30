import { useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Flag, Mail, Plus } from "lucide-react";
import { getBackend, type ForumCategoryInput, type ForumOverview, type ForumReport, type ForumStats } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { SITE } from "@/lib/site";
import { Alert, TextArea, TextField } from "@/components/Form";
import { CheckField, SelectField } from "@/components/FormExtras";
import { Button, ButtonLink } from "@/components/Button";
import { CATEGORY_ICONS, ForumText, shortAgo } from "@/components/Forum";
import { AdminHeading } from "./AdminLayout";
import { useAdminData } from "./useAdmin";

/**
 * Admin → Forum: switch the community forum on, set the guidelines, invite learners, review the week's numbers,
 * handle reports and edit the categories.
 */

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <p className="font-serif text-[1.8rem] leading-none">{value}</p>
      <p className="mt-1 text-[0.8125rem] font-medium">{label}</p>
      {note && <p className="mt-0.5 text-[0.75rem] text-muted">{note}</p>}
    </div>
  );
}

function SettingsForm({ overview, onSaved }: { overview: ForumOverview; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(overview.enabled);
  const [guidelines, setGuidelines] = useState(overview.guidelines);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  return (
    <form
      noValidate
      className="space-y-5 rounded-2xl border border-line bg-paper p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (guidelines.trim().length < 20) return setMsg({ tone: "error", text: "Write the guidelines learners agree to before they post." });
        setBusy(true);
        setMsg(null);
        void getBackend()
          .then((b) => b.admin.saveForumSettings({ enabled, guidelines }))
          .then(() => {
            setMsg({ tone: "success", text: enabled ? "Saved. Signed-in learners now see the forum at /community." : "Saved. The forum is off; only admins can see it." });
            onSaved();
          })
          .catch((err: unknown) => setMsg({ tone: "error", text: errorText(err) }))
          .finally(() => setBusy(false));
      }}
    >
      <CheckField
        label="The forum is open to learners"
        hint="Every signed-in learner can read it. They accept the guidelines once before they post. The WhatsApp group stays available alongside it."
        checked={enabled}
        onChange={setEnabled}
      />
      <TextArea label="Community guidelines (one per line)" rows={10} maxLength={4000} value={guidelines} onChange={(e) => setGuidelines(e.target.value)} />
      <div aria-live="polite">{msg && <Alert tone={msg.tone}>{msg.text}</Alert>}</div>
      <Button type="submit" loading={busy}>
        Save
      </Button>
    </form>
  );
}

const INVITE_SUBJECT = "You're invited: the CloudTech Academy community";
const INVITE_BODY = `Hi {{name}},

We've opened the CloudTech Academy community: one place to ask questions, share what you're building, and learn with other students.

Here's how to start:
1. Open ${SITE.url}/community and sign in.
2. Read the guidelines (a minute) and say hello in Introductions: who you are, what you're learning, and one thing you'd like to build this year.
3. Stuck on something? Post in Ask for Help.

Every week there's a new practical challenge, too.

See you inside,
The CloudTech Academy team`;

function Invite({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState(INVITE_SUBJECT);
  const [body, setBody] = useState(INVITE_BODY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const b = await getBackend();
      const ids = (await b.admin.listStudents()).map((s) => s.userId);
      if (!ids.length) throw new Error("There are no students to invite yet.");
      if (!window.confirm(`Email this invitation to all ${ids.length} students?`)) return setBusy(false);
      let sent = 0;
      for (let i = 0; i < ids.length; i += 500) sent += await b.admin.sendMessage(ids.slice(i, i + 500), subject, body);
      setMsg({ tone: "success", text: `Invitation queued for ${sent} ${sent === 1 ? "student" : "students"}. Track it under Emails.` });
      setOpen(false);
    } catch (e) {
      setMsg({ tone: "error", text: errorText(e) });
    }
    setBusy(false);
  };
  return (
    <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <h2 className="font-serif text-[1.25rem]">Invite your students</h2>
      <p className="mt-1 text-[0.9375rem] text-muted">Email every student an invitation to join and introduce themselves.</p>
      {!enabled && <p className="mt-2 text-[0.875rem] text-brass-dark">Open the forum first, so the link works when they click it.</p>}
      {open ? (
        <div className="mt-4 space-y-4">
          <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <TextArea label="Message ({{name}} becomes each student's first name)" rows={12} value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="flex flex-wrap gap-3">
            <Button loading={busy} disabled={!enabled} onClick={() => void send()}>
              <Mail aria-hidden className="h-4 w-4" /> Send to all students
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" className="mt-4" onClick={() => setOpen(true)}>
          <Mail aria-hidden className="h-4 w-4" /> Write the invitation
        </Button>
      )}
      <div aria-live="polite" className="mt-3">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </div>
    </section>
  );
}

function Review({ stats, categoryName }: { stats: ForumStats; categoryName: (id: string | null) => string }) {
  const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}% of ${of}` : undefined);
  return (
    <section aria-labelledby="review-title">
      <h2 id="review-title" className="font-serif text-[1.4rem]">
        This week in the community
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Members" value={stats.members} note={pct(stats.members, stats.learners) ?? "accepted the guidelines"} />
        <Tile label="Active this week" value={stats.active7} note="opened the forum" />
        <Tile label="Returning" value={stats.returning} note="back this week after an earlier visit" />
        <Tile label="Active in 30 days" value={stats.active30} />
        <Tile label="New posts" value={stats.posts7} note="last 7 days" />
        <Tile label="Replies" value={stats.comments7} note="last 7 days" />
        <Tile label="People who posted" value={stats.contributors7} note="last 7 days" />
        <Tile label="Open reports" value={stats.openReports} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paper p-5">
          <h3 className="font-semibold">Most popular posts (30 days)</h3>
          {stats.popular.length ? (
            <ol className="mt-3 space-y-2.5">
              {stats.popular.map((p) => (
                <li key={p.id} className="flex items-baseline justify-between gap-3">
                  <Link to={`/community/post/${p.id}`} className="min-w-0 font-medium hover:text-brass-dark">
                    <span className="block truncate">{p.title}</span>
                    <span className="block text-[0.8125rem] font-normal text-muted">
                      {categoryName(p.categoryId)} · {p.author.name}
                    </span>
                  </Link>
                  <span className="shrink-0 text-[0.8125rem] text-muted">
                    {p.comments} replies · {p.likes} likes
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-muted">No posts yet.</p>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-paper p-5">
          <h3 className="font-semibold">Posts by category (30 days)</h3>
          <ul className="mt-3 space-y-2">
            {stats.categories.map((c) => {
              const max = Math.max(1, ...stats.categories.map((x) => x.posts30));
              return (
                <li key={c.id} className="grid grid-cols-[9rem_minmax(0,1fr)_2rem] items-center gap-3 text-[0.875rem]">
                  <span className="truncate">{c.name}</span>
                  <span className="h-2 rounded-full bg-sand">
                    <span className="block h-2 rounded-full bg-brass" style={{ width: `${(c.posts30 / max) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-muted">{c.posts30}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Reports({ reports, onDone }: { reports: ForumReport[]; onDone: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resolve = async (r: ForumReport, remove: boolean) => {
    setBusy(r.targetId);
    setError(null);
    try {
      await (await getBackend()).admin.resolveForumReport(r.targetType, r.targetId, remove);
      onDone();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(null);
  };
  return (
    <section aria-labelledby="reports-title">
      <h2 id="reports-title" className="flex items-center gap-2 font-serif text-[1.4rem]">
        <Flag aria-hidden className="h-5 w-5 text-brass-dark" /> Reports
      </h2>
      {error && (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      {reports.length ? (
        <ul className="mt-4 space-y-3">
          {reports.map((r) => (
            <li key={`${r.targetType}:${r.targetId}`} className="rounded-2xl border border-line bg-paper p-5">
              <p className="text-[0.8125rem] text-muted">
                A {r.targetType} by <span className="font-semibold text-ink">{r.author.name}</span> in{" "}
                {r.postId ? (
                  <Link
                    to={r.trackId ? `/admin/classroom` : r.courseId ? `/classroom/discussions/${r.postId}` : `/community/post/${r.postId}`}
                    className="font-semibold text-brass-dark"
                  >
                    {r.postTitle}
                  </Link>
                ) : (
                  "a deleted post"
                )}{" "}
                · reported {r.reports > 1 ? `${r.reports} times` : "once"}, {shortAgo(r.createdAt)}
              </p>
              <div className="mt-2 rounded-xl bg-sand/60 p-3 text-[0.9375rem]">{r.alreadyDeleted ? <em className="text-muted">Already deleted</em> : <ForumText text={r.body} />}</div>
              <ul className="mt-2 list-disc pl-5 text-[0.875rem] text-muted">
                {r.reasons.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" loading={busy === r.targetId} onClick={() => void resolve(r, true)}>
                  Remove it
                </Button>
                <Button variant="ghost" disabled={busy === r.targetId} onClick={() => void resolve(r, false)}>
                  Keep it
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">Nothing reported. Learners can report a post or reply from its menu.</p>
      )}
    </section>
  );
}

function CategoryRow({ c, onSaved, isNew }: { c: ForumCategoryInput; onSaved: () => void; isNew?: boolean }) {
  const [form, setForm] = useState(c);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof ForumCategoryInput>(k: K, v: ForumCategoryInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(c);
  return (
    <li className="rounded-xl border border-line bg-paper p-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_6rem]">
        <TextField label="Name" value={form.name} maxLength={60} onChange={(e) => set("name", e.target.value)} />
        <SelectField label="Icon" value={form.icon} onChange={(v) => set("icon", v)}>
          {Object.keys(CATEGORY_ICONS).map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </SelectField>
        <TextField label="Order" type="number" value={form.position} onChange={(e) => set("position", Number(e.target.value) || 0)} />
      </div>
      <div className="mt-3">
        <TextField label="Description" value={form.description} maxLength={200} onChange={(e) => set("description", e.target.value)} />
      </div>
      {isNew && (
        <div className="mt-3 max-w-xs">
          <TextField label="Address" value={form.id} maxLength={40} onChange={(e) => set("id", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} hint={`/community?c=${form.id || "…"}`} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <label className="inline-flex items-center gap-2 text-[0.875rem]">
          <input type="checkbox" checked={form.adminOnly} onChange={(e) => set("adminOnly", e.target.checked)} className="h-4 w-4 accent-[var(--color-brass-dark)]" /> Only admins start posts
        </label>
        <label className="inline-flex items-center gap-2 text-[0.875rem]">
          <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} className="h-4 w-4 accent-[var(--color-brass-dark)]" /> Shown
        </label>
        <span className="flex-1" />
        {error && <span className="text-[0.8125rem] text-danger">{error}</span>}
        <Button
          variant="secondary"
          className="!min-h-9 !py-1.5 text-[0.875rem]"
          disabled={!dirty}
          loading={busy}
          onClick={() => {
            setBusy(true);
            setError(null);
            void getBackend()
              .then((b) => b.admin.saveForumCategory(form))
              .then(onSaved)
              .catch((e: unknown) => setError(errorText(e)))
              .finally(() => setBusy(false));
          }}
        >
          {isNew ? "Add category" : "Save"}
        </Button>
      </div>
    </li>
  );
}

function Categories({ categories, onSaved }: { categories: ForumCategoryInput[]; onSaved: () => void }) {
  const [adding, setAdding] = useState(false);
  const blank: ForumCategoryInput = { id: "", name: "", description: "", icon: "message", adminOnly: false, position: (categories.at(-1)?.position ?? 0) + 1, active: true };
  return (
    <section aria-labelledby="categories-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="categories-title" className="font-serif text-[1.4rem]">
          Categories
        </h2>
        {!adding && (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Plus aria-hidden className="h-4 w-4" /> New category
          </Button>
        )}
      </div>
      <p className="mt-1 text-[0.9375rem] text-muted">Hide a category to retire it; its posts stay readable from links.</p>
      <ul className="mt-4 space-y-3">
        {adding && (
          <CategoryRow
            isNew
            c={blank}
            onSaved={() => {
              setAdding(false);
              onSaved();
            }}
          />
        )}
        {categories.map((c) => (
          <CategoryRow key={`${c.id}:${c.name}:${c.position}:${c.active}:${c.adminOnly}:${c.icon}:${c.description}`} c={c} onSaved={onSaved} />
        ))}
      </ul>
    </section>
  );
}

const PLAN = [
  { when: "Days 1–3", what: "Open the forum, check the guidelines, and pin a welcome post in Announcements (one is there already).", link: { to: "/community?c=announcements", label: "Announcements" } },
  { when: "Days 4–7", what: "Invite your students by email, and post the link in the WhatsApp group. Reply to every introduction.", link: { to: "/community?c=introductions", label: "Introductions" } },
  { when: "Week 2", what: "Post the first Weekly Challenge: a small, practical task with a clear deadline. Pin it.", link: { to: "/community?c=weekly-challenge", label: "Weekly Challenge" } },
  { when: "Week 3", what: "Ask students to share a project in Show Your Work, and give feedback on each one.", link: { to: "/community?c=show-your-work", label: "Show Your Work" } },
  { when: "Week 4", what: "Review the numbers on this page: members, active and returning members, and the popular posts. Do more of what worked.", link: null },
];

export default function AdminForum() {
  const { data, error, reload } = useAdminData(async () => {
    const b = await getBackend();
    const [overview, stats, reports, categories] = await Promise.all([b.getForum(), b.admin.forumStats(), b.admin.listForumReports(), b.admin.listForumCategories()]);
    return { overview, stats, reports, categories };
  });
  if (error) return <Alert tone="error">{`${error} Has the community migration (0029) been run?`}</Alert>;
  if (!data) return <PageLoading />;
  const { overview, stats, reports, categories } = data;
  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "Class discussion";

  return (
    <>
      <AdminHeading title="Forum">
        <ButtonLink to="/community" variant="secondary">
          <ExternalLink aria-hidden className="h-4 w-4" /> Open the forum
        </ButtonLink>
      </AdminHeading>
      <p className={`-mt-2 mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.8125rem] font-semibold ${overview.enabled ? "bg-success-bg text-success" : "bg-sand text-ink"}`}>
        <span className={`h-2 w-2 rounded-full ${overview.enabled ? "bg-success" : "bg-muted"}`} /> {overview.enabled ? "Open to learners" : "Off: only admins can see it"}
      </p>
      <div className="grid gap-8 xl:grid-cols-[26rem_minmax(0,1fr)] xl:items-start">
        <div className="space-y-6">
          <SettingsForm overview={overview} onSaved={() => void reload()} />
          <Invite enabled={overview.enabled} />
          <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
            <h2 className="font-serif text-[1.25rem]">Launch plan</h2>
            <ol className="mt-3 space-y-3">
              {PLAN.map((p) => (
                <li key={p.when} className="text-[0.9375rem]">
                  <span className="font-semibold">{p.when}:</span> {p.what}{" "}
                  {p.link && (
                    <Link to={p.link.to} className="font-semibold text-brass-dark">
                      {p.link.label} →
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div className="space-y-10">
          <Review stats={stats} categoryName={categoryName} />
          <Reports reports={reports} onDone={() => void reload()} />
          <Categories categories={categories} onSaved={() => void reload()} />
        </div>
      </div>
    </>
  );
}
