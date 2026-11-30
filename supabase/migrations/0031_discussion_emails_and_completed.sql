-- Course discussions, part 2.
--
-- * Reply emails: when someone replies to your post, or to your comment, you get an email with a link back to it.
--   At most one email per discussion every hour, so a busy thread doesn't flood your inbox. Learners can switch these
--   off, and admins can edit or switch off the template in Admin > Emails. Nobody is emailed about new posts.
-- * Course numbers: how many people are learning a course now, and how many have finished it. Only for its learners.
-- * A "Completed" tag beside the name of anyone who has finished the course, on its posts and replies.

/* ============================================================ the member's choice */

alter table public.forum_members add column if not exists email_replies boolean not null default true;

create or replace function public.forum_set_email_replies(p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.forum_members (user_id, email_replies) values (auth.uid(), coalesce(p_on, true))
  on conflict (user_id) do update set email_replies = coalesce(p_on, true);
end;
$$;
revoke execute on function public.forum_set_email_replies(boolean) from public, anon;
grant execute on function public.forum_set_email_replies(boolean) to authenticated;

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
  elsif auth.uid() is not null then
    -- Class and course discussions work while the community is off, so the member's standing still counts.
    select * into m from public.forum_members where user_id = auth.uid();
  end if;
  return jsonb_build_object(
    'enabled', st.enabled,
    'guidelines', st.guidelines,
    'acceptedGuidelines', m.accepted_guidelines_at is not null,
    'muted', coalesce(m.muted, false),
    'emailReplies', coalesce(m.email_replies, true),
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

/* ============================================================ completed tag */

-- The author, plus whether they have finished the course a discussion belongs to.
create or replace function public.forum_author(p_user uuid, p_course text)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.forum_author(p_user) || jsonb_build_object('completed',
    p_course is not null and p_user is not null
    and exists (select 1 from public.enrollments e where e.user_id = p_user and e.course_id = p_course and e.completed_at is not null));
$$;
revoke execute on function public.forum_author(uuid, text) from public, anon;

create or replace function public.forum_post_json(p public.forum_posts, p_full boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id,
    'categoryId', p.category_id,
    'trackId', p.track_id,
    'batchId', p.batch_id,
    'courseId', p.course_id,
    'author', public.forum_author(p.author_id, p.course_id),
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

create or replace function public.forum_post(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  select * into p from public.forum_posts where id = p_id;
  if not found or not public.forum_can_see_post(p) then raise exception 'This post isn''t available.'; end if;
  return public.forum_post_json(p, true) || jsonb_build_object('thread', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'parentId', c.parent_id,
      'author', public.forum_author(c.author_id, p.course_id),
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

/* ============================================================ course numbers */

-- Learning now: enrolled, not finished, and active on the course in the last 30 days. Completed: finished it.
-- Only for people who can see the course's discussion.
create or replace function public.course_discussion_stats(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.forum_can_see_course(p_course) then return null; end if;
  return jsonb_build_object(
    'learning', (select count(*) from public.enrollments e where e.course_id = p_course and e.completed_at is null and e.last_active_at > now() - interval '30 days'),
    'completed', (select count(*) from public.enrollments e where e.course_id = p_course and e.completed_at is not null));
end;
$$;
revoke execute on function public.course_discussion_stats(text) from public, anon;
grant execute on function public.course_discussion_stats(text) to authenticated;

/* ============================================================ reply emails */

alter table public.email_templates drop constraint if exists email_templates_key_check;
alter table public.email_templates add constraint email_templates_key_check check (key in ('welcome', 'enrolment', 'application', 'application_paid', 'forum_reply'));

insert into public.email_templates (key, label, subject, body) values
('forum_reply', 'Reply to a discussion (to the person who posted or commented)', '{{replier}} replied: {{title}}',
 E'Hi {{name}},\n\n{{replier}} replied to {{what}} "{{title}}" in {{place}}:\n\n{{excerpt}}\n\nRead it and reply here:\n{{link}}\n\nYou get this email when someone replies to you, at most once an hour for each discussion. To stop these emails, untick "Email me when someone replies" on your Discussions page.\n\nCloudTech Academy')
on conflict (key) do nothing;

-- When each person was last emailed about a discussion, so a busy thread sends at most one email an hour.
create table if not exists public.forum_reply_notices (
  user_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.forum_posts (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
alter table public.forum_reply_notices enable row level security;

-- Emails the post's author, and the author of the comment being answered. Never the person replying, never someone
-- who switched these off, and never fails the reply.
create or replace function public.forum_email_on_reply()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  p        public.forum_posts;
  v_site   text := 'https://academy.cloudtechanalytics.com';
  v_link   text;
  v_place  text;
  v_parent uuid;
  v_name   text;
  v_body   text;
  r        record;
  n        int;
begin
  select * into p from public.forum_posts where id = new.post_id;
  if not found or p.deleted_at is not null then return new; end if;

  if p.course_id is not null then
    select v_site || '/classroom/discussions/' || p.id || '?course=' || c.slug, c.title into v_link, v_place
      from public.courses c where c.id = p.course_id;
  elsif p.track_id is not null then
    select v_site || '/classroom/' || t.slug || '/discussions/' || p.id, 'your ' || public.programme_display_name(t) || ' class' into v_link, v_place
      from public.tracks t where t.id = p.track_id;
  else
    v_link := v_site || '/community/post/' || p.id;
    v_place := 'the CloudTech community';
  end if;
  if v_link is null then return new; end if;

  if new.parent_id is not null then
    select c.author_id into v_parent from public.forum_comments c where c.id = new.parent_id and c.deleted_at is null;
  end if;
  select coalesce(nullif(trim(pr.full_name), ''), 'Someone') into v_name from public.profiles pr where pr.id = new.author_id;
  v_body := case when length(new.body) > 400 then left(new.body, 400) || '...' else new.body end;

  for r in
    select distinct on (x.uid) x.uid, x.what from (
      select p.author_id as uid, 'your post' as what, 1 as rank
      union all
      select v_parent, 'your comment on', 2
    ) x
    where x.uid is not null and x.uid is distinct from new.author_id
    order by x.uid, x.rank
  loop
    if exists (select 1 from public.forum_members m where m.user_id = r.uid and not m.email_replies) then continue; end if;
    insert into public.forum_reply_notices (user_id, post_id) values (r.uid, p.id)
    on conflict (user_id, post_id) do update set sent_at = now() where public.forum_reply_notices.sent_at < now() - interval '1 hour';
    get diagnostics n = row_count;
    if n = 0 then continue; end if;
    perform public.queue_email(r.uid, 'forum_reply', jsonb_build_object(
      'replier', coalesce(v_name, 'Someone'), 'what', r.what, 'title', p.title, 'place', v_place, 'excerpt', v_body, 'link', v_link));
  end loop;
  return new;
exception when others then
  return new;
end;
$$;
revoke execute on function public.forum_email_on_reply() from public, anon, authenticated;

drop trigger if exists forum_comments_reply_email on public.forum_comments;
create trigger forum_comments_reply_email after insert on public.forum_comments for each row execute function public.forum_email_on_reply();

notify pgrst, 'reload schema';
