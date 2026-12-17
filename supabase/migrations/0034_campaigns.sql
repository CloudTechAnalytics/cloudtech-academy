-- Challenges & Promotions: reusable, database-driven campaigns (a 14-day data challenge, a business analysis
-- bootcamp...) with their own landing page, registration form, payment verification and promotion on the site.
--
-- * campaigns holds everything a landing page shows. Nothing about a particular campaign is in the frontend.
-- * Anyone can read published campaigns through list_public_campaigns() / get_campaign(); "students" campaigns only
--   when signed in. Admins can also read drafts through get_campaign(), which is how the preview works.
-- * Registrations are only written through register_for_campaign(): it checks the campaign is open and not full,
--   refuses a second registration with the same email, fixes the amount due (early-bird or regular) and gives a
--   reference. Registering never counts as paying: a paid campaign starts at pending_payment.
-- * The registrant can look up their registration with reference + email and tell us they've paid
--   (payment_submitted). An admin verifies the payment and confirms the place.
-- * campaign_daily_stats keeps anonymous daily counts (page views, card impressions, card clicks, form submissions).
--   No per-person tracking.

/* ============================================================ campaigns */

create table public.campaigns (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  title                text not null check (length(trim(title)) between 3 and 150),
  headline             text check (length(headline) <= 200),
  short_description    text check (length(short_description) <= 400),
  description          text check (length(description) <= 12000),
  category             text not null default 'data_analytics' check (category in ('data_analytics', 'business_analysis', 'data_science', 'ai', 'cloud', 'other')),
  cover_image          text,
  video_url            text check (video_url is null or video_url ~* '^https?://\S+$'),
  tools                text[] not null default '{}',

  starts_on            date,
  ends_on              date,
  registration_opens   timestamptz,
  registration_closes  timestamptz,
  session_time         text check (length(session_time) <= 200),
  delivery_format      text not null default 'online' check (delivery_format in ('online', 'physical', 'hybrid')),
  location             text check (length(location) <= 300),
  capacity             int check (capacity is null or capacity > 0),
  audience             text[] not null default '{}',
  outcomes             text[] not null default '{}',
  benefits             text[] not null default '{}',
  activities           text[] not null default '{}',
  faqs                 jsonb not null default '[]'::jsonb check (jsonb_typeof(faqs) = 'array'),

  currency             text not null default 'NGN',
  -- null or 0: free.
  price                numeric(12, 2) check (price is null or price >= 0),
  early_price          numeric(12, 2) check (early_price is null or early_price >= 0),
  early_deadline       timestamptz,
  pricing_note         text check (length(pricing_note) <= 400),
  payment_instructions text check (length(payment_instructions) <= 2000),
  whatsapp_url         text check (whatsapp_url is null or whatsapp_url ~* '^https://\S+$'),

  show_on_dashboard    boolean not null default true,
  show_banner          boolean not null default false,
  show_on_homepage     boolean not null default false,
  is_featured          boolean not null default false,
  visibility           text not null default 'public' check (visibility in ('public', 'students')),
  status               text not null default 'draft' check (status in ('draft', 'published', 'unpublished', 'archived')),

  created_by           uuid default auth.uid() references auth.users (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint campaign_ends_after_start check (ends_on is null or starts_on is null or ends_on >= starts_on),
  constraint campaign_closes_after_opens check (registration_closes is null or registration_opens is null or registration_closes > registration_opens),
  constraint campaign_early_below_price check (early_price is null or price is null or early_price < price)
);
create index campaigns_status_idx on public.campaigns (status, starts_on);
create trigger campaigns_touch before update on public.campaigns for each row execute function public.touch_updated_at();

create table public.campaign_registrations (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null unique,
  campaign_id      uuid not null references public.campaigns (id) on delete restrict,
  user_id          uuid references auth.users (id) on delete set null,
  full_name        text not null check (length(trim(full_name)) between 3 and 120),
  email            text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  whatsapp         text not null check (length(whatsapp) <= 30),
  current_status   text not null check (current_status in ('student', 'graduate', 'nysc', 'professional', 'other')),
  excel_level      text not null check (excel_level in ('none', 'beginner', 'intermediate', 'advanced')),
  powerbi_level    text not null check (powerbi_level in ('none', 'beginner', 'intermediate', 'advanced')),
  sql_level        text not null check (sql_level in ('none', 'beginner', 'intermediate', 'advanced')),
  has_laptop       boolean not null,
  goal             text not null check (length(goal) <= 1000),
  heard_from       text check (length(heard_from) <= 120),
  -- Fixed when they register: the early-bird price if it was running, else the regular price.
  amount_due       numeric(12, 2) not null default 0,
  currency         text not null default 'NGN',
  status           text not null default 'pending_payment' check (status in ('pending_payment', 'payment_submitted', 'payment_verified', 'confirmed', 'cancelled')),
  payer_reference  text check (length(payer_reference) <= 120),
  payer_note       text check (length(payer_note) <= 500),
  submitted_at     timestamptz,
  amount_paid      numeric(12, 2) check (amount_paid is null or amount_paid >= 0),
  verified_at      timestamptz,
  verified_by      uuid references auth.users (id) on delete set null,
  admin_note       text check (length(admin_note) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index campaign_registrations_one_per_email on public.campaign_registrations (campaign_id, lower(email));
create index campaign_registrations_campaign_idx on public.campaign_registrations (campaign_id, created_at desc);
create index campaign_registrations_user_idx on public.campaign_registrations (user_id);
create trigger campaign_registrations_touch before update on public.campaign_registrations for each row execute function public.touch_updated_at();

create table public.campaign_daily_stats (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  day         date not null default current_date,
  views       int not null default 0,
  impressions int not null default 0,
  clicks      int not null default 0,
  submissions int not null default 0,
  primary key (campaign_id, day)
);

alter table public.campaigns enable row level security;
alter table public.campaign_registrations enable row level security;
alter table public.campaign_daily_stats enable row level security;
revoke all on public.campaigns, public.campaign_registrations, public.campaign_daily_stats from anon;
create policy "admins manage campaigns" on public.campaigns for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage campaign registrations" on public.campaign_registrations for all using (public.is_admin()) with check (public.is_admin());
create policy "learners read own campaign registrations" on public.campaign_registrations for select using (user_id = auth.uid());
create policy "admins read campaign stats" on public.campaign_daily_stats for select using (public.is_admin());

/* ============================================================ helpers */

create or replace function public.new_campaign_reference()
returns text language plpgsql as $$
declare
  v text;
begin
  loop
    v := 'CH-' || to_char(now(), 'YYMM') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
    exit when not exists (select 1 from public.campaign_registrations where reference = v);
  end loop;
  return v;
end;
$$;

-- Places that are taken: paid and verified, or confirmed.
create or replace function public.campaign_seats_taken(p_campaign uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.campaign_registrations where campaign_id = p_campaign and status in ('payment_verified', 'confirmed');
$$;
revoke execute on function public.campaign_seats_taken(uuid) from public, anon, authenticated;

-- The price someone registering right now pays.
create or replace function public.campaign_current_price(c public.campaigns)
returns numeric language sql stable as $$
  select case when c.early_price is not null and (c.early_deadline is null or c.early_deadline >= now()) then c.early_price
              else coalesce(c.price, 0) end;
$$;

-- not_open, open, closed or full.
create or replace function public.campaign_registration_state(c public.campaigns)
returns text language sql stable security definer set search_path = public as $$
  select case
    when c.status <> 'published' then 'closed'
    when c.registration_opens is not null and c.registration_opens > now() then 'not_open'
    when c.registration_closes is not null and c.registration_closes < now() then 'closed'
    when c.ends_on is not null and c.ends_on < (now() at time zone 'Africa/Lagos')::date then 'closed'
    when c.capacity is not null and public.campaign_seats_taken(c.id) >= c.capacity then 'full'
    else 'open' end;
$$;

-- What the public sees of a campaign: everything but who made it, plus the live numbers.
create or replace function public.campaign_public_json(c public.campaigns)
returns jsonb language sql stable security definer set search_path = public as $$
  select (to_jsonb(c) - 'created_by') || jsonb_build_object(
    'seats_taken', public.campaign_seats_taken(c.id),
    'current_price', public.campaign_current_price(c),
    'registration_state', public.campaign_registration_state(c));
$$;
revoke execute on function public.campaign_public_json(public.campaigns) from public, anon, authenticated;

-- The active payment accounts, and the same as text for emails.
create or replace function public.campaign_payment_details(c public.campaigns, out accounts jsonb, out details text)
language plpgsql stable security definer set search_path = public as $$
begin
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'bankName', bank_name, 'accountName', account_name, 'accountNumber', account_number,
                                               'instructions', instructions, 'currency', currency) order by position), '[]'::jsonb)
    into accounts from public.payment_accounts where active and currency = c.currency;
  select string_agg(concat_ws(E'\n', a->>'label', nullif(concat_ws(' · ', a->>'bankName', a->>'accountName', a->>'accountNumber'), ''), a->>'instructions'), E'\n\n')
    into details from jsonb_array_elements(accounts) a;
  details := concat_ws(E'\n\n', nullif(details, ''), nullif(trim(coalesce(c.payment_instructions, '')), ''));
end;
$$;
revoke execute on function public.campaign_payment_details(public.campaigns) from public, anon, authenticated;

create or replace function public.campaign_money(p_amount numeric, p_currency text)
returns text language sql immutable as $$
  select p_currency || ' ' || to_char(p_amount, 'FM999,999,999,990.##');
$$;

create or replace function public.campaign_dates_text(c public.campaigns)
returns text language sql stable as $$
  select concat_ws(' · ',
    case when c.starts_on is not null and c.ends_on is not null then to_char(c.starts_on, 'FMDD Mon YYYY') || ' to ' || to_char(c.ends_on, 'FMDD Mon YYYY')
         when c.starts_on is not null then 'Starts ' || to_char(c.starts_on, 'FMDD Mon YYYY') end,
    nullif(trim(coalesce(c.session_time, '')), ''));
$$;

/* ============================================================ public reads */

-- Published campaigns that haven't ended, newest start first. "students" campaigns only for signed-in visitors.
create or replace function public.list_public_campaigns()
returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.campaign_public_json(c)
  from public.campaigns c
  where c.status = 'published'
    and (c.visibility = 'public' or auth.uid() is not null)
  order by c.is_featured desc, c.starts_on nulls last, c.created_at desc;
$$;
grant execute on function public.list_public_campaigns() to anon, authenticated;

-- One campaign by its address. Admins also get drafts, unpublished and archived ones (for the preview).
create or replace function public.get_campaign(p_slug text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select public.campaign_public_json(c)
  from public.campaigns c
  where c.slug = lower(trim(p_slug))
    and (public.is_admin() or (c.status = 'published' and (c.visibility = 'public' or auth.uid() is not null)));
$$;
grant execute on function public.get_campaign(text) to anon, authenticated;

-- Anonymous counts: view (landing page), impression (promo card shown), click (promo card clicked).
create or replace function public.track_campaign(p_campaign uuid, p_kind text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Africa/Lagos')::date;
begin
  if p_kind not in ('view', 'impression', 'click') then return; end if;
  if not exists (select 1 from public.campaigns where id = p_campaign and status = 'published') then return; end if;
  insert into public.campaign_daily_stats (campaign_id, day, views, impressions, clicks)
  values (p_campaign, v_day, (p_kind = 'view')::int, (p_kind = 'impression')::int, (p_kind = 'click')::int)
  on conflict (campaign_id, day) do update set
    views = campaign_daily_stats.views + excluded.views,
    impressions = campaign_daily_stats.impressions + excluded.impressions,
    clicks = campaign_daily_stats.clicks + excluded.clicks;
end;
$$;
grant execute on function public.track_campaign(uuid, text) to anon, authenticated;

/* ============================================================ registration */

create or replace function public.register_for_campaign(
  p_slug text, p_full_name text, p_email text, p_whatsapp text, p_current_status text,
  p_excel text, p_powerbi text, p_sql text, p_has_laptop boolean, p_goal text, p_heard_from text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c       public.campaigns;
  r       public.campaign_registrations;
  v_name  text := regexp_replace(trim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := trim(coalesce(p_whatsapp, ''));
  v_goal  text := trim(coalesce(p_goal, ''));
  v_state text;
  v_due   numeric;
  v_pay   record;
  v_day   date := (now() at time zone 'Africa/Lagos')::date;
begin
  select * into c from public.campaigns where slug = lower(trim(coalesce(p_slug, ''))) and status = 'published'
     and (visibility = 'public' or auth.uid() is not null);
  if not found then raise exception 'This challenge isn''t available.'; end if;
  v_state := public.campaign_registration_state(c);
  if v_state = 'not_open' then raise exception 'Registration hasn''t opened yet.'; end if;
  if v_state = 'closed' then raise exception 'Registration for this challenge has closed.'; end if;
  if v_state = 'full' then raise exception 'This challenge is full.'; end if;

  if length(v_name) < 3 or length(v_name) > 120 then raise exception 'Enter your full name.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 200 then raise exception 'Enter a valid email address.'; end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 7 and 15 or length(v_phone) > 30 then
    raise exception 'Enter your WhatsApp number, with the country code if you are outside Nigeria.';
  end if;
  if p_current_status not in ('student', 'graduate', 'nysc', 'professional', 'other') then raise exception 'Tell us what you do now.'; end if;
  if p_excel not in ('none', 'beginner', 'intermediate', 'advanced') or p_powerbi not in ('none', 'beginner', 'intermediate', 'advanced')
     or p_sql not in ('none', 'beginner', 'intermediate', 'advanced') then
    raise exception 'Choose your experience level for Excel, Power BI and SQL.';
  end if;
  if p_has_laptop is null then raise exception 'Tell us whether you have a laptop.'; end if;
  if length(v_goal) < 3 then raise exception 'Tell us what you hope to achieve.'; end if;
  -- A light brake on abuse.
  if (select count(*) from public.campaign_registrations where lower(email) = v_email and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many registrations from this email today. Message us on WhatsApp instead.';
  end if;

  v_due := public.campaign_current_price(c);
  select * into r from public.campaign_registrations where campaign_id = c.id and lower(email) = v_email for update;
  if found and r.status <> 'cancelled' then
    raise exception 'This email is already registered for this challenge. Your reference is in the confirmation email we sent, or message us on WhatsApp.';
  end if;

  if found then
    -- A cancelled registration comes back to life with the new answers.
    update public.campaign_registrations set
      full_name = v_name, whatsapp = v_phone, current_status = p_current_status, excel_level = p_excel, powerbi_level = p_powerbi,
      sql_level = p_sql, has_laptop = p_has_laptop, goal = left(v_goal, 1000), heard_from = nullif(left(trim(coalesce(p_heard_from, '')), 120), ''),
      amount_due = v_due, currency = c.currency, status = case when v_due > 0 then 'pending_payment' else 'confirmed' end,
      payer_reference = null, payer_note = null, submitted_at = null, amount_paid = null, verified_at = null, verified_by = null,
      user_id = coalesce(auth.uid(), r.user_id), created_at = now()
     where id = r.id returning * into r;
  else
    insert into public.campaign_registrations (reference, campaign_id, user_id, full_name, email, whatsapp, current_status, excel_level, powerbi_level,
                                               sql_level, has_laptop, goal, heard_from, amount_due, currency, status)
    values (public.new_campaign_reference(), c.id, coalesce(auth.uid(), (select id from public.profiles where lower(email) = v_email limit 1)),
            v_name, v_email, v_phone, p_current_status, p_excel, p_powerbi, p_sql, p_has_laptop, left(v_goal, 1000),
            nullif(left(trim(coalesce(p_heard_from, '')), 120), ''), v_due, c.currency, case when v_due > 0 then 'pending_payment' else 'confirmed' end)
    returning * into r;
  end if;

  insert into public.campaign_daily_stats (campaign_id, day, submissions) values (c.id, v_day, 1)
  on conflict (campaign_id, day) do update set submissions = campaign_daily_stats.submissions + 1;

  select * into v_pay from public.campaign_payment_details(c);
  perform public.queue_email_to(r.email, r.full_name, case when v_due > 0 then 'campaign_registered' else 'campaign_confirmed' end, jsonb_build_object(
    'reference', r.reference, 'challenge', c.title, 'dates', coalesce(nullif(public.campaign_dates_text(c), ''), 'Dates to be announced'),
    'fee', public.campaign_money(v_due, c.currency),
    'payment_details', coalesce(nullif(v_pay.details, ''), 'We will send the account details on WhatsApp.'),
    'status_link', 'https://academy.cloudtechanalytics.com/challenges/' || c.slug || '/status?ref=' || r.reference,
    'link', 'https://academy.cloudtechanalytics.com/challenges/' || c.slug,
    'whatsapp', coalesce(c.whatsapp_url, 'https://wa.me/2349115591877')));

  -- A notice to the Academy, when a reply-to address is set.
  begin
    insert into public.email_outbox (to_email, to_name, template, subject, body)
    select s.reply_to, 'CloudTech Academy', 'campaign_notice', 'New registration: ' || c.title || ' · ' || r.full_name,
           concat_ws(E'\n', 'Reference: ' || r.reference, 'Name: ' || r.full_name, 'Email: ' || r.email, 'WhatsApp: ' || r.whatsapp,
                     'Amount due: ' || public.campaign_money(v_due, c.currency), '',
                     'Open the registrations: https://academy.cloudtechanalytics.com/admin/challenges/' || c.id || '/registrations')
      from public.email_settings s where s.id = 1 and s.enabled and coalesce(trim(s.reply_to), '') <> '';
    if found then perform public.kick_email_worker(); end if;
  exception when others then null;
  end;

  return public.campaign_registration_json(r, c, v_pay.accounts);
end;
$$;

-- What a registrant sees of their own registration. Never the admin's note.
create or replace function public.campaign_registration_json(r public.campaign_registrations, c public.campaigns, p_accounts jsonb)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'reference', r.reference, 'status', r.status, 'fullName', r.full_name, 'email', r.email,
    'amountDue', r.amount_due, 'currency', r.currency, 'amountPaid', r.amount_paid,
    'payerReference', r.payer_reference, 'submittedAt', r.submitted_at, 'verifiedAt', r.verified_at, 'createdAt', r.created_at,
    'campaign', jsonb_build_object('id', c.id, 'slug', c.slug, 'title', c.title, 'startsOn', c.starts_on, 'endsOn', c.ends_on,
                                   'sessionTime', c.session_time, 'whatsappUrl', c.whatsapp_url, 'paymentInstructions', c.payment_instructions,
                                   'coverImage', c.cover_image),
    'accounts', coalesce(p_accounts, '[]'::jsonb));
$$;
revoke execute on function public.campaign_registration_json(public.campaign_registrations, public.campaigns, jsonb) from public, anon, authenticated;
grant execute on function public.register_for_campaign(text, text, text, text, text, text, text, text, boolean, text, text) to anon, authenticated;

-- A registration, found by its reference and the email it was made with.
create or replace function public.lookup_campaign_registration(p_reference text, p_email text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r public.campaign_registrations;
  c public.campaigns;
  v_pay record;
begin
  select * into r from public.campaign_registrations
   where reference = upper(trim(coalesce(p_reference, ''))) and lower(email) = lower(trim(coalesce(p_email, '')));
  if not found then return null; end if;
  select * into c from public.campaigns where id = r.campaign_id;
  select * into v_pay from public.campaign_payment_details(c);
  return public.campaign_registration_json(r, c, v_pay.accounts);
end;
$$;
grant execute on function public.lookup_campaign_registration(text, text) to anon, authenticated;

-- The registrant says they've paid. An admin still has to verify it.
create or replace function public.submit_campaign_payment(p_reference text, p_email text, p_payer_reference text, p_note text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.campaign_registrations;
  c public.campaigns;
  v_pay record;
begin
  select * into r from public.campaign_registrations
   where reference = upper(trim(coalesce(p_reference, ''))) and lower(email) = lower(trim(coalesce(p_email, ''))) for update;
  if not found then raise exception 'We couldn''t find that registration. Check the reference and email.'; end if;
  if r.status not in ('pending_payment', 'payment_submitted') then raise exception 'This registration doesn''t need a payment now.'; end if;
  if length(trim(coalesce(p_payer_reference, ''))) < 2 then raise exception 'Enter the name or reference on your transfer, so we can find it.'; end if;
  update public.campaign_registrations set status = 'payment_submitted', payer_reference = left(trim(p_payer_reference), 120),
         payer_note = nullif(left(trim(coalesce(p_note, '')), 500), ''), submitted_at = now()
   where id = r.id returning * into r;
  select * into c from public.campaigns where id = r.campaign_id;

  begin
    insert into public.email_outbox (to_email, to_name, template, subject, body)
    select s.reply_to, 'CloudTech Academy', 'campaign_notice', 'Payment to verify: ' || c.title || ' · ' || r.full_name,
           concat_ws(E'\n', 'Reference: ' || r.reference, 'Name: ' || r.full_name, 'Amount due: ' || public.campaign_money(r.amount_due, r.currency),
                     'Transfer name or reference: ' || r.payer_reference, nullif('Note: ' || coalesce(r.payer_note, ''), 'Note: '), '',
                     'Verify it: https://academy.cloudtechanalytics.com/admin/challenges/' || c.id || '/registrations')
      from public.email_settings s where s.id = 1 and s.enabled and coalesce(trim(s.reply_to), '') <> '';
    if found then perform public.kick_email_worker(); end if;
  exception when others then null;
  end;

  select * into v_pay from public.campaign_payment_details(c);
  return public.campaign_registration_json(r, c, v_pay.accounts);
end;
$$;
grant execute on function public.submit_campaign_payment(text, text, text, text) to anon, authenticated;

-- A signed-in learner's registrations (by account, or by their email).
create or replace function public.my_campaign_registrations()
returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.campaign_registration_json(r, c, '[]'::jsonb)
  from public.campaign_registrations r join public.campaigns c on c.id = r.campaign_id
  where auth.uid() is not null
    and (r.user_id = auth.uid() or lower(r.email) = (select lower(email) from public.profiles where id = auth.uid()))
  order by r.created_at desc;
$$;
grant execute on function public.my_campaign_registrations() to authenticated;

/* ============================================================ admin */

-- Move a registration along. Verifying or confirming records who and when; confirming emails the registrant.
create or replace function public.admin_update_campaign_registration(p_id uuid, p_status text, p_amount_paid numeric, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.campaign_registrations;
  c public.campaigns;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status not in ('pending_payment', 'payment_submitted', 'payment_verified', 'confirmed', 'cancelled') then raise exception 'Unknown status.'; end if;
  if p_amount_paid is not null and p_amount_paid < 0 then raise exception 'The amount paid can''t be negative.'; end if;
  select * into r from public.campaign_registrations where id = p_id for update;
  if not found then raise exception 'Registration not found.'; end if;
  select * into c from public.campaigns where id = r.campaign_id;
  update public.campaign_registrations set
    status = p_status,
    amount_paid = case when p_status in ('payment_verified', 'confirmed') then coalesce(p_amount_paid, r.amount_paid, r.amount_due) else p_amount_paid end,
    verified_at = case when p_status in ('payment_verified', 'confirmed') then coalesce(r.verified_at, now()) else null end,
    verified_by = case when p_status in ('payment_verified', 'confirmed') then coalesce(r.verified_by, auth.uid()) else null end,
    admin_note = nullif(left(trim(coalesce(p_note, '')), 1000), '')
   where id = p_id;
  if p_status = 'confirmed' and r.status <> 'confirmed' then
    perform public.queue_email_to(r.email, r.full_name, 'campaign_confirmed', jsonb_build_object(
      'reference', r.reference, 'challenge', c.title, 'dates', coalesce(nullif(public.campaign_dates_text(c), ''), 'Dates to be announced'),
      'link', 'https://academy.cloudtechanalytics.com/challenges/' || c.slug,
      'whatsapp', coalesce(c.whatsapp_url, 'https://wa.me/2349115591877')));
  end if;
end;
$$;
revoke execute on function public.admin_update_campaign_registration(uuid, text, numeric, text) from public, anon;
grant execute on function public.admin_update_campaign_registration(uuid, text, numeric, text) to authenticated;

-- Totals for every campaign: registrations by status, money verified, and the anonymous counts.
create or replace function public.admin_campaign_stats()
returns table (campaign_id uuid, registrations int, pending int, submitted int, verified int, cancelled int, revenue numeric,
               views int, impressions int, clicks int, submissions int, seats_taken int)
language sql stable security definer set search_path = public as $$
  select c.id,
         (select count(*)::int from public.campaign_registrations r where r.campaign_id = c.id and r.status <> 'cancelled'),
         (select count(*)::int from public.campaign_registrations r where r.campaign_id = c.id and r.status = 'pending_payment'),
         (select count(*)::int from public.campaign_registrations r where r.campaign_id = c.id and r.status = 'payment_submitted'),
         (select count(*)::int from public.campaign_registrations r where r.campaign_id = c.id and r.status in ('payment_verified', 'confirmed')),
         (select count(*)::int from public.campaign_registrations r where r.campaign_id = c.id and r.status = 'cancelled'),
         (select coalesce(sum(coalesce(r.amount_paid, r.amount_due)), 0) from public.campaign_registrations r where r.campaign_id = c.id and r.status in ('payment_verified', 'confirmed')),
         coalesce((select sum(s.views)::int from public.campaign_daily_stats s where s.campaign_id = c.id), 0),
         coalesce((select sum(s.impressions)::int from public.campaign_daily_stats s where s.campaign_id = c.id), 0),
         coalesce((select sum(s.clicks)::int from public.campaign_daily_stats s where s.campaign_id = c.id), 0),
         coalesce((select sum(s.submissions)::int from public.campaign_daily_stats s where s.campaign_id = c.id), 0),
         public.campaign_seats_taken(c.id)
  from public.campaigns c
  where public.is_admin();
$$;
revoke execute on function public.admin_campaign_stats() from public, anon;
grant execute on function public.admin_campaign_stats() to authenticated;

/* ============================================================ emails */

alter table public.email_templates drop constraint if exists email_templates_key_check;
alter table public.email_templates add constraint email_templates_key_check check (key in (
  'welcome', 'enrolment', 'application', 'application_paid', 'forum_reply', 'campaign_registered', 'campaign_confirmed'));

insert into public.email_templates (key, label, subject, body) values
('campaign_registered', 'Challenge registration received (with payment details)', 'You''re registered: {{challenge}} ({{reference}})',
 E'Hi {{name}},\n\nThank you for registering for {{challenge}}. Your reference is {{reference}}.\n\nDates: {{dates}}\nFee: {{fee}}\n\nHow to pay\n{{payment_details}}\n\nUse {{reference}} as your transfer reference. When you have paid, tell us here so we can verify it:\n{{status_link}}\n\nOr send your receipt to us on WhatsApp:\n{{whatsapp}}\n\nYour place is confirmed once we verify your payment.\n\nCloudTech Academy'),
('campaign_confirmed', 'Challenge place confirmed', 'Your place in {{challenge}} is confirmed',
 E'Hi {{name}},\n\nYour place in {{challenge}} is confirmed. Your reference is {{reference}}.\n\nDates: {{dates}}\n\nJoin the participants'' WhatsApp group for updates and the class links:\n{{whatsapp}}\n\nAll the details are here:\n{{link}}\n\nSee you there,\nCloudTech Academy')
on conflict (key) do nothing;
