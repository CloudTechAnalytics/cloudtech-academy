-- Referrers apply, with their bank details, and an admin approves them before they get a link.
--
-- * referrers: one row per learner who wants to refer. They give the account their commission is paid into; an admin
--   reviews it and approves (or rejects with a reason, or later suspends). Only approved referrers get a code, and only
--   their codes earn credit: signing up, applying or registering for a challenge through anyone else's code is ignored.
--   Learners who already had a code before this keep it: they're approved, and asked to add their bank details.
-- * check_referral_code() lets the registration forms show whose code someone has typed in ("Referred by Tolu").
-- * The admin menu's Referrals number also counts referrers waiting for review.

/* ============================================================ referrers */

create table if not exists public.referrers (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  status             text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  bank_name          text check (length(bank_name) <= 100),
  account_name       text check (length(account_name) <= 120),
  account_number     text check (account_number ~ '^[0-9]{6,20}$'),
  phone              text check (length(phone) <= 30),
  admin_note         text check (length(admin_note) <= 500),
  applied_at         timestamptz not null default now(),
  details_updated_at timestamptz,
  reviewed_at        timestamptz,
  reviewed_by        uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
drop trigger if exists referrers_touch on public.referrers;
create trigger referrers_touch before update on public.referrers for each row execute function public.touch_updated_at();
alter table public.referrers enable row level security;
drop policy if exists "read own referrer account" on public.referrers;
create policy "read own referrer account" on public.referrers for select using (user_id = auth.uid() or public.is_admin());

-- Everyone who already had a code keeps referring.
insert into public.referrers (user_id, status, applied_at, reviewed_at)
select user_id, 'approved', created_at, now() from public.referral_codes
on conflict (user_id) do nothing;

create or replace function public.referrer_approved(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.referrers where user_id = p_user and status = 'approved');
$$;
revoke execute on function public.referrer_approved(uuid) from public, anon, authenticated;

/* ============================================================ codes */

-- A referrer's code, made the first time it's needed: up to six letters of their first name and four random
-- characters, e.g. TOLU7K3Q.
create or replace function public.ensure_referral_code(p_user uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_stem text;
begin
  select code into v_code from public.referral_codes where user_id = p_user;
  if found then return v_code; end if;
  select left(regexp_replace(upper(split_part(trim(coalesce(full_name, '')), ' ', 1)), '[^A-Z]', '', 'g'), 6) into v_stem from public.profiles where id = p_user;
  if coalesce(v_stem, '') = '' then v_stem := 'CT'; end if;
  loop
    v_code := v_stem || upper(substr(translate(replace(gen_random_uuid()::text, '-', ''), '01', 'XY'), 1, 4));
    exit when not exists (select 1 from public.referral_codes where code = v_code);
  end loop;
  insert into public.referral_codes (user_id, code) values (p_user, v_code) on conflict (user_id) do nothing;
  return (select code from public.referral_codes where user_id = p_user);
end;
$$;
revoke execute on function public.ensure_referral_code(uuid) from public, anon, authenticated;

-- Only approved referrers have a code to share.
create or replace function public.my_referral_code()
returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if not public.referrer_approved(auth.uid()) then return null; end if;
  return public.ensure_referral_code(auth.uid());
end;
$$;

-- Whose code this is, for the "Referred by" line on registration forms: their first name, or null if it isn't the
-- code of an approved referrer.
create or replace function public.check_referral_code(p_code text)
returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(split_part(trim(p.full_name), ' ', 1), ''), 'a CloudTech learner')
    from public.referral_codes c
    join public.referrers rf on rf.user_id = c.user_id and rf.status = 'approved'
    left join public.profiles p on p.id = c.user_id
   where c.code = upper(trim(coalesce(p_code, '')));
$$;
revoke execute on function public.check_referral_code(text) from public;
grant execute on function public.check_referral_code(text) to anon, authenticated;

/* ============================================================ becoming a referrer */

-- A learner asks to become a referrer, or updates their bank details. New and rejected requests go (back) to review;
-- an approved referrer stays approved, and the admin sees when the details last changed.
create or replace function public.apply_as_referrer(p_bank_name text, p_account_name text, p_account_number text, p_phone text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_bank   text := nullif(trim(coalesce(p_bank_name, '')), '');
  v_name   text := nullif(trim(regexp_replace(coalesce(p_account_name, ''), '\s+', ' ', 'g')), '');
  v_number text := regexp_replace(coalesce(p_account_number, ''), '[^0-9]', '', 'g');
  v_phone  text := nullif(trim(coalesce(p_phone, '')), '');
  v_status text;
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  if v_bank is null or length(v_bank) < 2 then raise exception 'Enter your bank''s name.'; end if;
  if v_name is null or length(v_name) < 3 then raise exception 'Enter the name on the account.'; end if;
  if v_number !~ '^[0-9]{10}$' then raise exception 'Enter your 10-digit account number.'; end if;
  if v_phone is null or length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 7 then raise exception 'Enter a phone number we can reach you on.'; end if;
  if length(v_bank) > 100 or length(v_name) > 120 or length(v_phone) > 30 then raise exception 'One of those is too long.'; end if;

  insert into public.referrers (user_id, status, bank_name, account_name, account_number, phone)
  values (v_uid, 'pending', v_bank, v_name, v_number, v_phone)
  on conflict (user_id) do update
     set bank_name = excluded.bank_name, account_name = excluded.account_name, account_number = excluded.account_number, phone = excluded.phone,
         details_updated_at = now(),
         status = case when public.referrers.status = 'rejected' then 'pending' else public.referrers.status end,
         applied_at = case when public.referrers.status = 'rejected' then now() else public.referrers.applied_at end,
         admin_note = case when public.referrers.status = 'rejected' then null else public.referrers.admin_note end
  returning status into v_status;
  return v_status;
end;
$$;
revoke execute on function public.apply_as_referrer(text, text, text, text) from public, anon;
grant execute on function public.apply_as_referrer(text, text, text, text) to authenticated;

/* ============================================================ crediting: approved referrers only */

create or replace function public.claim_referral(p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_me  public.profiles;
  v_ref uuid;
begin
  if v_uid is null then return; end if;
  select * into v_me from public.profiles where id = v_uid;
  if not found or v_me.created_at < now() - interval '3 days' then return; end if;
  select user_id into v_ref from public.referral_codes where code = upper(trim(coalesce(p_code, '')));
  if v_ref is null or v_ref = v_uid or not public.referrer_approved(v_ref) then return; end if;
  insert into public.referrals (referrer_id, referred_user_id, email, full_name, source)
  values (v_ref, v_uid, lower(v_me.email), nullif(trim(v_me.full_name), ''), 'signup')
  on conflict ((lower(email))) do update set referred_user_id = excluded.referred_user_id
    where public.referrals.referrer_id = excluded.referrer_id and public.referrals.referred_user_id is null;
end;
$$;

create or replace function public.attach_application_referral(p_reference text, p_email text, p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_app public.programme_applications;
  v_ref uuid;
begin
  select * into v_app from public.programme_applications
   where reference = upper(trim(coalesce(p_reference, ''))) and lower(email) = lower(trim(coalesce(p_email, '')))
     and created_at > now() - interval '1 day';
  if not found then return; end if;
  select user_id into v_ref from public.referral_codes where code = upper(trim(coalesce(p_code, '')));
  if v_ref is null or not public.referrer_approved(v_ref) then return; end if;
  if exists (select 1 from public.profiles where id = v_ref and lower(email) = lower(v_app.email)) then return; end if;
  insert into public.referrals (referrer_id, referred_user_id, email, full_name, source, application_id)
  values (v_ref, v_app.user_id, lower(v_app.email), v_app.full_name, 'application', v_app.id)
  on conflict ((lower(email))) do update set application_id = coalesce(public.referrals.application_id, excluded.application_id)
    where public.referrals.referrer_id = excluded.referrer_id;
end;
$$;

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
  if v_ref is null or not public.referrer_approved(v_ref) then return; end if;
  if exists (select 1 from public.profiles where id = v_ref and lower(email) = lower(v_reg.email)) then return; end if;
  insert into public.referrals (referrer_id, referred_user_id, email, full_name, source, campaign_registration_id)
  values (v_ref, v_reg.user_id, lower(v_reg.email), v_reg.full_name, 'challenge', v_reg.id)
  on conflict ((lower(email))) do update set campaign_registration_id = coalesce(public.referrals.campaign_registration_id, excluded.campaign_registration_id)
    where public.referrals.referrer_id = excluded.referrer_id;
end;
$$;

/* ============================================================ what the learner sees */

-- Their referrer account (status, payout details, any note from us), their code once approved, the people they've
-- referred and what they've earned.
create or replace function public.get_my_referrals()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_people jsonb;
  v_acct   public.referrers;
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  select * into v_acct from public.referrers where user_id = v_uid;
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
    'account', case when v_acct.user_id is null then null else jsonb_build_object(
      'status', v_acct.status, 'bankName', v_acct.bank_name, 'accountName', v_acct.account_name, 'accountNumber', v_acct.account_number,
      'phone', v_acct.phone, 'adminNote', v_acct.admin_note, 'appliedAt', v_acct.applied_at) end,
    'people', v_people,
    'earned', coalesce((select sum((p ->> 'earned')::numeric) from jsonb_array_elements(v_people) p), 0),
    'paidOut', coalesce((select sum((p ->> 'paidOut')::numeric) from jsonb_array_elements(v_people) p), 0));
end;
$$;

/* ============================================================ for admins */

create or replace function public.admin_list_referrers()
returns table (user_id uuid, full_name text, email text, status text, bank_name text, account_name text, account_number text, phone text,
               admin_note text, applied_at timestamptz, details_updated_at timestamptz, reviewed_at timestamptz, code text,
               referred bigint, paying bigint, earned numeric, paid_out numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return query
  select rf.user_id, p.full_name, p.email, rf.status, rf.bank_name, rf.account_name, rf.account_number, rf.phone,
         rf.admin_note, rf.applied_at, rf.details_updated_at, rf.reviewed_at, c.code,
         (select count(*) from public.referrals r where r.referrer_id = rf.user_id),
         (select count(*) from public.referrals r where r.referrer_id = rf.user_id and public.referral_status(r) in ('challenge', 'enrolled')),
         coalesce((select sum((public.referral_earnings(r) ->> 'earned')::numeric) from public.referrals r where r.referrer_id = rf.user_id), 0),
         coalesce((select sum(r.reward_paid_amount) from public.referrals r where r.referrer_id = rf.user_id), 0)
    from public.referrers rf
    left join public.profiles p on p.id = rf.user_id
    left join public.referral_codes c on c.user_id = rf.user_id
   order by (rf.status = 'pending') desc, rf.applied_at desc;
end;
$$;

-- Approve, reject (with a reason the learner sees), suspend, or put back to review. Approving gives them a code.
create or replace function public.admin_review_referrer(p_user uuid, p_status text, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status not in ('pending', 'approved', 'rejected', 'suspended') then raise exception 'Unknown status.'; end if;
  if p_status = 'rejected' and length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Say why, so they know what to fix.'; end if;
  update public.referrers
     set status = p_status, admin_note = nullif(trim(coalesce(p_note, '')), ''), reviewed_at = now(), reviewed_by = auth.uid()
   where user_id = p_user;
  if not found then raise exception 'Referrer not found.'; end if;
  if p_status = 'approved' then perform public.ensure_referral_code(p_user); end if;
end;
$$;

revoke execute on function public.admin_list_referrers() from public, anon;
revoke execute on function public.admin_review_referrer(uuid, text, text) from public, anon;
grant execute on function public.admin_list_referrers() to authenticated;
grant execute on function public.admin_review_referrer(uuid, text, text) to authenticated;

/* ============================================================ admin menu: referrers to review */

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
    'payments', (select count(*) from public.order_payments where status = 'submitted'),
    'submissions', (select count(*) from public.project_submissions where status = 'submitted'),
    'classroom', (select count(*) from public.assignment_submissions where status = 'submitted'));
end;
$$;

notify pgrst, 'reload schema';
