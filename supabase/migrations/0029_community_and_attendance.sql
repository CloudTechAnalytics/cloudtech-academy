-- The Academy's own community forum, class discussions, and attendance that mostly takes care of itself.
--
-- * The forum: categories (Announcements, Introductions, Ask for Help, Show Your Work, Weekly Challenge, Careers &
--   Opportunities), posts, one level of replies, likes, reports and moderation. Every signed-in learner can read and
--   take part once they accept the guidelines. Announcements are posted by admins only.
-- * Class discussions: the same posts, but for one programme (or one batch of it) instead of a category. Only that
--   programme's students and admins see them. A discussion can count as attendance for a live class: comment the set
--   number of times and you're marked present.
-- * Attendance: students check themselves in by pressing Join (present, or late after 10 minutes); an absence list for
--   follow-ups; an optional minimum attendance for the programme certificate; free-class registrants are marked
--   attended when they open the class link.
--
-- Tables are read and written only through the functions below, so learners never see each other's emails.

/* ============================================================ settings and categories */

create table public.forum_settings (
  id         int primary key default 1 check (id = 1),
  enabled    boolean not null default false,
  guidelines text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.forum_settings (id, guidelines) values (1,
'1. Be kind and respectful. Disagree with ideas, never with people.
2. Help others the way you would like to be helped. There are no silly questions.
3. Post in the right category, and give your post a clear title.
4. Share your work and give honest, constructive feedback.
5. Keep personal details private: no phone numbers, bank details or passwords in posts.
6. No spam, selling or self-promotion outside Careers & Opportunities.
7. Don''t share answers to graded assignments. Explain the idea instead.
The Academy team may remove posts that break these guidelines.');
create trigger forum_settings_touch before update on public.forum_settings for each row execute function public.touch_updated_at();
alter table public.forum_settings enable row level security;
create policy "anyone reads forum settings" on public.forum_settings for select using (true);
create policy "admins update forum settings" on public.forum_settings for update using (public.is_admin()) with check (public.is_admin());

create table public.forum_categories (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name        text not null check (length(trim(name)) between 2 and 60),
  description text not null default '',
  icon        text not null default 'message',
  admin_only  boolean not null default false,
  position    int not null default 0,
  active      boolean not null default true
);
insert into public.forum_categories (id, name, description, icon, admin_only, position) values
  ('announcements', 'Announcements', 'News from the Academy team: new courses, classes and opportunities.', 'megaphone', true, 1),
  ('introductions', 'Introductions', 'New here? Say hello: who you are, what you''re learning and what you''d like to build.', 'wave', false, 2),
  ('help', 'Ask for Help', 'Stuck on a lesson, a formula or some code? Ask here. Say what you tried.', 'help', false, 3),
  ('show-your-work', 'Show Your Work', 'Share a dashboard, a model, a project or a win, and get feedback.', 'sparkles', false, 4),
  ('weekly-challenge', 'Weekly Challenge', 'A new practical challenge every week. Post your answer and learn from others.', 'trophy', false, 5),
  ('careers', 'Careers & Opportunities', 'Jobs, internships, CV and interview tips, and events worth knowing about.', 'briefcase', false, 6);
alter table public.forum_categories enable row level security;
create policy "signed-in read categories" on public.forum_categories for select to authenticated using (active or public.is_admin());
create policy "admins manage categories" on public.forum_categories for all using (public.is_admin()) with check (public.is_admin());

/* ============================================================ members, posts, replies */

create table public.forum_members (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  accepted_guidelines_at timestamptz,
  muted                  boolean not null default false,
  last_seen_at           timestamptz not null default now(),
  created_at             timestamptz not null default now()
);
alter table public.forum_members enable row level security;
create policy "admins read members" on public.forum_members for select using (public.is_admin());

-- One row per member per day they opened the forum: active and returning members for the weekly review.
create table public.forum_visits (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  primary key (user_id, day)
);
alter table public.forum_visits enable row level security;
create policy "admins read visits" on public.forum_visits for select using (public.is_admin());

create table public.forum_posts (
  id                      uuid primary key default gen_random_uuid(),
  -- Either a community category, or a programme's class forum (optionally one batch).
  category_id             text references public.forum_categories (id) on delete restrict,
  track_id                text references public.tracks (id) on delete cascade,
  batch_id                uuid references public.programme_batches (id) on delete cascade,
  -- Null for posts from "the Academy team" seeded by the migration.
  author_id               uuid references auth.users (id) on delete set null,
  title                   text not null check (length(trim(title)) between 3 and 140),
  body                    text not null check (length(trim(body)) between 2 and 10000),
  is_pinned               boolean not null default false,
  is_locked               boolean not null default false,
  -- A class discussion that counts as attendance for a live class.
  attendance_session_id   uuid references public.programme_sessions (id) on delete set null,
  attendance_min_comments int check (attendance_min_comments between 1 and 20),
  deleted_at              timestamptz,
  deleted_by              uuid references auth.users (id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  last_activity_at        timestamptz not null default now(),
  constraint forum_post_place check ((category_id is null) <> (track_id is null)),
  constraint forum_post_batch check (batch_id is null or track_id is not null),
  constraint forum_post_attendance check (attendance_session_id is null or (track_id is not null and attendance_min_comments is not null))
);
create index forum_posts_category_idx on public.forum_posts (category_id, last_activity_at desc);
create index forum_posts_track_idx on public.forum_posts (track_id, last_activity_at desc);
create index forum_posts_author_idx on public.forum_posts (author_id, created_at desc);
alter table public.forum_posts enable row level security;
create policy "admins read posts" on public.forum_posts for select using (public.is_admin());

create table public.forum_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.forum_posts (id) on delete cascade,
  -- One level of threading: a reply to a top-level comment.
  parent_id  uuid references public.forum_comments (id) on delete cascade,
  author_id  uuid references auth.users (id) on delete set null,
  body       text not null check (length(trim(body)) between 1 and 5000),
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index forum_comments_post_idx on public.forum_comments (post_id, created_at);
create index forum_comments_author_idx on public.forum_comments (author_id, created_at desc);
alter table public.forum_comments enable row level security;
create policy "admins read comments" on public.forum_comments for select using (public.is_admin());

create table public.forum_likes (
  target_type text not null check (target_type in ('post', 'comment')),
  target_id   uuid not null,
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (target_type, target_id, user_id)
);
alter table public.forum_likes enable row level security;
create policy "admins read likes" on public.forum_likes for select using (public.is_admin());

create table public.forum_reports (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'comment')),
  target_id   uuid not null,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason      text not null check (length(trim(reason)) between 2 and 500),
  status      text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (target_type, target_id, reporter_id)
);
alter table public.forum_reports enable row level security;
create policy "admins manage reports" on public.forum_reports for all using (public.is_admin()) with check (public.is_admin());

-- The welcome post, pinned in Announcements.
insert into public.forum_posts (category_id, title, body, is_pinned) values ('announcements', 'Welcome to the CloudTech Academy community 👋',
'This is our home for learning together: ask questions, share what you''re building, and help each other grow.

**Start here**
1. Read the community guidelines (they take a minute).
2. Say hello in **Introductions**: your name, what you''re learning, and one thing you''d like to build this year.
3. Stuck on something? Post in **Ask for Help**, and say what you''ve tried.
4. Every week there''s a new practical task in **Weekly Challenge**.
5. Finished something? Show it off in **Show Your Work**.

We''re glad you''re here.
The CloudTech Academy team', true);

/* ============================================================ who sees what */

-- Whether the signed-in user can read a post in this place: a class forum for its students (and admins), or the
-- community while it's switched on.
create or replace function public.forum_can_see(p_category text, p_track text, p_batch uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_track is not null then public.in_classroom(p_track, p_batch)
    else public.is_admin() or (auth.uid() is not null and exists (select 1 from public.forum_settings where id = 1 and enabled))
  end;
$$;
revoke execute on function public.forum_can_see(text, text, uuid) from public, anon;

create or replace function public.forum_author(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when p_user is null then jsonb_build_object('id', null, 'name', 'CloudTech Academy', 'team', true)
    else coalesce((select jsonb_build_object('id', p.id, 'name', coalesce(nullif(trim(p.full_name), ''), 'Learner'), 'team', p.role = 'admin')
                     from public.profiles p where p.id = p_user),
                  jsonb_build_object('id', p_user, 'name', 'Former learner', 'team', false))
  end;
$$;
revoke execute on function public.forum_author(uuid) from public, anon;

-- A post as the feed and the post page show it. Deleted posts keep their place but lose their words.
create or replace function public.forum_post_json(p public.forum_posts, p_full boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id,
    'categoryId', p.category_id,
    'trackId', p.track_id,
    'batchId', p.batch_id,
    'author', public.forum_author(p.author_id),
    'mine', p.author_id is not null and p.author_id = auth.uid(),
    'title', case when p.deleted_at is null then p.title else 'This post was deleted' end,
    'body', case when p.deleted_at is not null then '' when p_full then p.body else left(p.body, 280) end,
    'deleted', p.deleted_at is not null,
    'isPinned', p.is_pinned,
    'isLocked', p.is_locked,
    'createdAt', p.created_at,
    'editedAt', case when p.updated_at > p.created_at + interval '1 minute' and p.deleted_at is null then p.updated_at end,
    'lastActivityAt', p.last_activity_at,
    'comments', (select count(*) from public.forum_comments c where c.post_id = p.id and c.deleted_at is null),
    'likes', (select count(*) from public.forum_likes l where l.target_type = 'post' and l.target_id = p.id),
    'likedByMe', exists (select 1 from public.forum_likes l where l.target_type = 'post' and l.target_id = p.id and l.user_id = auth.uid()),
    'attendance', case when p.attendance_session_id is null then null else jsonb_build_object(
      'sessionId', p.attendance_session_id,
      'sessionTitle', (select s.title from public.programme_sessions s where s.id = p.attendance_session_id),
      'minComments', p.attendance_min_comments,
      'myComments', (select count(*) from public.forum_comments c where c.post_id = p.id and c.author_id = auth.uid() and c.deleted_at is null),
      'counted', exists (select 1 from public.session_attendance a where a.session_id = p.attendance_session_id and a.user_id = auth.uid() and a.status in ('present', 'late'))
    ) end
  );
$$;
revoke execute on function public.forum_post_json(public.forum_posts, boolean) from public, anon;

/* ============================================================ reading */

-- The forum's front page: whether it's on, the guidelines, where the member stands, and the categories with counts.
-- Opening it counts as a visit.
create or replace function public.forum_overview()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  st public.forum_settings;
  m  public.forum_members;
begin
  select * into st from public.forum_settings where id = 1;
  if auth.uid() is not null and (st.enabled or public.is_admin()) then
    insert into public.forum_members (user_id) values (auth.uid())
    on conflict (user_id) do update set last_seen_at = now()
    returning * into m;
    insert into public.forum_visits (user_id) values (auth.uid()) on conflict do nothing;
  end if;
  return jsonb_build_object(
    'enabled', st.enabled,
    'guidelines', st.guidelines,
    'acceptedGuidelines', m.accepted_guidelines_at is not null,
    'muted', coalesce(m.muted, false),
    'isAdmin', public.is_admin(),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'description', c.description, 'icon', c.icon, 'adminOnly', c.admin_only,
        'posts', (select count(*) from public.forum_posts p where p.category_id = c.id and p.deleted_at is null),
        'lastActivityAt', (select max(p.last_activity_at) from public.forum_posts p where p.category_id = c.id and p.deleted_at is null)
      ) order by c.position, c.name)
      from public.forum_categories c where c.active and (st.enabled or public.is_admin())), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.forum_overview() from public;
grant execute on function public.forum_overview() to anon, authenticated;

-- A page of posts: one category, all categories (null), or one programme's class forum. Pinned first, then the most
-- recently active. p_before pages through by last activity.
create or replace function public.forum_feed(p_category text, p_track text, p_search text, p_before timestamptz, p_limit int)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.forum_post_json(x.p, false) order by x.ord), '[]'::jsonb)
  from (
    select p, row_number() over (order by (p.is_pinned and p_before is null) desc, p.last_activity_at desc) as ord
    from public.forum_posts p
    where (case when p_track is not null then p.track_id = p_track else p.category_id is not null and (p_category is null or p.category_id = p_category) end)
      and public.forum_can_see(p.category_id, p.track_id, p.batch_id)
      and (p.deleted_at is null or exists (select 1 from public.forum_comments c where c.post_id = p.id and c.deleted_at is null))
      and (p_before is null or p.last_activity_at < p_before)
      and (coalesce(trim(p_search), '') = '' or p.title ilike '%' || trim(p_search) || '%' or p.body ilike '%' || trim(p_search) || '%')
    order by ord
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
  ) x;
$$;
revoke execute on function public.forum_feed(text, text, text, timestamptz, int) from public, anon;
grant execute on function public.forum_feed(text, text, text, timestamptz, int) to authenticated;

-- One post with all its comments, oldest first. Deleted comments stay as "This message was deleted" so replies make sense.
create or replace function public.forum_post(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  select * into p from public.forum_posts where id = p_id;
  if not found or not public.forum_can_see(p.category_id, p.track_id, p.batch_id) then raise exception 'This post isn''t available.'; end if;
  return public.forum_post_json(p, true) || jsonb_build_object('thread', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'parentId', c.parent_id,
      'author', public.forum_author(c.author_id),
      'mine', c.author_id is not null and c.author_id = auth.uid(),
      'body', case when c.deleted_at is null then c.body else '' end,
      'deleted', c.deleted_at is not null,
      'createdAt', c.created_at,
      'likes', (select count(*) from public.forum_likes l where l.target_type = 'comment' and l.target_id = c.id),
      'likedByMe', exists (select 1 from public.forum_likes l where l.target_type = 'comment' and l.target_id = c.id and l.user_id = auth.uid())
    ) order by c.created_at)
    from public.forum_comments c where c.post_id = p.id), '[]'::jsonb));
end;
$$;
revoke execute on function public.forum_post(uuid) from public, anon;
grant execute on function public.forum_post(uuid) to authenticated;

/* ============================================================ taking part */

create or replace function public.forum_accept_guidelines()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  insert into public.forum_members (user_id, accepted_guidelines_at) values (auth.uid(), now())
  on conflict (user_id) do update set accepted_guidelines_at = coalesce(public.forum_members.accepted_guidelines_at, now());
end;
$$;
revoke execute on function public.forum_accept_guidelines() from public, anon;
grant execute on function public.forum_accept_guidelines() to authenticated;

-- Raises unless the signed-in user may write in this place right now.
create or replace function public.forum_check_writer(p_category text, p_track text, p_batch uuid)
returns void language plpgsql stable security definer set search_path = public as $$
declare
  m public.forum_members;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if not public.forum_can_see(p_category, p_track, p_batch) then raise exception 'You can''t post here.'; end if;
  if public.is_admin() then return; end if;
  select * into m from public.forum_members where user_id = auth.uid();
  if m.accepted_guidelines_at is null then raise exception 'Please accept the community guidelines first.'; end if;
  if m.muted then raise exception 'Your account can''t post in the community right now. Contact the Academy team.'; end if;
end;
$$;
revoke execute on function public.forum_check_writer(text, text, uuid) from public, anon;

-- Starts a post in a category or a class forum. Only admins post announcements or attach attendance to a discussion.
create or replace function public.forum_create_post(p_category text, p_track text, p_batch uuid, p_title text, p_body text, p_session uuid, p_min_comments int)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  cat public.forum_categories;
  s   public.programme_sessions;
  v_id uuid;
begin
  if (p_category is null) = (p_track is null) then raise exception 'Choose where to post.'; end if;
  if p_category is not null then
    select * into cat from public.forum_categories where id = p_category and active;
    if not found then raise exception 'That category doesn''t exist.'; end if;
    if cat.admin_only and not public.is_admin() then raise exception 'Only the Academy team posts in %.', cat.name; end if;
  end if;
  perform public.forum_check_writer(p_category, p_track, p_batch);
  if length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Give your post a title.'; end if;
  if length(trim(coalesce(p_body, ''))) < 2 then raise exception 'Write something in your post.'; end if;
  if not public.is_admin() and (select count(*) from public.forum_posts where author_id = auth.uid() and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'You''re posting quickly. Please wait a few minutes.';
  end if;
  if p_session is not null then
    if not public.is_admin() then raise exception 'Only the Academy team can link a discussion to a class.'; end if;
    select * into s from public.programme_sessions where id = p_session;
    if not found or s.track_id is distinct from p_track then raise exception 'That class isn''t in this programme.'; end if;
  end if;
  insert into public.forum_posts (category_id, track_id, batch_id, author_id, title, body, attendance_session_id, attendance_min_comments)
  values (p_category, p_track, p_batch, auth.uid(), trim(p_title), trim(p_body), p_session,
          case when p_session is null then null else least(greatest(coalesce(p_min_comments, 3), 1), 20) end)
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.forum_create_post(text, text, uuid, text, text, uuid, int) from public, anon;
grant execute on function public.forum_create_post(text, text, uuid, text, text, uuid, int) to authenticated;

create or replace function public.forum_edit_post(p_id uuid, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  select * into p from public.forum_posts where id = p_id and deleted_at is null;
  if not found then raise exception 'Post not found.'; end if;
  if not public.is_admin() and p.author_id is distinct from auth.uid() then raise exception 'You can only edit your own posts.'; end if;
  perform public.forum_check_writer(p.category_id, p.track_id, p.batch_id);
  if length(trim(coalesce(p_title, ''))) < 3 or length(trim(coalesce(p_body, ''))) < 2 then raise exception 'Give your post a title and some words.'; end if;
  update public.forum_posts set title = trim(p_title), body = trim(p_body) where id = p_id;
end;
$$;
revoke execute on function public.forum_edit_post(uuid, text, text) from public, anon;
grant execute on function public.forum_edit_post(uuid, text, text) to authenticated;

-- Soft delete: the post's words go, its replies stay readable. Authors delete their own; admins delete any.
create or replace function public.forum_delete(p_type text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_author uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if p_type = 'post' then
    select author_id into v_author from public.forum_posts where id = p_id and deleted_at is null;
  elsif p_type = 'comment' then
    select author_id into v_author from public.forum_comments where id = p_id and deleted_at is null;
  else
    raise exception 'Unknown item.';
  end if;
  if not found then raise exception 'It''s already gone.'; end if;
  if not public.is_admin() and v_author is distinct from auth.uid() then raise exception 'You can only delete your own messages.'; end if;
  if p_type = 'post' then
    update public.forum_posts set deleted_at = now(), deleted_by = auth.uid(), is_pinned = false where id = p_id;
  else
    update public.forum_comments set deleted_at = now(), deleted_by = auth.uid() where id = p_id;
  end if;
end;
$$;
revoke execute on function public.forum_delete(text, uuid) from public, anon;
grant execute on function public.forum_delete(text, uuid) to authenticated;

-- Marks a student present for a class when they've commented enough on its discussion. Never changes a mark that's
-- already there (an admin's, or a check-in).
create or replace function public.forum_count_attendance(p public.forum_posts, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p.attendance_session_id is null or p_user is null then return; end if;
  if not exists (select 1 from public.programme_enrollments pe where pe.user_id = p_user and pe.track_id = p.track_id) then return; end if;
  if (select count(*) from public.forum_comments c where c.post_id = p.id and c.author_id = p_user and c.deleted_at is null) < p.attendance_min_comments then return; end if;
  insert into public.session_attendance (session_id, user_id, status, marked_by)
  values (p.attendance_session_id, p_user, 'present', null)
  on conflict (session_id, user_id) do nothing;
end;
$$;
revoke execute on function public.forum_count_attendance(public.forum_posts, uuid) from public, anon;

-- Comments on a post, or replies to a comment (replies to replies join the same thread). Returns the comment's id.
create or replace function public.forum_comment(p_post uuid, p_parent uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  p      public.forum_posts;
  v_par  uuid;
  v_id   uuid;
begin
  select * into p from public.forum_posts where id = p_post;
  if not found then raise exception 'Post not found.'; end if;
  perform public.forum_check_writer(p.category_id, p.track_id, p.batch_id);
  if p.deleted_at is not null then raise exception 'This post was deleted.'; end if;
  if p.is_locked and not public.is_admin() then raise exception 'This discussion is closed.'; end if;
  if length(trim(coalesce(p_body, ''))) < 1 then raise exception 'Write a reply first.'; end if;
  if not public.is_admin() and (select count(*) from public.forum_comments where author_id = auth.uid() and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'You''re replying quickly. Please wait a few minutes.';
  end if;
  if p_parent is not null then
    select coalesce(c.parent_id, c.id) into v_par from public.forum_comments c where c.id = p_parent and c.post_id = p_post;
    if v_par is null then raise exception 'That comment isn''t on this post.'; end if;
  end if;
  insert into public.forum_comments (post_id, parent_id, author_id, body) values (p_post, v_par, auth.uid(), trim(p_body)) returning id into v_id;
  update public.forum_posts set last_activity_at = now(), updated_at = updated_at where id = p_post;
  perform public.forum_count_attendance(p, auth.uid());
  return v_id;
end;
$$;
revoke execute on function public.forum_comment(uuid, uuid, text) from public, anon;
grant execute on function public.forum_comment(uuid, uuid, text) to authenticated;

-- The update above shouldn't count as an edit of the post.
create or replace function public.forum_posts_touch()
returns trigger language plpgsql as $$
begin
  if new.title is distinct from old.title or new.body is distinct from old.body then new.updated_at = now();
  else new.updated_at = old.updated_at; end if;
  return new;
end;
$$;
create trigger forum_posts_touch before update on public.forum_posts for each row execute function public.forum_posts_touch();

-- Likes or unlikes a post or a comment. Returns whether it's now liked.
create or replace function public.forum_toggle_like(p_type text, p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if p_type = 'post' then select * into p from public.forum_posts where id = p_id and deleted_at is null;
  elsif p_type = 'comment' then select fp.* into p from public.forum_posts fp join public.forum_comments c on c.post_id = fp.id where c.id = p_id and c.deleted_at is null;
  else raise exception 'Unknown item.'; end if;
  if not found or not public.forum_can_see(p.category_id, p.track_id, p.batch_id) then raise exception 'It isn''t available.'; end if;
  delete from public.forum_likes where target_type = p_type and target_id = p_id and user_id = auth.uid();
  if found then return false; end if;
  insert into public.forum_likes (target_type, target_id, user_id) values (p_type, p_id, auth.uid());
  return true;
end;
$$;
revoke execute on function public.forum_toggle_like(text, uuid) from public, anon;
grant execute on function public.forum_toggle_like(text, uuid) to authenticated;

create or replace function public.forum_report(p_type text, p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if p_type = 'post' then select * into p from public.forum_posts where id = p_id;
  elsif p_type = 'comment' then select fp.* into p from public.forum_posts fp join public.forum_comments c on c.post_id = fp.id where c.id = p_id;
  else raise exception 'Unknown item.'; end if;
  if not found or not public.forum_can_see(p.category_id, p.track_id, p.batch_id) then raise exception 'It isn''t available.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 2 then raise exception 'Say briefly what''s wrong.'; end if;
  insert into public.forum_reports (target_type, target_id, reporter_id, reason) values (p_type, p_id, auth.uid(), left(trim(p_reason), 500))
  on conflict (target_type, target_id, reporter_id) do update set reason = excluded.reason, status = 'open', created_at = now();
end;
$$;
revoke execute on function public.forum_report(text, uuid, text) from public, anon;
grant execute on function public.forum_report(text, uuid, text) to authenticated;

/* ============================================================ moderation and the weekly review */

create or replace function public.admin_forum_moderate(p_post uuid, p_pinned boolean, p_locked boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.forum_posts set is_pinned = coalesce(p_pinned, is_pinned), is_locked = coalesce(p_locked, is_locked) where id = p_post;
end;
$$;
revoke execute on function public.admin_forum_moderate(uuid, boolean, boolean) from public, anon;
grant execute on function public.admin_forum_moderate(uuid, boolean, boolean) to authenticated;

create or replace function public.admin_forum_mute(p_user uuid, p_muted boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  insert into public.forum_members (user_id, muted) values (p_user, p_muted)
  on conflict (user_id) do update set muted = excluded.muted;
end;
$$;
revoke execute on function public.admin_forum_mute(uuid, boolean) from public, anon;
grant execute on function public.admin_forum_mute(uuid, boolean) to authenticated;

-- Open reports, newest first, with the reported words and where they are.
create or replace function public.admin_forum_reports()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'createdAt' desc) from (
      select jsonb_build_object(
        'targetType', r.target_type,
        'targetId', r.target_id,
        'postId', coalesce(p.id, cp.id),
        'postTitle', coalesce(p.title, cp.title),
        'trackId', coalesce(p.track_id, cp.track_id),
        'body', coalesce(case when r.target_type = 'post' then p.body else c.body end, ''),
        'author', public.forum_author(case when r.target_type = 'post' then p.author_id else c.author_id end),
        'alreadyDeleted', case when r.target_type = 'post' then p.deleted_at is not null else c.deleted_at is not null end,
        'reports', count(*),
        'reasons', jsonb_agg(r.reason order by r.created_at),
        'createdAt', max(r.created_at)
      ) x
      from public.forum_reports r
      left join public.forum_posts p on r.target_type = 'post' and p.id = r.target_id
      left join public.forum_comments c on r.target_type = 'comment' and c.id = r.target_id
      left join public.forum_posts cp on cp.id = c.post_id
      where r.status = 'open'
      group by r.target_type, r.target_id, p.id, cp.id, c.id
    ) q), '[]'::jsonb);
end;
$$;
revoke execute on function public.admin_forum_reports() from public, anon;
grant execute on function public.admin_forum_reports() to authenticated;

-- Closes every open report on an item: removes it, or keeps it.
create or replace function public.admin_forum_resolve(p_type text, p_id uuid, p_remove boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_remove then
    if p_type = 'post' then update public.forum_posts set deleted_at = coalesce(deleted_at, now()), deleted_by = coalesce(deleted_by, auth.uid()), is_pinned = false where id = p_id;
    else update public.forum_comments set deleted_at = coalesce(deleted_at, now()), deleted_by = coalesce(deleted_by, auth.uid()) where id = p_id; end if;
  end if;
  update public.forum_reports set status = case when p_remove then 'removed' else 'dismissed' end, resolved_by = auth.uid(), resolved_at = now()
   where target_type = p_type and target_id = p_id and status = 'open';
end;
$$;
revoke execute on function public.admin_forum_resolve(text, uuid, boolean) from public, anon;
grant execute on function public.admin_forum_resolve(text, uuid, boolean) to authenticated;

-- The numbers for the week-4 review: members, active and returning members, activity, and the most popular posts.
create or replace function public.admin_forum_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return jsonb_build_object(
    'members', (select count(*) from public.forum_members where accepted_guidelines_at is not null),
    'learners', (select count(*) from public.profiles where role <> 'admin'),
    'active7', (select count(distinct user_id) from public.forum_visits where day > current_date - 7),
    'active30', (select count(distinct user_id) from public.forum_visits where day > current_date - 30),
    -- Came back: visited this week and on an earlier day in the last 30.
    'returning', (select count(*) from (select user_id from public.forum_visits where day > current_date - 30 group by user_id
                                         having max(day) > current_date - 7 and min(day) <= current_date - 7) r),
    'contributors7', (select count(distinct a) from (
        select author_id a from public.forum_posts where created_at > now() - interval '7 days' and category_id is not null
        union all select c.author_id from public.forum_comments c join public.forum_posts p on p.id = c.post_id
         where c.created_at > now() - interval '7 days' and p.category_id is not null) x),
    'posts7', (select count(*) from public.forum_posts where created_at > now() - interval '7 days' and category_id is not null and deleted_at is null),
    'comments7', (select count(*) from public.forum_comments c join public.forum_posts p on p.id = c.post_id
                   where c.created_at > now() - interval '7 days' and p.category_id is not null and c.deleted_at is null),
    'openReports', (select count(distinct (target_type, target_id)) from public.forum_reports where status = 'open'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
        'posts30', (select count(*) from public.forum_posts p where p.category_id = c.id and p.deleted_at is null and p.created_at > now() - interval '30 days'))
        order by c.position) from public.forum_categories c where c.active), '[]'::jsonb),
    'popular', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('id', p.id, 'title', p.title, 'categoryId', p.category_id, 'author', public.forum_author(p.author_id),
               'comments', (select count(*) from public.forum_comments c where c.post_id = p.id and c.deleted_at is null),
               'likes', (select count(*) from public.forum_likes l where l.target_type = 'post' and l.target_id = p.id)) x
        from public.forum_posts p
        where p.category_id is not null and p.deleted_at is null and p.created_at > now() - interval '30 days'
        order by (select count(*) from public.forum_comments c where c.post_id = p.id and c.deleted_at is null) * 2
               + (select count(*) from public.forum_likes l where l.target_type = 'post' and l.target_id = p.id) desc, p.created_at desc
        limit 5) q), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.admin_forum_stats() from public, anon;
grant execute on function public.admin_forum_stats() to authenticated;

/* ============================================================ attendance: check-in on Join */

-- A student checks in to a live class by pressing Join: from 15 minutes before the start until the class ends.
-- Present within 10 minutes of the start, late after that. An existing mark is never changed. Returns the mark, or
-- null outside the window (the link still opens).
create or replace function public.check_in_session(p_session uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  s     public.programme_sessions;
  v_end timestamptz;
  v     text;
begin
  if auth.uid() is null then return null; end if;
  select * into s from public.programme_sessions where id = p_session;
  if not found then return null; end if;
  if not exists (select 1 from public.programme_enrollments pe where pe.user_id = auth.uid() and pe.track_id = s.track_id
                   and (s.batch_id is null or pe.batch_id is null or pe.batch_id = s.batch_id)) then return null; end if;
  v_end := coalesce(s.ends_at, s.starts_at + interval '2 hours');
  if now() < s.starts_at - interval '15 minutes' or now() > v_end then return null; end if;
  insert into public.session_attendance (session_id, user_id, status, marked_by)
  values (p_session, auth.uid(), case when now() <= s.starts_at + interval '10 minutes' then 'present' else 'late' end, null)
  on conflict (session_id, user_id) do nothing;
  select status into v from public.session_attendance where session_id = p_session and user_id = auth.uid();
  return v;
end;
$$;
revoke execute on function public.check_in_session(uuid) from public, anon;
grant execute on function public.check_in_session(uuid) to authenticated;

/* ============================================================ attendance: who to follow up */

-- A student's attendance in a programme, over the classes that have ended and were meant for them. Excused classes
-- don't count either way. Null while no class has ended.
create or replace function public.programme_attendance_percent(p_user uuid, p_track text)
returns numeric language sql stable security definer set search_path = public as $$
  with mine as (
    select s.id, a.status from public.programme_sessions s
    join public.programme_enrollments pe on pe.user_id = p_user and pe.track_id = s.track_id
    left join public.session_attendance a on a.session_id = s.id and a.user_id = p_user
    where s.track_id = p_track and coalesce(s.ends_at, s.starts_at + interval '2 hours') < now()
      and (s.batch_id is null or pe.batch_id is null or pe.batch_id = s.batch_id)
      and s.starts_at >= pe.enrolled_at - interval '7 days'
  )
  select case when count(*) filter (where status is distinct from 'excused') = 0 then null
    else round(100.0 * count(*) filter (where status in ('present', 'late')) / count(*) filter (where status is distinct from 'excused'), 1) end
  from mine;
$$;
revoke execute on function public.programme_attendance_percent(uuid, text) from public, anon;
grant execute on function public.programme_attendance_percent(uuid, text) to authenticated;

-- Admin: every student in a programme with their attendance, and how many classes in a row they've missed (counting
-- back from the latest class that has ended). The WhatsApp number comes from their application.
create or replace function public.admin_attendance_report(p_track text)
returns table (user_id uuid, full_name text, email text, whatsapp text, batch_id uuid, held int, attended int, percent numeric, missed_in_row int, last_attended timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return query
  with students as (
    select pe.user_id, pe.batch_id, pe.enrolled_at, p.full_name, p.email from public.programme_enrollments pe
    join public.profiles p on p.id = pe.user_id where pe.track_id = p_track
  ), marks as (
    select st.user_id, s.starts_at, a.status,
           row_number() over (partition by st.user_id order by s.starts_at desc) as rn
    from students st
    join public.programme_sessions s on s.track_id = p_track
      and coalesce(s.ends_at, s.starts_at + interval '2 hours') < now()
      and (s.batch_id is null or st.batch_id is null or st.batch_id = s.batch_id)
      and s.starts_at >= st.enrolled_at - interval '7 days'
    left join public.session_attendance a on a.session_id = s.id and a.user_id = st.user_id
    where a.status is distinct from 'excused'
  )
  select st.user_id, st.full_name, st.email,
    (select pa.whatsapp from public.programme_applications pa where pa.track_id = p_track and (pa.user_id = st.user_id or lower(pa.email) = lower(st.email))
      order by pa.created_at desc limit 1),
    st.batch_id,
    (select count(*)::int from marks m where m.user_id = st.user_id),
    (select count(*)::int from marks m where m.user_id = st.user_id and m.status in ('present', 'late')),
    public.programme_attendance_percent(st.user_id, p_track),
    coalesce((select min(m.rn)::int - 1 from marks m where m.user_id = st.user_id and m.status in ('present', 'late')),
             (select count(*)::int from marks m where m.user_id = st.user_id)),
    (select max(m.starts_at) from marks m where m.user_id = st.user_id and m.status in ('present', 'late'))
  from students st
  order by 9 desc, 2;
end;
$$;
revoke execute on function public.admin_attendance_report(text) from public, anon;
grant execute on function public.admin_attendance_report(text) to authenticated;

/* ============================================================ attendance for the certificate */

alter table public.tracks add column min_attendance int check (min_attendance is null or min_attendance between 1 and 100);

-- Raises when the programme asks for a minimum attendance the student hasn't reached.
create or replace function public.check_programme_attendance(p_user uuid, p_track text)
returns void language plpgsql stable security definer set search_path = public as $$
declare
  v_min int;
  v_pct numeric;
begin
  select min_attendance into v_min from public.tracks where id = p_track;
  if v_min is null then return; end if;
  v_pct := public.programme_attendance_percent(p_user, p_track);
  if v_pct is not null and v_pct < v_min then
    raise exception '%', format('The certificate needs at least %s%% attendance at live classes. Yours is %s%%.', v_min, trim(to_char(v_pct, 'FM990.0')));
  end if;
end;
$$;
revoke execute on function public.check_programme_attendance(uuid, text) from public, anon;

create or replace function public.claim_programme_certificate(p_track_id text)
returns public.certificates
language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_track public.tracks;
  v_cred  public.credentials;
  v_order uuid;
  v_cert  public.certificates;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  select * into v_track from public.tracks where id = p_track_id and published;
  if not found then raise exception 'Programme not found.'; end if;
  if not v_track.certificate_enabled then raise exception 'The certificate for this programme isn''t available yet.'; end if;
  if not exists (select 1 from public.programme_enrollments where user_id = v_user and track_id = p_track_id) then
    raise exception 'The certificate is included for learners enrolled in this programme.';
  end if;
  select * into v_cred from public.credentials where user_id = v_user and track_id = p_track_id and kind = 'track_completion' and status = 'valid';
  if not found then raise exception 'Complete every required course and the capstone first, then claim your programme badge.'; end if;
  select * into v_cert from public.certificates where user_id = v_user and track_id = p_track_id and status = 'valid' and source = 'programme';
  if found then return v_cert; end if;
  perform public.check_programme_attendance(v_user, p_track_id);

  select id into v_order from public.certificate_orders where user_id = v_user and track_id = p_track_id and status = 'pending';
  if v_order is not null then
    update public.certificate_orders set status = 'granted', note = 'Included with programme enrolment', paid_at = now() where id = v_order;
  else
    insert into public.certificate_orders (user_id, track_id, credential_id, currency, amount, status, note, paid_at)
    values (v_user, p_track_id, v_cred.credential_id, v_track.currency, 0, 'granted', 'Included with programme enrolment', now())
    returning id into v_order;
  end if;
  return public.issue_certificate_for_order(v_order);
end;
$$;
revoke execute on function public.claim_programme_certificate(text) from public, anon;
grant execute on function public.claim_programme_certificate(text) to authenticated;

create or replace function public.start_programme_order(p_track_id text, p_currency text)
returns public.certificate_orders
language plpgsql security definer set search_path = public as $$
declare
  v_user  uuid := auth.uid();
  v_track public.tracks;
  v_cred  public.credentials;
  v_price public.certificate_prices;
  v_order public.certificate_orders;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  select * into v_track from public.tracks where id = p_track_id and published;
  if not found then raise exception 'Programme not found.'; end if;
  if not v_track.certificate_enabled then raise exception 'The certificate for this programme isn''t available yet.'; end if;
  select * into v_cred from public.credentials
  where user_id = v_user and track_id = p_track_id and kind = 'track_completion' and status = 'valid';
  if not found then raise exception 'Complete every required course and the capstone first, then claim your programme badge.'; end if;
  if exists (select 1 from public.certificates where user_id = v_user and track_id = p_track_id and status = 'valid' and source = 'programme') then
    raise exception 'You already have the official certificate for this programme.';
  end if;
  perform public.check_programme_attendance(v_user, p_track_id);
  select * into v_price from public.certificate_prices where kind = 'programme' and currency = upper(p_currency) and active;
  if not found then raise exception 'That currency isn''t available.'; end if;

  select * into v_order from public.certificate_orders
  where user_id = v_user and track_id = p_track_id and status = 'pending' and currency = v_price.currency;
  if found then return v_order; end if;

  insert into public.certificate_orders (user_id, track_id, credential_id, currency, amount)
  values (v_user, p_track_id, v_cred.credential_id, v_price.currency, v_price.amount)
  returning * into v_order;
  return v_order;
end;
$$;

/* ============================================================ free class check-in */

-- Marks a registrant attended when they open the class link: from 30 minutes before the start until the event ends
-- (or 3 hours after it starts). Matched by account, or by the email they registered with.
create or replace function public.event_check_in(p_event_id uuid, p_email text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  e public.academy_events;
begin
  select * into e from public.academy_events where id = p_event_id and status not in ('draft', 'cancelled');
  if not found then return false; end if;
  if now() < e.start_datetime - interval '30 minutes' or now() > coalesce(e.end_datetime, e.start_datetime + interval '3 hours') then return false; end if;
  update public.academy_event_registrations r set attendance_status = 'attended', attended_at = coalesce(r.attended_at, now())
   where r.event_id = p_event_id and r.registration_status = 'registered' and r.attendance_status <> 'attended'
     and ((auth.uid() is not null and r.user_id = auth.uid()) or (p_email is not null and lower(r.email) = lower(trim(p_email))));
  return found;
end;
$$;
revoke execute on function public.event_check_in(uuid, text) from public;
grant execute on function public.event_check_in(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
