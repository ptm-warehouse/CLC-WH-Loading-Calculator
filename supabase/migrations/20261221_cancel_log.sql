-- CLC Warehouse v3.76: Re-open keeps the history of the Cancel it undoes (payload.cancelLog = [ {cancel:{reason, at, fwd}, reopen:{reason, at}} ... ]).
-- A Logistics user (plans.slide, no plans.edit) writes a plan only through plan_delivery_update(), so its allowed key list gets 'cancelLog'
-- (nothing else changes: same checks, same security definer / search_path). Run AFTER 20261201_forwarder_booking.sql.
-- Rollback: 20261221_cancel_log_rollback.sql. The app can be deployed before or after this migration: it sends cancelLog only when a plan has one,
-- so until it is run only a Logistics user re-opening a cancelled plan gets an error (admins / plans.edit save the whole plan and are not affected).

create or replace function public.plan_delivery_update(p_plan_id text, p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
  allowed text[] := array['booking','slides','cancel','prep','photoReq','fwd','dimApproval','cancelLog'];
  cur jsonb;
begin
  if (select auth.uid()) is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if not ((select public.clc_can('plans.slide')) or (select public.clc_can('plans.edit'))) then
    raise exception 'สิทธิ์ของคุณไม่สามารถ Slide / Cancel ได้ (plans.slide)' using errcode = '42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'patch must be a JSON object' using errcode = '22023'; end if;
  select s.payload into cur from public.shipment_plans s
   where s.plan_id = p_plan_id
     and ((select public.clc_can('plans.view')) or ((select public.clc_can('plans.view_own')) and s.created_by = (select auth.uid())))
   for update;
  if not found then raise exception 'plan not found' using errcode = 'P0002'; end if;
  cur := coalesce(cur, '{}'::jsonb);
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (allowed)) then raise exception 'field % can not be changed with plans.slide', k using errcode = '42501'; end if;
    if jsonb_typeof(p_patch -> k) = 'null' then cur := cur - k; else cur := cur || jsonb_build_object(k, p_patch -> k); end if;
  end loop;
  update public.shipment_plans set payload = cur, updated_at = now(), updated_by = (select auth.uid()) where plan_id = p_plan_id;
end
$$;

revoke all on function public.plan_delivery_update(text, jsonb) from public, anon;
grant execute on function public.plan_delivery_update(text, jsonb) to authenticated;
