-- The challenge outline and the participants' room.
--
-- * campaign_days is a campaign's day-by-day outline: title, summary, tasks, the live class link, the recording and
--   resources. Admins write it and unlock each day when they want participants to see its content.
-- * Anyone can read a published campaign's outline titles and summaries (campaign_outline), for the landing page.
-- * campaign_room() is the participants' room: only a signed-in learner whose registration for the campaign (by
--   account, or by the same email) is verified or confirmed gets the days' content. Locked days show only their title.
-- * Participants tick days off (campaign_day_progress); admins see everyone's progress.

create table public.campaign_days (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.campaigns (id) on delete cascade,
  day_number    int not null check (day_number between 1 and 366),
  day_date      date,
  title         text not null check (length(trim(title)) between 2 and 150),
  summary       text check (length(summary) <= 1000),
  tasks         text check (length(tasks) <= 6000),
  session_url   text check (session_url is null or session_url ~* '^https?://\S+$'),
  recording_url text check (recording_url is null or recording_url ~* '^https?://\S+$'),
  resources     jsonb not null default '[]'::jsonb check (jsonb_typeof(resources) = 'array'),
  unlocked      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (campaign_id, day_number)
);
create trigger campaign_days_touch before update on public.campaign_days for each row execute function public.touch_updated_at();

create table public.campaign_day_progress (
  registration_id uuid not null references public.campaign_registrations (id) on delete cascade,
  day_id          uuid not null references public.campaign_days (id) on delete cascade,
  completed_at    timestamptz not null default now(),
  primary key (registration_id, day_id)
);
create index campaign_day_progress_day_idx on public.campaign_day_progress (day_id);

alter table public.campaign_days enable row level security;
alter table public.campaign_day_progress enable row level security;
revoke all on public.campaign_days, public.campaign_day_progress from anon;
create policy "admins manage campaign days" on public.campaign_days for all using (public.is_admin()) with check (public.is_admin());
create policy "admins read campaign progress" on public.campaign_day_progress for select using (public.is_admin());

-- The public day-by-day plan: titles and summaries only.
create or replace function public.campaign_outline(p_slug text)
returns table (day_number int, day_date date, title text, summary text)
language sql stable security definer set search_path = public as $$
  select d.day_number, d.day_date, d.title, d.summary
  from public.campaign_days d join public.campaigns c on c.id = d.campaign_id
  where c.slug = lower(trim(p_slug))
    and (public.is_admin() or (c.status = 'published' and (c.visibility = 'public' or auth.uid() is not null)))
  order by d.day_number;
$$;
grant execute on function public.campaign_outline(text) to anon, authenticated;

-- The signed-in learner's registration for a campaign, by account or by their email.
create or replace function public.my_campaign_registration(p_campaign uuid)
returns public.campaign_registrations
language sql stable security definer set search_path = public as $$
  select r.* from public.campaign_registrations r
  where r.campaign_id = p_campaign and auth.uid() is not null
    and (r.user_id = auth.uid() or lower(r.email) = (select lower(email) from public.profiles where id = auth.uid()))
  order by (r.status in ('payment_verified', 'confirmed')) desc, r.created_at desc
  limit 1;
$$;
revoke execute on function public.my_campaign_registration(uuid) from public, anon, authenticated;

-- The participants' room. access: none (not registered), pending (registered, not yet verified) or open.
create or replace function public.campaign_room(p_slug text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  c public.campaigns;
  r public.campaign_registrations;
  v_open boolean;
  v_admin boolean := public.is_admin();
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into c from public.campaigns where slug = lower(trim(coalesce(p_slug, '')));
  if not found or (c.status <> 'published' and not v_admin) then raise exception 'This challenge isn''t available.'; end if;
  r := public.my_campaign_registration(c.id);
  v_open := v_admin or (r.id is not null and r.status in ('payment_verified', 'confirmed'));
  return jsonb_build_object(
    'access', case when v_open then 'open' when r.id is not null and r.status <> 'cancelled' then 'pending' else 'none' end,
    'reference', r.reference,
    'status', r.status,
    'campaign', jsonb_build_object('id', c.id, 'slug', c.slug, 'title', c.title, 'headline', c.headline, 'startsOn', c.starts_on, 'endsOn', c.ends_on,
                                   'sessionTime', c.session_time, 'whatsappUrl', c.whatsapp_url, 'coverImage', c.cover_image),
    'days', case when not v_open then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'dayNumber', d.day_number, 'date', d.day_date, 'title', d.title, 'summary', d.summary, 'unlocked', d.unlocked,
        'tasks', case when d.unlocked then d.tasks end,
        'sessionUrl', case when d.unlocked then d.session_url end,
        'recordingUrl', case when d.unlocked then d.recording_url end,
        'resources', case when d.unlocked then d.resources else '[]'::jsonb end,
        'done', exists (select 1 from public.campaign_day_progress p where p.day_id = d.id and p.registration_id = r.id))
        order by d.day_number)
      from public.campaign_days d where d.campaign_id = c.id), '[]'::jsonb) end);
end;
$$;
grant execute on function public.campaign_room(text) to authenticated;

-- A participant ticks a day off, or un-ticks it. Only unlocked days of a challenge they're confirmed on.
create or replace function public.set_campaign_day_done(p_day uuid, p_done boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  d public.campaign_days;
  r public.campaign_registrations;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into d from public.campaign_days where id = p_day;
  if not found or not d.unlocked then raise exception 'This day isn''t open yet.'; end if;
  r := public.my_campaign_registration(d.campaign_id);
  if r.id is null or r.status not in ('payment_verified', 'confirmed') then raise exception 'Only confirmed participants can track progress.'; end if;
  if p_done then
    insert into public.campaign_day_progress (registration_id, day_id) values (r.id, d.id) on conflict do nothing;
  else
    delete from public.campaign_day_progress where registration_id = r.id and day_id = d.id;
  end if;
end;
$$;
grant execute on function public.set_campaign_day_done(uuid, boolean) to authenticated;

-- Admin: days completed by each registration of a campaign.
create or replace function public.admin_campaign_progress(p_campaign uuid)
returns table (registration_id uuid, completed int)
language sql stable security definer set search_path = public as $$
  select p.registration_id, count(*)::int
  from public.campaign_day_progress p join public.campaign_days d on d.id = p.day_id
  where d.campaign_id = p_campaign and public.is_admin()
  group by p.registration_id;
$$;
revoke execute on function public.admin_campaign_progress(uuid) from public, anon;
grant execute on function public.admin_campaign_progress(uuid) to authenticated;

-- The confirmation email now points to the room (when the template still has its original wording).
update public.email_templates
   set body = E'Hi {{name}},\n\nYour place in {{challenge}} is confirmed. Your reference is {{reference}}.\n\nDates: {{dates}}\n\nYour challenge room has the day-by-day plan, the live class links, recordings and your progress. Sign in, or create your free CloudTech Academy account with this email address, to open it:\n{{link}}\n\nJoin the participants'' WhatsApp group for updates:\n{{whatsapp}}\n\nSee you there,\nCloudTech Academy'
 where key = 'campaign_confirmed' and body like '%All the details are here:%';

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
      'link', 'https://academy.cloudtechanalytics.com/challenges/' || c.slug || '/room',
      'whatsapp', coalesce(c.whatsapp_url, 'https://wa.me/2349115591877')));
  end if;
end;
$$;
revoke execute on function public.admin_update_campaign_registration(uuid, text, numeric, text) from public, anon;
grant execute on function public.admin_update_campaign_registration(uuid, text, numeric, text) to authenticated;
