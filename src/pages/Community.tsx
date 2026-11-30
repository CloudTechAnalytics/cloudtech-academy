import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { BookOpen, CalendarDays, Compass, Lightbulb, LogIn, MessageCircle, Megaphone, MessagesSquare, PenSquare, Rocket, Users } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { PageLoading, useAuth } from "@/lib/auth";
import { CommunityButton, useCommunity } from "@/lib/community";
import { useEvents } from "@/lib/event-data";
import { upcomingEvents } from "@/lib/events";
import type { ForumOverview } from "@/lib/backend";
import { EventCard } from "@/components/EventCard";
import { Button, ButtonLink, buttonClass } from "@/components/Button";
import { Alert } from "@/components/Form";
import { Composer, Guidelines, PostFeed, PostView, categoryIcon, useForum } from "@/components/Forum";

const BENEFITS = [
  { icon: Users, title: "Connect with learners", body: "Meet people learning the same skills, at every level." },
  { icon: MessageCircle, title: "Ask questions", body: "Get unstuck faster with help from the people around you." },
  { icon: Rocket, title: "Share what you're building", body: "Show your projects and get honest, kind feedback." },
  { icon: Megaphone, title: "Academy updates", body: "New courses, projects and sessions, as they happen." },
  { icon: Lightbulb, title: "Practical sessions", body: "Learn by doing, together, in live working sessions." },
  { icon: Compass, title: "Opportunities", body: "Workshops, internships and announcements worth knowing about." },
];

/**
 * /community: signed-in learners get the Academy's own discussion board (when an admin has switched it on), with the
 * WhatsApp group alongside. Visitors see what the community is, and how to join.
 */
export default function Community() {
  useSeo({
    title: "Community | CloudTech Academy",
    description: "Join the CloudTech Academy community: connect with learners, ask questions, share your projects and hear about sessions and opportunities.",
  });
  const auth = useAuth();
  const { overview, reload } = useForum();
  const { loaded } = useCommunity();
  if (auth.status === "loading" || !loaded || !overview) return <PageLoading />;
  if (auth.status === "signed-in" && (overview.enabled || overview.isAdmin)) return <ForumHome overview={overview} reload={reload} />;
  return <Landing forumOpen={overview.enabled} />;
}

/* ================================================================ the forum */

function Header({ overview, onNewPost }: { overview: ForumOverview; onNewPost?: () => void }) {
  const { community } = useCommunity();
  return (
    <section className="border-b border-line bg-paper">
      <div className="container-page flex flex-wrap items-end justify-between gap-5 py-8 sm:py-10">
        <div className="max-w-2xl">
          <p className="kicker">Community</p>
          <h1 className="mt-2 font-serif text-[2rem] leading-tight sm:text-[2.4rem]">{community?.name ?? "CloudTech Academy Community"}</h1>
          <p className="mt-2 text-muted">Ask questions, share your work, and learn together with other CloudTech learners.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {onNewPost && (overview.acceptedGuidelines || overview.isAdmin) && !overview.muted && (
            <Button onClick={onNewPost}>
              <PenSquare aria-hidden className="h-4 w-4" /> New post
            </Button>
          )}
          <CommunityButton source="community_page" variant="secondary">
            WhatsApp group
          </CommunityButton>
        </div>
      </div>
    </section>
  );
}

function CategoryNav({ overview, active }: { overview: ForumOverview; active: string | null }) {
  const item = (on: boolean) =>
    `flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[0.9375rem] font-medium transition-colors ${on ? "bg-brass-pale/70 text-ink" : "text-ink/75 hover:bg-sand hover:text-ink"}`;
  return (
    <nav aria-label="Categories">
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:px-0">
        <li>
          <Link to="/community" className={item(!active)} aria-current={!active ? "page" : undefined}>
            <MessagesSquare aria-hidden className="h-4 w-4 shrink-0 text-brass-dark" />
            <span className="flex-1">All posts</span>
          </Link>
        </li>
        {overview.categories.map((c) => {
          const Icon = categoryIcon(c.icon);
          return (
            <li key={c.id}>
              <Link to={`/community?c=${c.id}`} className={item(active === c.id)} aria-current={active === c.id ? "page" : undefined}>
                <Icon aria-hidden className="h-4 w-4 shrink-0 text-brass-dark" />
                <span className="flex-1 whitespace-nowrap">{c.name}</span>
                <span className="hidden text-[0.75rem] text-muted lg:inline">{c.posts}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SideColumn({ overview }: { overview: ForumOverview }) {
  const { events } = useEvents();
  const next = upcomingEvents(events ?? []).slice(0, 2);
  return (
    <aside className="space-y-5">
      {next.length > 0 && (
        <section aria-labelledby="next-title" className="rounded-2xl border border-line bg-paper p-5">
          <h2 id="next-title" className="flex items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-muted">
            <CalendarDays aria-hidden className="h-4 w-4 text-brass-dark" /> Coming up
          </h2>
          <ul className="mt-3 space-y-3">
            {next.map((e) => (
              <li key={e.id}>
                <Link to={`/events/${e.slug}`} className="font-semibold leading-snug hover:text-brass-dark">
                  {e.title}
                </Link>
                <p className="text-[0.8125rem] text-muted">
                  {new Date(e.startDatetime).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="group rounded-2xl border border-line bg-paper p-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
          <BookOpen aria-hidden className="h-4 w-4 text-brass-dark" /> Community guidelines
          <span className="ml-auto text-[0.8125rem] font-normal text-muted group-open:hidden">Show</span>
        </summary>
        <ol className="mt-3 space-y-1.5 text-[0.875rem] leading-relaxed text-muted">
          {overview.guidelines
            .split("\n")
            .filter((l) => l.trim())
            .map((l, i) => (
              <li key={i}>{l}</li>
            ))}
        </ol>
      </details>
      <section className="rounded-2xl bg-night p-5 text-cream">
        <h2 className="font-serif text-[1.15rem]">Prefer WhatsApp?</h2>
        <p className="mt-1 text-[0.875rem] text-cream/75">Quick updates and reminders also go to the WhatsApp group.</p>
        <CommunityButton source="community_page" className="mt-3">
          Join the group
        </CommunityButton>
      </section>
    </aside>
  );
}

function ForumHome({ overview, reload }: { overview: ForumOverview; reload: () => Promise<void> }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const active = overview.categories.find((c) => c.id === params.get("c")) ?? null;
  const [composing, setComposing] = useState(false);
  const canPost = overview.isAdmin || (overview.acceptedGuidelines && !overview.muted);
  const writable = !active || !active.adminOnly || overview.isAdmin;

  return (
    <div className="pb-20">
      <Header overview={overview} onNewPost={() => setComposing(true)} />
      <div className="container-page grid gap-6 py-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8 lg:py-8 xl:grid-cols-[14rem_minmax(0,1fr)_17rem]">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <CategoryNav overview={overview} active={active?.id ?? null} />
        </div>
        <main className="min-w-0 space-y-5">
          {!overview.enabled && overview.isAdmin && (
            <Alert tone="info">
              The forum is switched off, so only admins can see it. Switch it on in <Link to="/admin/forum" className="font-semibold underline">Admin → Forum</Link>.
            </Alert>
          )}
          {overview.muted && <Alert tone="error">Your account can't post in the community right now. Contact the Academy team.</Alert>}
          {!canPost && !overview.muted && <Guidelines text={overview.guidelines} onAccepted={() => void reload()} />}
          {composing && canPost ? (
            <Composer
              place={{ kind: "community", categories: overview.categories, defaultCategory: writable ? active?.id : null }}
              isAdmin={overview.isAdmin}
              onCancel={() => setComposing(false)}
              onPosted={(id) => {
                void reload();
                navigate(`/community/post/${id}`);
              }}
            />
          ) : (
            canPost && (
              <button
                type="button"
                onClick={() => setComposing(true)}
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-paper p-4 text-left text-muted transition-colors hover:border-line-strong"
              >
                <PenSquare aria-hidden className="h-5 w-5 text-brass-dark" />
                {active?.id === "introductions" ? "Introduce yourself…" : active?.id === "help" ? "What are you stuck on?" : "Start a post…"}
              </button>
            )
          )}
          <div>
            <h2 className="font-serif text-[1.4rem]">{active?.name ?? "All posts"}</h2>
            {active && <p className="mt-1 text-muted">{active.description}</p>}
          </div>
          <PostFeed
            query={{ categoryId: active?.id ?? null }}
            categories={overview.categories}
            hrefFor={(id) => `/community/post/${id}`}
            empty={active ? `No posts in ${active.name} yet. Start the first one.` : "No posts yet. Start the first one."}
          />
        </main>
        <div className="hidden xl:block">
          <SideColumn overview={overview} />
        </div>
      </div>
    </div>
  );
}

/** /community/post/:id */
export function CommunityPost() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { overview, error, reload } = useForum();
  useSeo({ title: "Community | CloudTech Academy", description: "A discussion in the CloudTech Academy community." });
  if (error) return <div className="container-page py-12"><Alert tone="error">{error}</Alert></div>;
  if (!overview) return <PageLoading />;
  if (!overview.enabled && !overview.isAdmin)
    return (
      <div className="container-page max-w-2xl py-20">
        <h1 className="font-serif text-[2rem]">The community forum isn't open right now</h1>
        <Link to="/community" className={buttonClass("primary", "mt-6")}>
          Back to Community
        </Link>
      </div>
    );
  return (
    <div className="pb-20">
      <div className="container-page grid gap-8 py-8 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <main className="min-w-0 max-w-3xl">
          <PostViewWithCategory id={id} overview={overview} reload={reload} onGone={() => navigate("/community")} />
        </main>
        <div className="hidden xl:block">
          <SideColumn overview={overview} />
        </div>
      </div>
    </div>
  );
}

function PostViewWithCategory({ id, overview, reload, onGone }: { id: string; overview: ForumOverview; reload: () => Promise<void>; onGone: () => void }) {
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const category = overview.categories.find((c) => c.id === categoryId);
  return (
    <PostView
      postId={id}
      overview={overview}
      category={category}
      backHref={category ? `/community?c=${category.id}` : "/community"}
      backLabel={category ? category.name : "All posts"}
      onGuidelinesAccepted={() => void reload()}
      onGone={onGone}
      onLoaded={(p) => setCategoryId(p.categoryId)}
    />
  );
}

/* ================================================================ the public page */

function Landing({ forumOpen }: { forumOpen: boolean }) {
  const { community } = useCommunity();
  const { events } = useEvents();

  if (!community && !forumOpen)
    return (
      <div className="container-page max-w-2xl py-20">
        <p className="kicker">Community</p>
        <h1 className="mt-3 font-serif text-[2.2rem] leading-tight">The community isn't open right now</h1>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">Check back soon. In the meantime, see what's coming up at the Academy.</p>
        <Link to="/events" className={buttonClass("primary", "mt-6")}>
          <CalendarDays aria-hidden className="h-4 w-4" /> Explore events
        </Link>
      </div>
    );

  const days = upcomingEvents((events ?? []).filter((e) => e.eventType === "community_day")).slice(0, 2);
  const others = upcomingEvents((events ?? []).filter((e) => e.eventType !== "community_day")).slice(0, 3);

  return (
    <div className="pb-20">
      <section className="border-b border-line bg-paper">
        <div className="container-page py-16 sm:py-24">
          <p className="kicker">Community</p>
          <h1 className="mt-3 max-w-3xl font-serif text-[2.4rem] leading-tight sm:text-[3.1rem]">{community?.name ?? "CloudTech Academy Community"}</h1>
          <p className="mt-5 max-w-2xl text-[1.125rem] leading-relaxed text-muted">
            {community?.description ?? "Connect with other learners, share your progress, ask questions and discover opportunities."}
          </p>
          {community && <p className="mt-4 max-w-2xl text-[1rem] leading-relaxed">{community.welcomeMessage}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {forumOpen && (
              <ButtonLink to="/sign-up?next=%2Fcommunity" className="px-6">
                <MessagesSquare aria-hidden className="h-4 w-4" /> Join the discussion
              </ButtonLink>
            )}
            <CommunityButton source="community_page" variant={forumOpen ? "secondary" : "primary"} className="px-6" />
            {forumOpen ? (
              <Link to="/sign-in?next=%2Fcommunity" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-brass-dark">
                <LogIn aria-hidden className="h-4 w-4" /> Already a learner? Sign in
              </Link>
            ) : (
              <span className="text-[0.875rem] text-muted">Free to join. Opens WhatsApp.</span>
            )}
          </div>
        </div>
      </section>

      <div className="container-page">
        <section aria-labelledby="inside-title" className="py-14">
          <h2 id="inside-title" className="font-serif text-[1.7rem]">
            What you'll find inside
          </h2>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-line bg-paper p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brass-pale/70 text-brass-dark">
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-serif text-[1.2rem]">{title}</h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {days.length > 0 && (
          <section aria-labelledby="days-title" className="pb-14">
            <h2 id="days-title" className="font-serif text-[1.7rem]">
              Community Day
            </h2>
            <p className="mt-2 max-w-2xl text-muted">A regular session to share Academy updates, spotlight learners, work through a practical session and take your questions.</p>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2">
              {days.map((e) => (
                <li key={e.id}>
                  <EventCard event={e} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {others.length > 0 && (
          <section aria-labelledby="more-title" className="pb-6">
            <div className="flex items-end justify-between gap-3">
              <h2 id="more-title" className="font-serif text-[1.7rem]">
                Coming up
              </h2>
              <Link to="/events" className="text-[0.9375rem] font-semibold text-brass-dark">
                All events
              </Link>
            </div>
            <ul className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {others.map((e) => (
                <li key={e.id}>
                  <EventCard event={e} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="mt-10 flex items-center gap-2 text-[0.875rem] text-muted">
          <BookOpen aria-hidden className="h-4 w-4" /> Be kind, be curious, and keep personal details private. The Academy team looks after the community.
        </p>
      </div>
    </div>
  );
}
