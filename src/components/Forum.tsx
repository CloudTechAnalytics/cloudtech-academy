import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import {
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  CornerDownRight,
  Flag,
  Hand,
  Heart,
  HelpCircle,
  Lock,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Pin,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  X,
} from "lucide-react";
import { getBackend, type ClassSession, type ForumCategory, type ForumComment, type ForumOverview, type ForumPost, type ForumPostInput, type ForumTarget, type ForumThread } from "@/lib/backend";
import { formatDate } from "@/lib/format";
import { Button, buttonClass } from "@/components/Button";
import { Alert, TextArea, TextField } from "@/components/Form";
import { SelectField } from "@/components/FormExtras";

/**
 * The Academy's discussion board, shared by the community (/community) and each programme's class discussions
 * (/classroom/<programme>/discussions): the feed, the post composer, a post with its replies, and the guidelines
 * learners accept before they take part.
 */

/* ================================================================ small pieces */

export const CATEGORY_ICONS: Record<string, typeof MessageCircle> = {
  megaphone: Megaphone,
  wave: Hand,
  help: HelpCircle,
  sparkles: Sparkles,
  trophy: Trophy,
  briefcase: Briefcase,
  message: MessageCircle,
};
export const categoryIcon = (icon: string | undefined) => CATEGORY_ICONS[icon ?? ""] ?? MessageCircle;

const errorText = (e: unknown, fallback = "Something went wrong. Try again.") => (e instanceof Error ? e.message : fallback);

/** "just now", "5m", "3h", "2d", then a date. */
export function shortAgo(iso: string) {
  const mins = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h ago`;
  if (mins < 7 * 24 * 60) return `${Math.floor(mins / 1440)}d ago`;
  return formatDate(iso);
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

export function Avatar({ name, team, size = "md" }: { name: string; team?: boolean; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${size === "sm" ? "h-8 w-8 text-[0.75rem]" : "h-10 w-10 text-[0.875rem]"} ${team ? "bg-night text-brass-light" : "bg-brass-pale text-brass-dark"}`}
    >
      {initials(name)}
    </span>
  );
}

function Byline({ name, team, completed, at, edited }: { name: string; team: boolean; completed?: boolean; at: string; edited?: string | null }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8125rem]">
      <span className="font-semibold text-ink">{name}</span>
      {team && <span className="rounded-full bg-night px-2 py-px text-[0.6875rem] font-semibold text-brass-light">Academy team</span>}
      {completed && !team && (
        <span title="Has finished this course" className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-px text-[0.6875rem] font-semibold text-success">
          <BadgeCheck aria-hidden className="h-3 w-3" /> Completed
        </span>
      )}
      <span className="text-muted">
        <time dateTime={at} title={new Date(at).toLocaleString("en-GB")}>
          {shortAgo(at)}
        </time>
        {edited ? " · edited" : ""}
      </span>
    </span>
  );
}

/** Plain text with paragraphs, **bold** and links. Nothing else is interpreted, so posts can't inject markup. */
export function ForumText({ text, className = "" }: { text: string; className?: string }) {
  const inline = (line: string, key: string): ReactNode[] =>
    line.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g).map((part, i) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>;
      if (/^https?:\/\//.test(part))
        return (
          <a key={`${key}-${i}`} href={part} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all font-medium text-brass-dark underline underline-offset-2">
            {part}
          </a>
        );
      return <Fragment key={`${key}-${i}`}>{part}</Fragment>;
    });
  return (
    <div className={`space-y-3 leading-relaxed ${className}`}>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-line break-words">
          {para.split("\n").map((line, j, all) => (
            <Fragment key={j}>
              {inline(line, `${i}-${j}`)}
              {j < all.length - 1 && "\n"}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}

/* ================================================================ data */

/** The forum's front page data. Opening it counts as a visit. */
/** The learner's own switch for reply emails. Saves as soon as it changes. */
export function ReplyEmails({ on, onChanged }: { on: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const change = async (next: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await (await getBackend()).setForumEmailReplies(next);
      onChanged();
    } catch (e) {
      setError(errorText(e, "Couldn't save that. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="text-[0.875rem]">
      <label className="inline-flex cursor-pointer items-center gap-2 text-muted">
        <input type="checkbox" checked={on} disabled={busy} onChange={(e) => void change(e.target.checked)} className="h-4 w-4 accent-[var(--color-brass-dark)]" />
        Email me when someone replies to my posts or comments
      </label>
      {error && <p className="mt-1 text-danger">{error}</p>}
    </div>
  );
}

export function useForum() {
  const [overview, setOverview] = useState<ForumOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setOverview(await (await getBackend()).getForum());
    } catch (e) {
      setError(errorText(e, "Couldn't load the community."));
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { overview, error, reload };
}

/* ================================================================ guidelines */

export function Guidelines({ text, onAccepted, compact }: { text: string; onAccepted?: () => void; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      await (await getBackend()).acceptForumGuidelines();
      onAccepted?.();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };
  return (
    <section aria-labelledby="guidelines-title" className={`rounded-2xl border border-brass/40 bg-brass-pale/30 ${compact ? "p-4" : "p-5 sm:p-6"}`}>
      <h2 id="guidelines-title" className="font-serif text-[1.25rem]">
        Community guidelines
      </h2>
      {onAccepted && <p className="mt-1 text-[0.9375rem] text-muted">Read these once, then you can post, reply and react.</p>}
      <ol className="mt-3 space-y-1.5 text-[0.9375rem] leading-relaxed">
        {text
          .split("\n")
          .filter((l) => l.trim())
          .map((l, i) => (
            <li key={i}>{l}</li>
          ))}
      </ol>
      {onAccepted && (
        <>
          {error && (
            <div className="mt-3">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          <Button className="mt-4" loading={busy} onClick={() => void accept()}>
            <CheckCircle2 aria-hidden className="h-4 w-4" /> I agree, let me take part
          </Button>
        </>
      )}
    </section>
  );
}

/* ================================================================ the composer */

type Place =
  | { kind: "community"; categories: ForumCategory[]; defaultCategory?: string | null }
  | { kind: "class"; trackId: string; batchId?: string | null; sessions: ClassSession[] }
  | { kind: "course"; courseId: string; courseTitle: string };

export function Composer({ place, isAdmin, onPosted, onCancel }: { place: Place; isAdmin: boolean; onPosted: (id: string) => void; onCancel?: () => void }) {
  const writable = place.kind === "community" ? place.categories.filter((c) => isAdmin || !c.adminOnly) : [];
  const [categoryId, setCategoryId] = useState(() => {
    if (place.kind !== "community") return "";
    const d = writable.find((c) => c.id === place.defaultCategory);
    return d?.id ?? writable.find((c) => c.id === "introductions")?.id ?? writable[0]?.id ?? "";
  });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [minComments, setMinComments] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessions = place.kind === "class" ? [...place.sessions].sort((a, b) => b.startsAt.localeCompare(a.startsAt)) : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return setError("Give your post a title.");
    if (body.trim().length < 2) return setError("Write something in your post.");
    setBusy(true);
    setError(null);
    try {
      const input: ForumPostInput =
        place.kind === "community"
          ? { categoryId, title, body }
          : place.kind === "course"
            ? { courseId: place.courseId, title, body }
            : { trackId: place.trackId, batchId: place.batchId ?? null, title, body, sessionId: sessionId || null, minComments: sessionId ? minComments : null };
      onPosted(await (await getBackend()).createForumPost(input));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4 rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-serif text-[1.3rem]">{place.kind === "community" ? "Start a post" : place.kind === "course" ? `Ask or share in ${place.courseTitle}` : "Start a discussion"}</h2>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" aria-label="Close">
            <X aria-hidden className="h-5 w-5" />
          </button>
        )}
      </div>
      {place.kind === "community" && (
        <SelectField label="Category" value={categoryId} onChange={setCategoryId} hint={writable.find((c) => c.id === categoryId)?.description}>
          {writable.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
      )}
      <TextField label="Title" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder={place.kind === "class" ? "e.g. Week 3: what was your biggest takeaway?" : place.kind === "course" ? "e.g. Lesson 4: my loop only runs once. What am I missing?" : "e.g. How do I remove duplicates in Excel?"} />
      <TextArea label="Your post" rows={6} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} />
      <p className="-mt-2 text-[0.8125rem] text-muted">Links work. Wrap words in **double asterisks** to make them bold.</p>
      {place.kind === "class" && isAdmin && (
        <div className="rounded-xl border border-line bg-sand/50 p-4">
          <SelectField
            label="Counts as attendance for (optional)"
            value={sessionId}
            onChange={setSessionId}
            hint="Students who comment enough times are marked present for that class. It never changes a mark that's already there."
          >
            <option value="">Not linked to a class</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {new Date(s.startsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </option>
            ))}
          </SelectField>
          {sessionId && (
            <div className="mt-3 max-w-[14rem]">
              <TextField label="Comments needed" type="number" min={1} max={20} value={minComments} onChange={(e) => setMinComments(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
            </div>
          )}
        </div>
      )}
      <div aria-live="polite">{error && <Alert tone="error">{error}</Alert>}</div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy}>
          Post
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

/* ================================================================ the feed */

function AttendanceChip({ a }: { a: NonNullable<ForumPost["attendance"]> }) {
  return a.counted ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-[0.75rem] font-semibold text-success">
      <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> Attendance counted
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-brass-pale px-2.5 py-0.5 text-[0.75rem] font-semibold text-brass-dark">
      Comment {a.minComments}× for attendance · {Math.min(a.myComments, a.minComments)}/{a.minComments}
    </span>
  );
}

export function PostCard({ post, href, category }: { post: ForumPost; href: string; category?: ForumCategory }) {
  const Icon = categoryIcon(category?.icon);
  return (
    <li className={`relative rounded-2xl border bg-paper p-4 transition-colors hover:border-line-strong sm:p-5 ${post.isPinned ? "border-brass/50" : "border-line"}`}>
      <div className="flex gap-3">
        <Avatar name={post.author.name} team={post.author.team} />
        <div className="min-w-0 flex-1">
          <Byline name={post.author.name} team={post.author.team} completed={post.author.completed} at={post.createdAt} />
          <h3 className={`mt-1 font-semibold leading-snug ${post.deleted ? "italic text-muted" : "text-[1.0625rem]"}`}>
            <Link to={href} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none">
              {post.title}
            </Link>
          </h3>
          {post.body && <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{post.body.replace(/\*\*/g, "")}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.8125rem] text-muted">
            {post.isPinned && (
              <span className="inline-flex items-center gap-1 font-semibold text-brass-dark">
                <Pin aria-hidden className="h-3.5 w-3.5" /> Pinned
              </span>
            )}
            {category && (
              <span className="inline-flex items-center gap-1">
                <Icon aria-hidden className="h-3.5 w-3.5" /> {category.name}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <MessagesSquare aria-hidden className="h-3.5 w-3.5" /> {post.comments} {post.comments === 1 ? "reply" : "replies"}
            </span>
            <span className={`inline-flex items-center gap-1 ${post.likedByMe ? "text-danger" : ""}`}>
              <Heart aria-hidden className={`h-3.5 w-3.5 ${post.likedByMe ? "fill-current" : ""}`} /> {post.likes}
            </span>
            {post.isLocked && (
              <span className="inline-flex items-center gap-1">
                <Lock aria-hidden className="h-3.5 w-3.5" /> Closed
              </span>
            )}
            {post.comments > 0 && <span>Active {shortAgo(post.lastActivityAt)}</span>}
            {post.attendance && <AttendanceChip a={post.attendance} />}
          </div>
        </div>
      </div>
    </li>
  );
}

/** A searchable list of posts in one place, with "Load more". */
export function PostFeed({
  query,
  hrefFor,
  categories = [],
  empty,
  refreshKey,
}: {
  query: { categoryId?: string | null; trackId?: string | null; courseId?: string | null };
  hrefFor: (id: string) => string;
  categories?: ForumCategory[];
  empty: ReactNode;
  refreshKey?: number;
}) {
  const [posts, setPosts] = useState<ForumPost[] | null>(null);
  const [more, setMore] = useState(false);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { categoryId = null, trackId = null, courseId = null } = query;

  useEffect(() => {
    let alive = true;
    setPosts(null);
    setError(null);
    void getBackend()
      .then((b) => b.listForumPosts({ categoryId, trackId, courseId, search: term }))
      .then((p) => {
        if (!alive) return;
        setPosts(p);
        setMore(p.length >= 20);
      })
      .catch((e: unknown) => alive && setError(errorText(e, "Couldn't load posts.")));
    return () => {
      alive = false;
    };
  }, [categoryId, trackId, courseId, term, refreshKey]);

  const loadMore = async () => {
    const last = posts?.filter((p) => !p.isPinned).at(-1) ?? posts?.at(-1);
    if (!last) return;
    const next = await (await getBackend()).listForumPosts({ categoryId, trackId, courseId, search: term, before: last.lastActivityAt });
    setPosts((p) => [...(p ?? []), ...next.filter((n) => !p?.some((x) => x.id === n.id))]);
    setMore(next.length >= 20);
  };
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  return (
    <div>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(search.trim());
        }}
        className="flex gap-2"
      >
        <label className="relative flex-1">
          <span className="sr-only">Search posts</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!e.target.value) setTerm("");
            }}
            placeholder="Search posts"
            className="h-11 w-full rounded-xl border border-line-strong bg-paper pl-9 pr-3 text-[0.9375rem]"
          />
        </label>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      {!posts && !error && <p className="mt-6 text-muted">Loading posts…</p>}
      {posts && (posts.length ? (
        <ul className="mt-4 space-y-3">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} href={hrefFor(p.id)} category={p.categoryId ? byId.get(p.categoryId) : undefined} />
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-line-strong p-8 text-center text-muted">{term ? `Nothing matches “${term}”.` : empty}</div>
      ))}
      {more && (
        <div className="mt-4 text-center">
          <Button variant="secondary" onClick={() => void loadMore()}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}

/* ================================================================ a post and its replies */

function LikeButton({ liked, count, onToggle, label }: { liked: boolean; count: number; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={liked}
      aria-label={`${liked ? "Unlike" : "Like"} ${label} (${count})`}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[0.8125rem] font-semibold transition-colors hover:bg-sand ${liked ? "text-danger" : "text-muted"}`}
    >
      <Heart aria-hidden className={`h-4 w-4 ${liked ? "fill-current" : ""}`} /> {count}
    </button>
  );
}

function ReportForm({ type, id, onDone }: { type: ForumTarget; id: string; onDone: (msg: string | null) => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-2 flex flex-wrap items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        void getBackend()
          .then((b) => b.reportForumItem(type, id, reason))
          .then(() => onDone("Thanks. The Academy team will take a look."))
          .catch((err: unknown) => {
            setError(errorText(err));
            setBusy(false);
          });
      }}
    >
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        placeholder="What's wrong with it?"
        aria-label="Why you're reporting this"
        className="h-9 min-w-[14rem] flex-1 rounded-lg border border-line-strong bg-paper px-3 text-[0.875rem]"
      />
      <Button type="submit" variant="secondary" className="!min-h-9 !py-1 text-[0.8125rem]" loading={busy}>
        Report
      </Button>
      <Button type="button" variant="ghost" className="!min-h-9 !py-1 text-[0.8125rem]" onClick={() => onDone(null)}>
        Cancel
      </Button>
      {error && <p className="w-full text-[0.8125rem] text-danger">{error}</p>}
    </form>
  );
}

function ReplyBox({ onSend, placeholder, autoFocus, onCancel }: { onSend: (body: string) => Promise<void>; placeholder: string; autoFocus?: boolean; onCancel?: () => void }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!body.trim()) return;
        setBusy(true);
        setError(null);
        onSend(body)
          .then(() => setBody(""))
          .catch((err: unknown) => setError(errorText(err)))
          .finally(() => setBusy(false));
      }}
    >
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        maxLength={5000}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-xl border border-line-strong bg-paper px-3 py-2.5 text-[0.9375rem] leading-relaxed"
      />
      {error && <p className="text-[0.8125rem] text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" loading={busy} disabled={!body.trim()} className="!min-h-9 !py-1.5 text-[0.875rem]">
          Reply
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" className="!min-h-9 !py-1.5 text-[0.875rem]" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function CommentItem({
  c,
  replies,
  canTakePart,
  isAdmin,
  locked,
  run,
  onReply,
}: {
  c: ForumComment;
  replies?: ForumComment[];
  canTakePart: boolean;
  isAdmin: boolean;
  locked: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
  onReply?: (body: string) => Promise<void>;
}) {
  const [replying, setReplying] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  return (
    <li>
      <div className="flex gap-3">
        <Avatar name={c.deleted ? "?" : c.author.name} team={c.author.team && !c.deleted} size="sm" />
        <div className="min-w-0 flex-1">
          {c.deleted ? (
            <p className="rounded-xl bg-sand/70 px-3 py-2 text-[0.9375rem] italic text-muted">This message was deleted</p>
          ) : (
            <>
              <div className="rounded-xl bg-sand/60 px-3.5 py-2.5">
                <Byline name={c.author.name} team={c.author.team} completed={c.author.completed && !c.deleted} at={c.createdAt} />
                <ForumText text={c.body} className="mt-1 text-[0.9375rem]" />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                <LikeButton liked={c.likedByMe} count={c.likes} label="comment" onToggle={() => void run(() => getBackend().then((b) => b.toggleForumLike("comment", c.id)))} />
                {onReply && canTakePart && (!locked || isAdmin) && (
                  <button type="button" onClick={() => setReplying((r) => !r)} className="rounded-lg px-2 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-sand hover:text-ink">
                    Reply
                  </button>
                )}
                {(c.mine || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => window.confirm("Delete this comment? It will show as “This message was deleted”.") && void run(() => getBackend().then((b) => b.deleteForumItem("comment", c.id)))}
                    className="rounded-lg px-2 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-sand hover:text-danger"
                  >
                    Delete
                  </button>
                )}
                {!c.mine && canTakePart && (
                  <button type="button" onClick={() => setReporting((r) => !r)} className="rounded-lg px-2 py-1 text-[0.8125rem] text-muted hover:bg-sand hover:text-ink">
                    Report
                  </button>
                )}
              </div>
              {reporting && (
                <ReportForm
                  type="comment"
                  id={c.id}
                  onDone={(m) => {
                    setReporting(false);
                    setNote(m);
                  }}
                />
              )}
              {note && <p className="mt-1 text-[0.8125rem] text-success">{note}</p>}
            </>
          )}
          {replies && replies.length > 0 && (
            <ul className="mt-3 space-y-3 border-l-2 border-line pl-3 sm:pl-4">
              {replies.map((r) => (
                <CommentItem key={r.id} c={r} canTakePart={canTakePart} isAdmin={isAdmin} locked={locked} run={run} />
              ))}
            </ul>
          )}
          {replying && onReply && (
            <div className="mt-3 flex gap-2 border-l-2 border-line pl-3 sm:pl-4">
              <CornerDownRight aria-hidden className="mt-2 h-4 w-4 shrink-0 text-muted" />
              <div className="flex-1">
                <ReplyBox
                  autoFocus
                  placeholder={`Reply to ${c.author.name}`}
                  onCancel={() => setReplying(false)}
                  onSend={async (body) => {
                    await onReply(body);
                    setReplying(false);
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * One post and its replies. canTakePart is false until the learner accepts the guidelines (or is muted); the
 * guidelines card is shown in its place.
 */
export function PostView({
  postId,
  overview,
  backHref,
  backLabel,
  category,
  onGuidelinesAccepted,
  onGone,
  onLoaded,
}: {
  postId: string;
  overview: ForumOverview;
  backHref: string;
  backLabel: string;
  category?: ForumCategory;
  onGuidelinesAccepted: () => void;
  onGone?: () => void;
  /** Called with the post each time it loads, e.g. to show its category. */
  onLoaded?: (post: ForumThread) => void;
}) {
  const [post, setPost] = useState<ForumThread | null>(null);
  const loaded = useRef(onLoaded);
  loaded.current = onLoaded;
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const isAdmin = overview.isAdmin;
  const canTakePart = isAdmin || (overview.acceptedGuidelines && !overview.muted);

  const load = useCallback(async () => {
    try {
      const p = await (await getBackend()).getForumPost(postId);
      setPost(p);
      loaded.current?.(p);
    } catch (e) {
      setError(errorText(e, "Couldn't load this post."));
    }
  }, [postId]);
  useEffect(() => {
    setPost(null);
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setActionError(errorText(e));
    }
  };
  const comment = async (parentId: string | null, body: string) => {
    await (await getBackend()).commentOnForumPost(postId, parentId, body);
    await load();
  };

  if (error)
    return (
      <div className="space-y-4">
        <Alert tone="error">{error}</Alert>
        <Link to={backHref} className={buttonClass("secondary")}>
          {backLabel}
        </Link>
      </div>
    );
  if (!post) return <p className="text-muted">Loading…</p>;

  const top = post.thread.filter((c) => !c.parentId);
  const repliesTo = (id: string) => post.thread.filter((c) => c.parentId === id);
  const visibleTop = top;
  const Icon = categoryIcon(category?.icon);

  return (
    <div className="space-y-5">
      <Link to={backHref} className="inline-flex items-center gap-1 text-[0.875rem] font-semibold text-brass-dark">
        ← {backLabel}
      </Link>
      <article className={`rounded-2xl border bg-paper p-5 sm:p-6 ${post.isPinned ? "border-brass/50" : "border-line"}`}>
        <div className="flex gap-3">
          <Avatar name={post.author.name} team={post.author.team} />
          <div className="min-w-0 flex-1">
            <Byline name={post.author.name} team={post.author.team} completed={post.author.completed} at={post.createdAt} edited={post.editedAt} />
            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[0.8125rem] text-muted">
              {category && (
                <span className="inline-flex items-center gap-1">
                  <Icon aria-hidden className="h-3.5 w-3.5" /> {category.name}
                </span>
              )}
              {post.isPinned && (
                <span className="inline-flex items-center gap-1 font-semibold text-brass-dark">
                  <Pin aria-hidden className="h-3.5 w-3.5" /> Pinned
                </span>
              )}
              {post.isLocked && (
                <span className="inline-flex items-center gap-1">
                  <Lock aria-hidden className="h-3.5 w-3.5" /> Closed to new replies
                </span>
              )}
            </div>
          </div>
        </div>
        {editing ? (
          <EditPost
            post={post}
            onDone={(saved) => {
              setEditing(false);
              if (saved) void load();
            }}
          />
        ) : (
          <>
            <h1 className={`mt-4 font-serif text-[1.6rem] leading-tight sm:text-[1.9rem] ${post.deleted ? "italic text-muted" : ""}`}>{post.title}</h1>
            {!post.deleted && <ForumText text={post.body} className="mt-3 text-[1rem]" />}
          </>
        )}
        {post.attendance && (
          <div className={`mt-5 rounded-xl p-4 text-[0.9375rem] ${post.attendance.counted ? "bg-success-bg text-success" : "bg-brass-pale/50"}`}>
            {post.attendance.counted ? (
              <p className="flex items-center gap-2 font-semibold">
                <CheckCircle2 aria-hidden className="h-5 w-5" /> Your attendance for {post.attendance.sessionTitle ?? "this class"} is counted.
              </p>
            ) : (
              <>
                <p className="font-semibold">
                  Comment {post.attendance.minComments} times to be marked present for {post.attendance.sessionTitle ?? "this class"}.
                </p>
                <p className="mt-1 text-muted">
                  You've commented {Math.min(post.attendance.myComments, post.attendance.minComments)} of {post.attendance.minComments} times.
                </p>
              </>
            )}
          </div>
        )}
        {!post.deleted && !editing && (
          <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-line pt-3">
            <LikeButton liked={post.likedByMe} count={post.likes} label="post" onToggle={() => void run(() => getBackend().then((b) => b.toggleForumLike("post", post.id)))} />
            <span className="inline-flex items-center gap-1.5 px-2 py-1 text-[0.8125rem] font-semibold text-muted">
              <MessagesSquare aria-hidden className="h-4 w-4" /> {post.comments}
            </span>
            <span className="flex-1" />
            {post.mine && (
              <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-sand hover:text-ink">
                <Pencil aria-hidden className="h-3.5 w-3.5" /> Edit
              </button>
            )}
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => void run(() => getBackend().then((b) => b.admin.moderateForumPost(post.id, { pinned: !post.isPinned })))}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-sand hover:text-ink"
                >
                  <Pin aria-hidden className="h-3.5 w-3.5" /> {post.isPinned ? "Unpin" : "Pin"}
                </button>
                <button
                  type="button"
                  onClick={() => void run(() => getBackend().then((b) => b.admin.moderateForumPost(post.id, { locked: !post.isLocked })))}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-sand hover:text-ink"
                >
                  {post.isLocked ? <Unlock aria-hidden className="h-3.5 w-3.5" /> : <Lock aria-hidden className="h-3.5 w-3.5" />} {post.isLocked ? "Reopen" : "Close"}
                </button>
              </>
            )}
            {(post.mine || isAdmin) && (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm("Delete this post? Replies stay, and the post shows as deleted.")) return;
                  void run(async () => {
                    await (await getBackend()).deleteForumItem("post", post.id);
                    if (!post.comments) onGone?.();
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-sand hover:text-danger"
              >
                <Trash2 aria-hidden className="h-3.5 w-3.5" /> Delete
              </button>
            )}
            {!post.mine && canTakePart && (
              <button type="button" onClick={() => setReporting((r) => !r)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[0.8125rem] text-muted hover:bg-sand hover:text-ink">
                <Flag aria-hidden className="h-3.5 w-3.5" /> Report
              </button>
            )}
          </div>
        )}
        {reporting && (
          <ReportForm
            type="post"
            id={post.id}
            onDone={(m) => {
              setReporting(false);
              setNote(m);
            }}
          />
        )}
        {note && <p className="mt-2 text-[0.8125rem] text-success">{note}</p>}
        {actionError && (
          <div className="mt-3">
            <Alert tone="error">{actionError}</Alert>
          </div>
        )}
      </article>

      <section aria-labelledby="replies-title" className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <h2 id="replies-title" className="font-serif text-[1.25rem]">
          {post.comments ? `${post.comments} ${post.comments === 1 ? "reply" : "replies"}` : "Replies"}
        </h2>
        {visibleTop.length ? (
          <ul className="mt-4 space-y-4">
            {visibleTop.map((c) => (
              <CommentItem
                key={c.id}
                c={c}
                replies={repliesTo(c.id)}
                canTakePart={canTakePart}
                isAdmin={isAdmin}
                locked={post.isLocked}
                run={run}
                onReply={c.deleted ? undefined : (body) => comment(c.id, body)}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-muted">{post.deleted ? "No replies." : "No replies yet. Be the first."}</p>
        )}
        <div className="mt-5 border-t border-line pt-5">
          {post.deleted ? null : post.isLocked && !isAdmin ? (
            <p className="flex items-center gap-2 text-muted">
              <Lock aria-hidden className="h-4 w-4" /> This discussion is closed to new replies.
            </p>
          ) : overview.muted && !isAdmin ? (
            <p className="text-muted">Your account can't post in the community right now. Contact the Academy team.</p>
          ) : canTakePart ? (
            <ReplyBox placeholder="Write a reply" onSend={(body) => comment(null, body)} />
          ) : (
            <Guidelines text={overview.guidelines} onAccepted={onGuidelinesAccepted} compact />
          )}
        </div>
      </section>
    </div>
  );
}

function EditPost({ post, onDone }: { post: ForumThread; onDone: (saved: boolean) => void }) {
  const [title, setTitle] = useState(post.title);
  const [body, setBody] = useState(post.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        void getBackend()
          .then((b) => b.editForumPost(post.id, title, body))
          .then(() => onDone(true))
          .catch((err: unknown) => {
            setError(errorText(err));
            setBusy(false);
          });
      }}
    >
      <TextField label="Title" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} />
      <TextArea label="Your post" rows={8} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" loading={busy}>
          Save
        </Button>
        <Button type="button" variant="ghost" onClick={() => onDone(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
