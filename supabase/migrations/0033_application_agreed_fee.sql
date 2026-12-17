-- An agreed fee on a programme application, for a price settled with one applicant (a special enrolment offer).
--
-- * agreed_amount is null for the programme's normal price. When set, it is what the applicant owes: the programme
--   order made from the application charges it, so paying it in full marks the order paid rather than partial.
-- * admin_set_application_fee() sets or clears it. If the applicant already has an open (pending or partial) order for
--   the programme, that order is re-priced and recomputed straight away.

alter table public.programme_applications
  add column if not exists agreed_amount numeric(12, 2) check (agreed_amount is null or agreed_amount > 0);

-- As in 0025, but a new order charges the application's agreed fee when there is one.
create or replace function public.sync_application(p_app uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  a       public.programme_applications;
  t       public.tracks;
  o       public.course_orders;
  p       public.application_payments;
  v_n     int;
  v_id    uuid;
begin
  select * into a from public.programme_applications where id = p_app;
  if not found then return; end if;
  if a.user_id is null then
    update public.programme_applications set user_id = (select id from public.profiles where lower(email) = lower(a.email) limit 1)
     where id = p_app returning * into a;
  end if;
  if a.user_id is null or not exists (select 1 from public.application_payments where application_id = p_app and order_payment_id is null) then
    if a.user_id is not null and a.status = 'paid'
       and exists (select 1 from public.programme_enrollments where user_id = a.user_id and track_id = a.track_id) then
      update public.programme_applications set status = 'enrolled', updated_at = now() where id = p_app;
    end if;
    return;
  end if;

  select * into t from public.tracks where id = a.track_id;
  select * into o from public.course_orders where user_id = a.user_id and track_id = a.track_id and status in ('pending', 'partial') order by created_at desc limit 1;
  if not found then
    insert into public.course_orders (user_id, track_id, currency, list_amount, amount, provider)
    values (a.user_id, a.track_id, t.currency, coalesce(t.price, 0), coalesce(a.agreed_amount, public.programme_charge(t), 0), 'manual')
    returning * into o;
  elsif a.agreed_amount is not null and o.amount <> a.agreed_amount then
    update public.course_orders set amount = a.agreed_amount where id = o.id returning * into o;
  end if;
  for p in select * from public.application_payments where application_id = p_app and order_payment_id is null order by created_at loop
    select count(*) into v_n from public.order_payments where order_id = o.id;
    insert into public.order_payments (order_id, user_id, part, amount, currency, status, account_label, reference, paid_on, note, source, confirmed_at, confirmed_by)
    values (o.id, a.user_id, least(v_n + 1, 2), p.amount, o.currency, 'confirmed', p.method,
            case when p.reference is not null and not exists (select 1 from public.order_payments where reference = p.reference) then p.reference else public.new_payment_reference() end,
            p.paid_on, concat_ws(' · ', 'Application ' || a.reference, p.note), 'admin', now(), p.created_by)
    returning id into v_id;
    update public.application_payments set order_payment_id = v_id where id = p.id;
  end loop;
  perform public.recompute_order(o.id);
  if exists (select 1 from public.programme_enrollments where user_id = a.user_id and track_id = a.track_id) then
    update public.programme_applications set status = 'enrolled', updated_at = now() where id = p_app;
  end if;
end;
$$;
revoke execute on function public.sync_application(uuid) from public, anon, authenticated;

-- Admin: set the fee agreed with this applicant, or null for the programme's normal price.
create or replace function public.admin_set_application_fee(p_app uuid, p_amount numeric)
returns void
language plpgsql security definer set search_path = public as $$
declare
  a public.programme_applications;
  t public.tracks;
  o public.course_orders;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_amount is not null and p_amount <= 0 then raise exception 'The agreed fee must be above zero.'; end if;
  select * into a from public.programme_applications where id = p_app;
  if not found then raise exception 'Application not found.'; end if;
  update public.programme_applications set agreed_amount = p_amount, updated_at = now() where id = p_app returning * into a;
  if a.user_id is null then return; end if;
  -- Re-price the open order the application's payments go to, if there is one.
  select * into o from public.course_orders where user_id = a.user_id and track_id = a.track_id and status in ('pending', 'partial') order by created_at desc limit 1;
  if not found then return; end if;
  select * into t from public.tracks where id = a.track_id;
  update public.course_orders set amount = coalesce(p_amount, public.programme_charge(t), amount) where id = o.id;
  perform public.recompute_order(o.id);
  if exists (select 1 from public.programme_enrollments where user_id = a.user_id and track_id = a.track_id) and a.status = 'paid' then
    update public.programme_applications set status = 'enrolled', updated_at = now() where id = p_app;
  end if;
end;
$$;
revoke execute on function public.admin_set_application_fee(uuid, numeric) from public, anon;
grant execute on function public.admin_set_application_fee(uuid, numeric) to authenticated;
