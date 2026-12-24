-- Referral commissions on paid challenges and Professional programmes, and the "new" counts in the admin menu.
--
-- * Referrals: a referrer now earns a commission only when a friend they referred pays for a challenge or a
--   Professional programme. Free live classes and free courses still count as referrals but earn nothing. Each kind
--   has its own rate: a percentage of what the friend paid, or a fixed amount per paid challenge or programme.
--   Registering for a challenge through a referral link is now recorded, like applying or signing up. Commissions are
--   worked out from the payments themselves; "Mark paid" records how much has been paid out, so anything the friend
--   pays later shows as due again.
-- * Admin menu: admin_badge_counts() returns, for each menu item, what arrived since this admin last opened it (new
--   applications, registrations, students...) or what still needs doing (payments to confirm, projects to review).

/* ============================================================ referral settings: commission rates */

alter table public.referral_settings
  add column if not exists programme_rate_type text not null default 'percent' check (programme_rate_type in ('percent', 'fixed')),
  add column if not exists programme_rate      numeric(12, 2) not null default 0 check (programme_rate >= 0),
  add column if not exists challenge_rate_type text not null default 'percent' check (challenge_rate_type in ('percent', 'fixed')),
  add column if not exists challenge_rate      numeric(12, 2) not null default 0 check (challenge_rate >= 0),
  add column if not exists currency            text not null default 'NGN';

-- The reward is now described by the rates; the words are optional.
alter table public.referral_settings drop constraint if exists referral_needs_reward;
alter table public.referral_settings drop constraint if exists referral_needs_reward_or_rate;
alter table public.referral_settings add constraint referral_needs_reward_or_rate
  check (not enabled or length(trim(reward)) > 0 or programme_rate > 0 or challenge_rate > 0);
alter table public.referral_settings drop constraint if exists referral_percent_max;
alter table public.referral_settings add constraint referral_percent_max
  check ((programme_rate_type <> 'percent' or programme_rate <= 100) and (challenge_rate_type <> 'percent' or challenge_rate <= 100));

/* ============================================================ referrals: challenges, and amounts paid out */

alter table public.referrals drop constraint if exists referrals_source_check;
alter table public.referrals add constraint referrals_source_check check (source in ('signup', 'application', 'challenge'));
alter table public.referrals
  add column if not exists campaign_registration_id uuid references public.campaign_registrations (id) on delete set null,
  add column if not exists reward_paid_amount       numeric(12, 2) not null default 0 check (reward_paid_amount >= 0);

-- What a referred friend has paid for, and what the referrer has earned from it. Only money paid from a day before
-- the referral onwards counts. Programmes: confirmed payments on their programme orders, plus payments recorded on
-- their applications before they made an account. Challenges: fees for registrations we've verified.
create or replace function public.referral_earnings(r public.referrals)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  s        public.referral_settings;
  v_uid    uuid := coalesce(r.referred_user_id, (select p.id from public.profiles p where lower(p.email) = lower(r.email) limit 1));
  v_since  timestamptz := r.created_at - interval '1 day';
  p_paid   numeric := 0;
  p_count  int := 0;
  c_paid   numeric := 0;
  c_count  int := 0;
  p_earned numeric := 0;
  c_earned numeric := 0;
begin
  select * into s from public.referral_settings where id = 1;

  with pay as (
    select o.track_id, op.amount
      from public.order_payments op join public.course_orders o on o.id = op.order_id
     where v_uid is not null and op.user_id = v_uid and o.track_id is not null
       and op.status = 'confirmed' and coalesce(op.confirmed_at, op.created_at) >= v_since
    union all
    select a.track_id, ap.amount
      from public.application_payments ap join public.programme_applications a on a.id = ap.application_id
     where lower(a.email) = lower(r.email) and ap.order_payment_id is null and ap.created_at >= v_since
  )
  select coalesce(sum(amount), 0), count(distinct track_id) into p_paid, p_count from pay;

  select coalesce(sum(coalesce(cr.amount_paid, cr.amount_due)), 0), count(*) into c_paid, c_count
    from public.campaign_registrations cr
   where (lower(cr.email) = lower(r.email) or (v_uid is not null and cr.user_id = v_uid))
     and cr.status in ('payment_verified', 'confirmed') and coalesce(cr.amount_paid, cr.amount_due) > 0
     and cr.created_at >= v_since;

  if s.id is not null then
    p_earned := case when s.programme_rate_type = 'fixed' then s.programme_rate * p_count else round(p_paid * s.programme_rate / 100) end;
    c_earned := case when s.challenge_rate_type = 'fixed' then s.challenge_rate * c_count else round(c_paid * s.challenge_rate / 100) end;
  end if;

  return jsonb_build_object(
    'programmePaid', p_paid, 'programmeCount', p_count, 'programmeEarned', p_earned,
    'challengePaid', c_paid, 'challengeCount', c_count, 'challengeEarned', c_earned,
    'earned', p_earned + c_earned);
end;
$$;
revoke execute on function public.referral_earnings(public.referrals) from public, anon, authenticated;

-- How far a referred person has got: 'enrolled' (paid for a programme), 'challenge' (paid for a challenge),
-- 'applied', 'registered' (signed up for a challenge, not paid yet) or 'signed_up'.
create or replace function public.referral_status(r public.referrals)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.programme_applications a where lower(a.email) = lower(r.email) and a.status in ('paid', 'enrolled'))
      or exists (select 1 from public.programme_enrollments pe
                  where pe.source = 'purchase'
                    and pe.user_id = coalesce(r.referred_user_id, (select p.id from public.profiles p where lower(p.email) = lower(r.email) limit 1)))
      then 'enrolled'
    when exists (select 1 from public.campaign_registrations cr
                  where (lower(cr.email) = lower(r.email) or cr.user_id = r.referred_user_id)
                    and cr.status in ('payment_verified', 'confirmed') and coalesce(cr.amount_paid, cr.amount_due) > 0)
      then 'challenge'
    when exists (select 1 from public.programme_applications a where lower(a.email) = lower(r.email))
      then 'applied'
    when exists (select 1 from public.campaign_registrations cr where lower(cr.email) = lower(r.email) and cr.status <> 'cancelled')
      then 'registered'
    else 'signed_up'
  end;
$$;
revoke execute on function public.referral_status(public.referrals) from public, anon, authenticated;

-- Rewards marked paid before commissions existed: treat what they've earned so far as paid out.
update public.referrals r set reward_paid_amount = (public.referral_earnings(r) ->> 'earned')::numeric
 where r.reward_paid and r.reward_paid_amount = 0;

/* ============================================================ challenge registrations through a referral link */

-- Records that a challenge registration came through a referral link. Needs the registration's reference and email
-- (only the person who registered has both), and only works within a day of registering.
create or replace function public.attach_campaign_referral(p_reference text, p_email text, p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_reg public.campaign_registrations;
  v_ref uuid;
begin
  select * into v_reg from public.campaign_registrations
   where reference = upper(trim(coalesce(p_reference, ''))) and lower(email) = lower(trim(coalesce(p_email, '')))
     and created_at > now() - interval '1 day';
  if not found then return; end if;
  select user_id into v_ref from public.referral_codes where code = upper(trim(coalesce(p_code, '')));
  if v_ref is null then return; end if;
  -- No referring yourself.
  if exists (select 1 from public.profiles where id = v_ref and lower(email) = lower(v_reg.email)) then return; end if;
  insert into public.referrals (referrer_id, referred_user_id, email, full_name, source, campaign_registration_id)
  values (v_ref, v_reg.user_id, lower(v_reg.email), v_reg.full_name, 'challenge', v_reg.id)
  on conflict ((lower(email))) do update set campaign_registration_id = coalesce(public.referrals.campaign_registration_id, excluded.campaign_registration_id)
    where public.referrals.referrer_id = excluded.referrer_id;
end;
$$;
revoke execute on function public.attach_campaign_referral(text, text, text) from public;
grant execute on function public.attach_campaign_referral(text, text, text) to anon, authenticated;

/* ============================================================ what learners and admins see */

-- The learner's code, the people they've referred (first names only), what each has earned them, and the totals.
create or replace function public.get_my_referrals()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_people jsonb;
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'firstName', coalesce(nullif(split_part(trim(coalesce(r.full_name, '')), ' ', 1), ''), 'A friend'),
           'status', public.referral_status(r),
           'earned', (public.referral_earnings(r) ->> 'earned')::numeric,
           'paidOut', r.reward_paid_amount,
           'rewardPaid', r.reward_paid_amount > 0 and r.reward_paid_amount >= (public.referral_earnings(r) ->> 'earned')::numeric,
           'joinedAt', r.created_at) order by r.created_at desc), '[]'::jsonb)
    into v_people
    from public.referrals r where r.referrer_id = v_uid;
  return jsonb_build_object(
    'code', public.my_referral_code(),
    'people', v_people,
    'earned', coalesce((select sum((p ->> 'earned')::numeric) from jsonb_array_elements(v_people) p), 0),
    'paidOut', coalesce((select sum((p ->> 'paidOut')::numeric) from jsonb_array_elements(v_people) p), 0));
end;
$$;

drop function if exists public.admin_list_referrals();
create or replace function public.admin_list_referrals()
returns table (id uuid, referrer_id uuid, referrer_name text, referrer_email text, code text, full_name text, email text, source text,
               status text, programme text, challenge text, earnings jsonb, reward_paid_amount numeric, reward_paid boolean,
               reward_note text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return query
  select r.id, r.referrer_id, p.full_name, p.email, c.code, r.full_name, r.email, r.source, public.referral_status(r),
         (select public.programme_display_name(t) from public.programme_applications a join public.tracks t on t.id = a.track_id
           where lower(a.email) = lower(r.email) order by (a.status in ('paid', 'enrolled')) desc, a.created_at desc limit 1),
         (select cp.title from public.campaign_registrations cr join public.campaigns cp on cp.id = cr.campaign_id
           where lower(cr.email) = lower(r.email) and cr.status <> 'cancelled'
           order by (cr.status in ('payment_verified', 'confirmed')) desc, cr.created_at desc limit 1),
         public.referral_earnings(r), r.reward_paid_amount, r.reward_paid, r.reward_note, r.created_at
    from public.referrals r
    left join public.profiles p on p.id = r.referrer_id
    left join public.referral_codes c on c.user_id = r.referrer_id
   order by r.created_at desc;
end;
$$;

-- "Mark paid" pays out everything earned so far; "Mark unpaid" takes it back. Anything earned later shows as due again.
create or replace function public.admin_set_referral_reward(p_id uuid, p_paid boolean, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.referrals;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select * into r from public.referrals where id = p_id;
  if not found then raise exception 'Referral not found.'; end if;
  update public.referrals
     set reward_paid = coalesce(p_paid, false),
         reward_paid_amount = case when coalesce(p_paid, false) then (public.referral_earnings(r) ->> 'earned')::numeric else 0 end,
         reward_note = nullif(trim(coalesce(p_note, '')), '')
   where id = p_id;
end;
$$;

revoke execute on function public.get_my_referrals() from public, anon;
revoke execute on function public.admin_list_referrals() from public, anon;
revoke execute on function public.admin_set_referral_reward(uuid, boolean, text) from public, anon;
grant execute on function public.get_my_referrals() to authenticated;
grant execute on function public.admin_list_referrals() to authenticated;
grant execute on function public.admin_set_referral_reward(uuid, boolean, text) to authenticated;

/* ============================================================ admin menu counts */

create table if not exists public.admin_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  section text not null check (section ~ '^[a-z_]{2,40}$'),
  seen_at timestamptz not null default now(),
  primary key (user_id, section)
);
alter table public.admin_seen enable row level security;
drop policy if exists "admins manage their own seen marks" on public.admin_seen;
create policy "admins manage their own seen marks" on public.admin_seen for all
  using (user_id = auth.uid() and public.is_admin()) with check (user_id = auth.uid() and public.is_admin());

-- The admin has just opened a menu item: what's there now is no longer new.
create or replace function public.admin_mark_seen(p_section text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  insert into public.admin_seen (user_id, section, seen_at) values (auth.uid(), p_section, now())
  on conflict (user_id, section) do update set seen_at = now();
end;
$$;

-- For each admin menu item, the number to show beside it. "New" items count what arrived since this admin last opened
-- the item (the last week, for an item they've never opened). Payments, projects and assignments count what still
-- needs doing, whenever it arrived.
create or replace function public.admin_badge_counts()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_default timestamptz := now() - interval '7 days';
  v_seen jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  select coalesce(jsonb_object_agg(section, seen_at), '{}'::jsonb) into v_seen from public.admin_seen where user_id = v_uid;
  return jsonb_build_object(
    'students', (select count(*) from public.profiles
                  where role = 'student' and created_at > coalesce((v_seen ->> 'students')::timestamptz, v_default)),
    'applications', (select count(*) from public.programme_applications
                      where created_at > coalesce((v_seen ->> 'applications')::timestamptz, v_default)),
    'referrals', (select count(*) from public.referrals
                   where created_at > coalesce((v_seen ->> 'referrals')::timestamptz, v_default)),
    'feedback', (select count(*) from public.feedback_responses
                  where created_at > coalesce((v_seen ->> 'feedback')::timestamptz, v_default)),
    'enrollments', (select count(*) from public.enrollments
                     where enrolled_at > coalesce((v_seen ->> 'enrollments')::timestamptz, v_default))
                 + (select count(*) from public.programme_enrollments
                     where enrolled_at > coalesce((v_seen ->> 'enrollments')::timestamptz, v_default)),
    'challenges', (select count(*) from public.campaign_registrations
                    where created_at > coalesce((v_seen ->> 'challenges')::timestamptz, v_default)
                       or (status = 'payment_submitted' and submitted_at > coalesce((v_seen ->> 'challenges')::timestamptz, v_default))),
    'payments', (select count(*) from public.order_payments where status = 'submitted'),
    'submissions', (select count(*) from public.project_submissions where status = 'submitted'),
    'classroom', (select count(*) from public.assignment_submissions where status = 'submitted'));
end;
$$;

revoke execute on function public.admin_mark_seen(text) from public, anon;
revoke execute on function public.admin_badge_counts() from public, anon;
grant execute on function public.admin_mark_seen(text) to authenticated;
grant execute on function public.admin_badge_counts() to authenticated;

notify pgrst, 'reload schema';
