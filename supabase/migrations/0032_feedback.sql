-- Learner feedback.
--
-- * The feedback form (/feedback): what they hoped to learn, what got in the way, what would bring them back. Anyone can
--   send it, signed in or not (people who forgot their password are exactly who we want to hear from). Signed-in
--   answers are linked to the account; signed-out ones carry the email they choose to give, if any.
-- * Ratings: 1 to 5 stars and an optional comment, after passing a module check and after finishing a course. One per
--   learner per module or course; rating again updates it.
-- * Only admins read either, through admin_feedback().

create table public.feedback_responses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users (id) on delete set null,
  name       text,
  email      text,
  hoped      text,
  blockers   text[] not null default '{}',
  bring_back text[] not null default '{}',
  comment    text,
  source     text,
  created_at timestamptz not null default now()
);
create index feedback_responses_created_idx on public.feedback_responses (created_at desc);
alter table public.feedback_responses enable row level security;

create table public.course_ratings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  course_id  text not null references public.courses (id) on delete cascade,
  module_id  text not null default '',
  rating     int not null check (rating between 1 and 5),
  comment    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, module_id)
);
create index course_ratings_course_idx on public.course_ratings (course_id);
alter table public.course_ratings enable row level security;

/* ============================================================ sending */

create or replace function public.submit_feedback(p_hoped text, p_blockers text[], p_bring_back text[], p_comment text, p_name text, p_email text, p_source text)
returns void language plpgsql security definer set search_path = public as $$
declare
  pr public.profiles;
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if coalesce(length(trim(p_hoped)), 0) = 0 and coalesce(array_length(p_blockers, 1), 0) = 0
     and coalesce(array_length(p_bring_back, 1), 0) = 0 and coalesce(length(trim(p_comment)), 0) = 0 then
    raise exception 'Answer at least one question.';
  end if;
  if length(coalesce(p_hoped, '')) > 2000 or length(coalesce(p_comment, '')) > 4000 then raise exception 'That''s a bit long. Please shorten it.'; end if;
  if coalesce(array_length(p_blockers, 1), 0) > 12 or coalesce(array_length(p_bring_back, 1), 0) > 12
     or exists (select 1 from unnest(coalesce(p_blockers, '{}') || coalesce(p_bring_back, '{}')) x where length(x) > 60) then
    raise exception 'Something went wrong with your choices. Please try again.';
  end if;
  if v_email is not null and v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Check your email address.'; end if;
  if auth.uid() is not null then
    select * into pr from public.profiles where id = auth.uid();
    if (select count(*) from public.feedback_responses where user_id = auth.uid() and created_at > now() - interval '10 minutes') >= 3 then
      raise exception 'Thanks, we already have your answers. Please try again later.';
    end if;
  elsif (select count(*) from public.feedback_responses where user_id is null and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Too many answers at once. Please try again in a minute.';
  end if;
  insert into public.feedback_responses (user_id, name, email, hoped, blockers, bring_back, comment, source)
  values (auth.uid(),
          coalesce(nullif(trim(pr.full_name), ''), nullif(left(trim(coalesce(p_name, '')), 120), '')),
          coalesce(nullif(pr.email, ''), v_email),
          nullif(trim(coalesce(p_hoped, '')), ''),
          coalesce(p_blockers, '{}'), coalesce(p_bring_back, '{}'),
          nullif(trim(coalesce(p_comment, '')), ''),
          nullif(left(trim(coalesce(p_source, '')), 40), ''));
end;
$$;
revoke execute on function public.submit_feedback(text, text[], text[], text, text, text, text) from public;
grant execute on function public.submit_feedback(text, text[], text[], text, text, text, text) to anon, authenticated;

-- Rates a course (module null) or one of its modules. Only for its learners.
create or replace function public.rate_course(p_course text, p_module text, p_rating int, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose from 1 to 5 stars.'; end if;
  if length(coalesce(p_comment, '')) > 2000 then raise exception 'That''s a bit long. Please shorten it.'; end if;
  if not exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.course_id = p_course) then
    raise exception 'Enrol in the course to rate it.';
  end if;
  insert into public.course_ratings (user_id, course_id, module_id, rating, comment)
  values (auth.uid(), p_course, coalesce(p_module, ''), p_rating, nullif(trim(coalesce(p_comment, '')), ''))
  on conflict (user_id, course_id, module_id) do update set rating = excluded.rating, comment = excluded.comment, updated_at = now();
end;
$$;
revoke execute on function public.rate_course(text, text, int, text) from public, anon;
grant execute on function public.rate_course(text, text, int, text) to authenticated;

create or replace function public.my_course_rating(p_course text, p_module text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rating', r.rating, 'comment', coalesce(r.comment, ''))
  from public.course_ratings r where r.user_id = auth.uid() and r.course_id = p_course and r.module_id = coalesce(p_module, '');
$$;
revoke execute on function public.my_course_rating(text, text) from public, anon;
grant execute on function public.my_course_rating(text, text) to authenticated;

/* ============================================================ reading (admins) */

create or replace function public.admin_feedback()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return jsonb_build_object(
    'responses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'userId', f.user_id, 'name', f.name, 'email', f.email, 'hoped', f.hoped, 'blockers', to_jsonb(f.blockers),
        'bringBack', to_jsonb(f.bring_back), 'comment', f.comment, 'source', f.source, 'createdAt', f.created_at) order by f.created_at desc)
      from (select * from public.feedback_responses order by created_at desc limit 500) f), '[]'::jsonb),
    'courses', coalesce((
      select jsonb_agg(x order by x->>'title') from (
        select jsonb_build_object(
          'courseId', c.id, 'title', c.title,
          'ratings', count(*) filter (where r.module_id = ''),
          'average', round(avg(r.rating) filter (where r.module_id = ''), 2),
          'moduleRatings', count(*) filter (where r.module_id <> ''),
          'moduleAverage', round(avg(r.rating) filter (where r.module_id <> ''), 2)) x
        from public.course_ratings r join public.courses c on c.id = r.course_id
        group by c.id, c.title) y), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'courseId', r.course_id, 'courseTitle', c.title, 'moduleId', nullif(r.module_id, ''), 'rating', r.rating,
        'comment', r.comment, 'name', coalesce(nullif(trim(p.full_name), ''), 'Learner'), 'email', p.email, 'createdAt', r.updated_at) order by r.updated_at desc)
      from (select * from public.course_ratings order by updated_at desc limit 500) r
      join public.courses c on c.id = r.course_id left join public.profiles p on p.id = r.user_id), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;

create or replace function public.admin_delete_feedback(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  delete from public.feedback_responses where id = p_id;
end;
$$;
revoke execute on function public.admin_delete_feedback(uuid) from public, anon;
grant execute on function public.admin_delete_feedback(uuid) to authenticated;

notify pgrst, 'reload schema';
