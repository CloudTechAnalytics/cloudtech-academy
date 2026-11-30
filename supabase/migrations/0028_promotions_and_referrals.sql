-- Programme promotions with deadlines, and the referral programme.
--
-- * Programmes get the promotion name and dates courses already have ("Early Bird", ends 31 Dec). The price a learner
--   is charged follows the same rule the site shows: the promotional price only while the promotion is switched on and
--   today is inside its dates.
-- * Referrals: every learner can have a personal code. A visitor who arrives through a referral link and then creates an
--   account, or applies for a programme, is recorded against the person who referred them (the first referrer wins).
--   Whether they signed up, applied or enrolled is worked out from the existing tables, so it is always current.
--   The reward is whatever the admin writes in the settings; admins mark each reward paid by hand.

/* ============================================================ programme promotions */

alter table public.tracks
  add column if not exists discount_label text,
  add column if not exists discount_start timestamptz,
  add column if not exists discount_end   timestamptz;

create or replace function public.programme_charge(p_track public.tracks)
returns numeric language sql stable as $$
  select case when p_track.discount_active
                and p_track.discount_price is not null and p_track.discount_price < p_track.price
                and (p_track.discount_start is null or p_track.discount_start <= now())
                and (p_track.discount_end is null or p_track.discount_end >= now())
              then p_track.discount_price else p_track.price end;
$$;

/* ============================================================ referral settings */

create table public.referral_settings (
  id         int primary key default 1 check (id = 1),
  enabled    boolean not null default false,
  -- What the referrer gets, in words, e.g. "NGN 10,000 for every friend who enrolls in a Professional Programme".
  reward     text not null default '' check (length(reward) <= 200),
  terms      text check (length(terms) <= 1000),
  updated_at timestamptz not null default now(),
  constraint referral_needs_reward check (not enabled or length(trim(reward)) > 0)
);
insert into public.referral_settings default values;
alter table public.referral_settings enable row level security;
create policy "anyone reads referral settings" on public.referral_settings for select using (true);
create policy "admins update referral settings" on public.referral_settings for update using (public.is_admin()) with check (public.is_admin());

/* ============================================================ codes and referrals */

create table public.referral_codes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[A-Z0-9]{4,16}$'),
  created_at timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
create policy "read own referral code" on public.referral_codes for select using (user_id = auth.uid() or public.is_admin());

create table public.referrals (
  id               uuid primary key default gen_random_uuid(),
  referrer_id      uuid not null references auth.users (id) on delete cascade,
  referred_user_id uuid references auth.users (id) on delete set null,
  email            text not null,
  full_name        text,
  source           text not null check (source in ('signup', 'application')),
  application_id   uuid references public.programme_applications (id) on delete set null,
  reward_paid      boolean not null default false,
  reward_note      text check (length(reward_note) <= 500),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
-- One referrer per person: whoever referred them first.
create unique index referrals_one_per_person on public.referrals (lower(email));
create index referrals_referrer_idx on public.referrals (referrer_id, created_at desc);
create trigger referrals_touch before update on public.referrals for each row execute function public.touch_updated_at();
alter table public.referrals enable row level security;
create policy "admins manage referrals" on public.referrals for all using (public.is_admin()) with check (public.is_admin());

-- How far a referred person has got: 'enrolled' (paid for a programme), 'applied', or 'signed_up'.
create or replace function public.referral_status(r public.referrals)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.programme_applications a where lower(a.email) = lower(r.email) and a.status in ('paid', 'enrolled'))
      or exists (select 1 from public.programme_enrollments pe
                  where pe.source = 'purchase'
                    and pe.user_id = coalesce(r.referred_user_id, (select p.id from public.profiles p where lower(p.email) = lower(r.email) limit 1)))
      then 'enrolled'
    when exists (select 1 from public.programme_applications a where lower(a.email) = lower(r.email))
      then 'applied'
    else 'signed_up'
  end;
$$;
revoke execute on function public.referral_status(public.referrals) from public, anon, authenticated;

/* ============================================================ for learners */

-- The signed-in learner's code, created the first time they ask: up to six letters of their first name and four
-- random characters, e.g. TOLU7K3Q.
create or replace function public.my_referral_code()
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_code text;
  v_stem text;
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  select code into v_code from public.referral_codes where user_id = v_uid;
  if found then return v_code; end if;
  select left(regexp_replace(upper(split_part(trim(coalesce(full_name, '')), ' ', 1)), '[^A-Z]', '', 'g'), 6) into v_stem from public.profiles where id = v_uid;
  if coalesce(v_stem, '') = '' then v_stem := 'CT'; end if;
  loop
    v_code := v_stem || upper(substr(translate(replace(gen_random_uuid()::text, '-', ''), '01', 'XY'), 1, 4));
    exit when not exists (select 1 from public.referral_codes where code = v_code);
  end loop;
  insert into public.referral_codes (user_id, code) values (v_uid, v_code) on conflict (user_id) do nothing;
  return (select code from public.referral_codes where user_id = v_uid);
end;
$$;

-- The learner's code and the people they've referred: first names only, how far each has got, and the reward.
create or replace function public.get_my_referrals()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  return jsonb_build_object(
    'code', public.my_referral_code(),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
               'firstName', coalesce(nullif(split_part(trim(coalesce(r.full_name, '')), ' ', 1), ''), 'A friend'),
               'status', public.referral_status(r),
               'rewardPaid', r.reward_paid,
               'joinedAt', r.created_at) order by r.created_at desc)
        from public.referrals r where r.referrer_id = v_uid), '[]'::jsonb));
end;
$$;

-- Records that the signed-in learner was referred, right after they create their account. Quietly does nothing for a
-- code that doesn't exist, the learner's own code, an account older than three days, or someone already referred.
create or replace function public.claim_referral(p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_me   public.profiles;
  v_ref  uuid;
begin
  if v_uid is null then return; end if;
  select * into v_me from public.profiles where id = v_uid;
  if not found or v_me.created_at < now() - interval '3 days' then return; end if;
  select user_id into v_ref from public.referral_codes where code = upper(trim(coalesce(p_code, '')));
  if v_ref is null or v_ref = v_uid then return; end if;
  insert into public.referrals (referrer_id, referred_user_id, email, full_name, source)
  values (v_ref, v_uid, lower(v_me.email), nullif(trim(v_me.full_name), ''), 'signup')
  on conflict ((lower(email))) do update set referred_user_id = excluded.referred_user_id
    where public.referrals.referrer_id = excluded.referrer_id and public.referrals.referred_user_id is null;
end;
$$;

-- Records that an application came through a referral link. Needs the application's reference and email (only the
-- applicant has both), and only works within a day of applying.
create or replace function public.attach_application_referral(p_reference text, p_email text, p_code text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_app  public.programme_applications;
  v_ref  uuid;
begin
  select * into v_app from public.programme_applications
   where reference = upper(trim(coalesce(p_reference, ''))) and lower(email) = lower(trim(coalesce(p_email, '')))
     and created_at > now() - interval '1 day';
  if not found then return; end if;
  select user_id into v_ref from public.referral_codes where code = upper(trim(coalesce(p_code, '')));
  if v_ref is null then return; end if;
  -- No referring yourself.
  if exists (select 1 from public.profiles where id = v_ref and lower(email) = lower(v_app.email)) then return; end if;
  insert into public.referrals (referrer_id, referred_user_id, email, full_name, source, application_id)
  values (v_ref, v_app.user_id, lower(v_app.email), v_app.full_name, 'application', v_app.id)
  on conflict ((lower(email))) do update set application_id = coalesce(public.referrals.application_id, excluded.application_id)
    where public.referrals.referrer_id = excluded.referrer_id;
end;
$$;

-- Someone referred through an application who later creates an account is linked to it.
create or replace function public.link_referrals_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.referrals set referred_user_id = new.id where lower(email) = lower(new.email) and referred_user_id is null;
  return new;
exception when others then
  return new;
end;
$$;
create trigger profiles_link_referrals after insert on public.profiles for each row execute function public.link_referrals_on_signup();

/* ============================================================ for admins */

create or replace function public.admin_list_referrals()
returns table (id uuid, referrer_id uuid, referrer_name text, referrer_email text, code text, full_name text, email text, source text,
               status text, programme text, reward_paid boolean, reward_note text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  return query
  select r.id, r.referrer_id, p.full_name, p.email, c.code, r.full_name, r.email, r.source, public.referral_status(r),
         (select public.programme_display_name(t) from public.programme_applications a join public.tracks t on t.id = a.track_id
           where lower(a.email) = lower(r.email) order by (a.status in ('paid', 'enrolled')) desc, a.created_at desc limit 1),
         r.reward_paid, r.reward_note, r.created_at
    from public.referrals r
    left join public.profiles p on p.id = r.referrer_id
    left join public.referral_codes c on c.user_id = r.referrer_id
   order by r.created_at desc;
end;
$$;

create or replace function public.admin_set_referral_reward(p_id uuid, p_paid boolean, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.referrals set reward_paid = coalesce(p_paid, false), reward_note = nullif(trim(coalesce(p_note, '')), '') where id = p_id;
  if not found then raise exception 'Referral not found.'; end if;
end;
$$;

/* ============================================================ permissions */

revoke execute on function public.my_referral_code() from public, anon;
revoke execute on function public.get_my_referrals() from public, anon;
revoke execute on function public.claim_referral(text) from public, anon;
revoke execute on function public.attach_application_referral(text, text, text) from public;
revoke execute on function public.admin_list_referrals() from public, anon;
revoke execute on function public.admin_set_referral_reward(uuid, boolean, text) from public, anon;
grant execute on function public.my_referral_code() to authenticated;
grant execute on function public.get_my_referrals() to authenticated;
grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.attach_application_referral(text, text, text) to anon, authenticated;
grant execute on function public.admin_list_referrals() to authenticated;
grant execute on function public.admin_set_referral_reward(uuid, boolean, text) to authenticated;

notify pgrst, 'reload schema';
