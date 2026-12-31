-- "Meet CloudTech" introductions.
--
-- The CloudTech Analytics website (www.cloudtechanalytics.com/meet-cloudtech) has a form where people express interest
-- in an introductory Zoom conversation. The website has no backend of its own, so it calls
-- submit_introduction_request() here with the public (anon) key. Only admins can read the requests; they follow up
-- from Admin -> Zoom interest, which also gets a "new" count in the admin menu.

create table if not exists public.introduction_requests (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 120),
  email        text not null check (char_length(email) between 5 and 200),
  organisation text check (organisation is null or char_length(organisation) <= 160),
  country      text not null check (char_length(country) between 2 and 80),
  interests    text[] not null default '{}',
  message      text check (message is null or char_length(message) <= 1500),
  consent      boolean not null check (consent),
  source       text check (source is null or char_length(source) <= 120),
  status       text not null default 'new' check (status in ('new', 'contacted', 'scheduled', 'closed')),
  admin_note   text check (admin_note is null or char_length(admin_note) <= 1500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists introduction_requests_created_idx on public.introduction_requests (created_at desc);
create index if not exists introduction_requests_email_idx on public.introduction_requests (lower(email));

alter table public.introduction_requests enable row level security;

-- No public policies: the website writes through submit_introduction_request(), and only admins read or change rows.
drop policy if exists "admins read introduction requests" on public.introduction_requests;
create policy "admins read introduction requests" on public.introduction_requests for select using (public.is_admin());
drop policy if exists "admins update introduction requests" on public.introduction_requests;
create policy "admins update introduction requests" on public.introduction_requests for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins delete introduction requests" on public.introduction_requests;
create policy "admins delete introduction requests" on public.introduction_requests for delete using (public.is_admin());

-- Called by the public website. Sending the form twice from the same email within a day updates the first request
-- rather than adding another, and a burst of submissions is refused so the table can't be flooded.
create or replace function public.submit_introduction_request(
  p_name text,
  p_email text,
  p_organisation text,
  p_country text,
  p_interests text[],
  p_message text,
  p_consent boolean,
  p_source text default null
)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_name    text := nullif(btrim(coalesce(p_name, '')), '');
  v_email   text := lower(nullif(btrim(coalesce(p_email, '')), ''));
  v_org     text := nullif(btrim(coalesce(p_organisation, '')), '');
  v_country text := nullif(btrim(coalesce(p_country, '')), '');
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
  v_source  text := left(nullif(btrim(coalesce(p_source, '')), ''), 120);
  v_interests text[];
  v_existing uuid;
begin
  if coalesce(p_consent, false) is not true then
    raise exception 'Please agree to be contacted about the conversation.';
  end if;
  if v_name is null or char_length(v_name) < 2 then raise exception 'Please tell us your name.'; end if;
  if v_email is null or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Please enter a valid email address.'; end if;
  if v_country is null or char_length(v_country) < 2 then raise exception 'Please tell us your country.'; end if;
  if char_length(v_name) > 120 or char_length(v_email) > 200 or char_length(coalesce(v_org, '')) > 160
     or char_length(v_country) > 80 or char_length(coalesce(v_message, '')) > 1500 then
    raise exception 'One of the answers is too long.';
  end if;

  select coalesce(array_agg(distinct left(btrim(i), 80)), '{}') into v_interests
  from unnest(coalesce(p_interests, '{}')) as i where btrim(i) <> '';
  if cardinality(v_interests) = 0 then raise exception 'Please choose at least one area of interest.'; end if;
  if cardinality(v_interests) > 12 then raise exception 'Please choose fewer areas of interest.'; end if;

  if (select count(*) from public.introduction_requests where created_at > now() - interval '10 minutes') >= 40 then
    raise exception 'We are receiving a lot of requests right now. Please try again in a few minutes.';
  end if;

  select id into v_existing from public.introduction_requests
  where lower(email) = v_email and created_at > now() - interval '1 day'
  order by created_at desc limit 1;

  if v_existing is not null then
    update public.introduction_requests
       set name = v_name, organisation = v_org, country = v_country, interests = v_interests,
           message = coalesce(v_message, message), consent = true, updated_at = now()
     where id = v_existing;
  else
    insert into public.introduction_requests (name, email, organisation, country, interests, message, consent, source)
    values (v_name, v_email, v_org, v_country, v_interests, v_message, true, v_source);
  end if;
end;
$$;

revoke execute on function public.submit_introduction_request(text, text, text, text, text[], text, boolean, text) from public;
grant execute on function public.submit_introduction_request(text, text, text, text, text[], text, boolean, text) to anon, authenticated;

-- The admin menu counts: as in 0037, plus new introduction requests.
create or replace function public.admin_badge_counts()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid     uuid := auth.uid();
  v_default timestamptz := now() - interval '7 days';
  v_seen    jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select coalesce(jsonb_object_agg(section, seen_at), '{}'::jsonb) into v_seen from public.admin_seen where user_id = v_uid;
  return jsonb_build_object(
    'students', (select count(*) from public.profiles
                  where role = 'student' and created_at > coalesce((v_seen ->> 'students')::timestamptz, v_default)),
    'applications', (select count(*) from public.programme_applications
                      where created_at > coalesce((v_seen ->> 'applications')::timestamptz, v_default)),
    'referrals', (select count(*) from public.referrals
                   where created_at > coalesce((v_seen ->> 'referrals')::timestamptz, v_default))
               + (select count(*) from public.referrers where status = 'pending'),
    'feedback', (select count(*) from public.feedback_responses
                  where created_at > coalesce((v_seen ->> 'feedback')::timestamptz, v_default)),
    'enrollments', (select count(*) from public.enrollments
                     where enrolled_at > coalesce((v_seen ->> 'enrollments')::timestamptz, v_default))
                 + (select count(*) from public.programme_enrollments
                     where enrolled_at > coalesce((v_seen ->> 'enrollments')::timestamptz, v_default)),
    'challenges', (select count(*) from public.campaign_registrations
                    where created_at > coalesce((v_seen ->> 'challenges')::timestamptz, v_default)
                       or (status = 'payment_submitted' and submitted_at > coalesce((v_seen ->> 'challenges')::timestamptz, v_default))),
    'introductions', (select count(*) from public.introduction_requests
                       where greatest(created_at, updated_at) > coalesce((v_seen ->> 'introductions')::timestamptz, v_default)
                         and status = 'new'),
    'payments', (select count(*) from public.order_payments where status = 'submitted'),
    'submissions', (select count(*) from public.project_submissions where status = 'submitted'),
    'classroom', (select count(*) from public.assignment_submissions where status = 'submitted'));
end;
$$;

notify pgrst, 'reload schema';
