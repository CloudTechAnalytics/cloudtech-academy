-- Course discussions: every course gets its own discussion, open to the learners taking it (and admins), whatever the
-- community switch says, like a programme's class forum. Learners see how many people are working on the same course.
-- Also fixes forum_overview: while the community was switched off it never read the member's row, so a programme
-- student who accepted the guidelines in their class discussions was asked to accept them again, forever.

/* ============================================================ where a post lives */

alter table public.forum_posts add column course_id text references public.courses (id) on delete cascade;
create index forum_posts_course_idx on public.forum_posts (course_id, last_activity_at desc) where course_id is not null;

alter table public.forum_posts drop constraint forum_post_place;
alter table public.forum_posts add constraint forum_post_place check (num_nonnulls(category_id, track_id, course_id) = 1);

-- A course's discussion is for the people enrolled in it, however they got in, and for admins.
create or replace function public.forum_can_see_course(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (auth.uid() is not null and exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.course_id = p_course));
$$;
revoke execute on function public.forum_can_see_course(text) from public, anon;

create or replace function public.forum_can_see_post(p public.forum_posts)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p.course_id is not null then public.forum_can_see_course(p.course_id)
              else public.forum_can_see(p.category_id, p.track_id, p.batch_id) end;
$$;
revoke execute on function public.forum_can_see_post(public.forum_posts) from public, anon;

-- Raises unless the signed-in user may write where this post lives.
create or replace function public.forum_check_writer_post(p public.forum_posts)
returns void language plpgsql stable security definer set search_path = public as $$
declare
  m public.forum_members;
begin
  if p.course_id is null then
    perform public.forum_check_writer(p.category_id, p.track_id, p.batch_id);
    return;
  end if;
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if not public.forum_can_see_course(p.course_id) then raise exception 'Enrol in the course to join its discussion.'; end if;
  if public.is_admin() then return; end if;
  select * into m from public.forum_members where user_id = auth.uid();
  if m.accepted_guidelines_at is null then raise exception 'Please accept the community guidelines first.'; end if;
  if m.muted then raise exception 'Your account can''t post in the community right now. Contact the Academy team.'; end if;
end;
$$;
revoke execute on function public.forum_check_writer_post(public.forum_posts) from public, anon;

/* ============================================================ the member's standing, whether or not the community is on */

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

/* ============================================================ reading */

create or replace function public.forum_post_json(p public.forum_posts, p_full boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id,
    'categoryId', p.category_id,
    'trackId', p.track_id,
    'batchId', p.batch_id,
    'courseId', p.course_id,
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

-- A page of one course's discussion: pinned first, then the most recently active.
create or replace function public.forum_course_feed(p_course text, p_search text, p_before timestamptz, p_limit int)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.forum_post_json(x.p, false) order by x.ord), '[]'::jsonb)
  from (
    select p, row_number() over (order by (p.is_pinned and p_before is null) desc, p.last_activity_at desc) as ord
    from public.forum_posts p
    where p.course_id = p_course
      and public.forum_can_see_course(p_course)
      and (p.deleted_at is null or exists (select 1 from public.forum_comments c where c.post_id = p.id and c.deleted_at is null))
      and (p_before is null or p.last_activity_at < p_before)
      and (coalesce(trim(p_search), '') = '' or p.title ilike '%' || trim(p_search) || '%' or p.body ilike '%' || trim(p_search) || '%')
    order by ord
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
  ) x;
$$;
revoke execute on function public.forum_course_feed(text, text, timestamptz, int) from public, anon;
grant execute on function public.forum_course_feed(text, text, timestamptz, int) to authenticated;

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

-- How many people are working on a course: enrolled, and active on it in the last 30 days. Only for its learners.
create or replace function public.course_learner_count(p_course text)
returns int language plpgsql stable security definer set search_path = public as $$
begin
  if not public.forum_can_see_course(p_course) then return null; end if;
  return (select count(*) from public.enrollments e where e.course_id = p_course and e.last_active_at > now() - interval '30 days');
end;
$$;
revoke execute on function public.course_learner_count(text) from public, anon;
grant execute on function public.course_learner_count(text) to authenticated;

/* ============================================================ taking part */

create or replace function public.forum_create_course_post(p_course text, p_title text, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  draft public.forum_posts;
begin
  if not exists (select 1 from public.courses where id = p_course) then raise exception 'That course doesn''t exist.'; end if;
  draft.course_id := p_course;
  perform public.forum_check_writer_post(draft);
  if length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Give your post a title.'; end if;
  if length(trim(coalesce(p_body, ''))) < 2 then raise exception 'Write something in your post.'; end if;
  if not public.is_admin() and (select count(*) from public.forum_posts where author_id = auth.uid() and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'You''re posting quickly. Please wait a few minutes.';
  end if;
  insert into public.forum_posts (course_id, author_id, title, body) values (p_course, auth.uid(), trim(p_title), trim(p_body)) returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.forum_create_course_post(text, text, text) from public, anon;
grant execute on function public.forum_create_course_post(text, text, text) to authenticated;

create or replace function public.forum_edit_post(p_id uuid, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  select * into p from public.forum_posts where id = p_id and deleted_at is null;
  if not found then raise exception 'Post not found.'; end if;
  if not public.is_admin() and p.author_id is distinct from auth.uid() then raise exception 'You can only edit your own posts.'; end if;
  perform public.forum_check_writer_post(p);
  if length(trim(coalesce(p_title, ''))) < 3 or length(trim(coalesce(p_body, ''))) < 2 then raise exception 'Give your post a title and some words.'; end if;
  update public.forum_posts set title = trim(p_title), body = trim(p_body) where id = p_id;
end;
$$;
revoke execute on function public.forum_edit_post(uuid, text, text) from public, anon;
grant execute on function public.forum_edit_post(uuid, text, text) to authenticated;

create or replace function public.forum_comment(p_post uuid, p_parent uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  p      public.forum_posts;
  v_par  uuid;
  v_id   uuid;
begin
  select * into p from public.forum_posts where id = p_post;
  if not found then raise exception 'Post not found.'; end if;
  perform public.forum_check_writer_post(p);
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

create or replace function public.forum_toggle_like(p_type text, p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  p public.forum_posts;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if p_type = 'post' then select * into p from public.forum_posts where id = p_id and deleted_at is null;
  elsif p_type = 'comment' then select fp.* into p from public.forum_posts fp join public.forum_comments c on c.post_id = fp.id where c.id = p_id and c.deleted_at is null;
  else raise exception 'Unknown item.'; end if;
  if not found or not public.forum_can_see_post(p) then raise exception 'It isn''t available.'; end if;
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
  if not found or not public.forum_can_see_post(p) then raise exception 'It isn''t available.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 2 then raise exception 'Say briefly what''s wrong.'; end if;
  insert into public.forum_reports (target_type, target_id, reporter_id, reason) values (p_type, p_id, auth.uid(), left(trim(p_reason), 500))
  on conflict (target_type, target_id, reporter_id) do update set reason = excluded.reason, status = 'open', created_at = now();
end;
$$;
revoke execute on function public.forum_report(text, uuid, text) from public, anon;
grant execute on function public.forum_report(text, uuid, text) to authenticated;

/* ============================================================ moderation: say which course a report is in */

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
        'courseId', coalesce(p.course_id, cp.course_id),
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
