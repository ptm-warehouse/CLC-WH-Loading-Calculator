-- Rollback of 20261221_plan_trash.sql (v3.90). Run with the app back on v3.89.
-- First restore or purge every trashed plan (select plan_id from public.shipment_plans where deleted_at is not null):
-- after this file they would show again as normal plans.
drop function if exists public.plan_trash(text);
drop function if exists public.plan_restore(text);
drop function if exists public.plan_trash_list();

drop policy if exists "shipment_plans read" on public.shipment_plans;
create policy "shipment_plans read" on public.shipment_plans for select to authenticated
  using ((select public.clc_can('plans.view')) or ((select public.clc_can('plans.view_own')) and created_by = (select auth.uid())));

alter table public.shipment_plans drop column if exists deleted_by;
alter table public.shipment_plans drop column if exists deleted_at;

-- event trigger function as in 20261221_shipment_status.sql
create or replace function public.clc_plan_log_event()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare
  ns int; os int; ls jsonb; why text;
begin
  if tg_op = 'INSERT' then
    insert into public.shipment_events (plan_id, kind, to_status) values (new.plan_id, 'created', new.status);
    return null;
  elsif tg_op = 'DELETE' then
    insert into public.shipment_events (plan_id, kind, from_status) values (old.plan_id, 'deleted', old.status);
    return null;
  end if;
  if old.status is distinct from new.status then
    why := case
      when new.status = 'cancelled' then new.payload -> 'cancel' ->> 'reason'
      when old.status = 'cancelled' then new.payload -> 'cancelLog' -> -1 -> 'reopen' ->> 'reason'
    end;
    insert into public.shipment_events (plan_id, kind, from_status, to_status, reason)
      values (new.plan_id, case when old.status = 'cancelled' then 'reopen' when new.status = 'cancelled' then 'cancel' else 'status' end, old.status, new.status, why);
  end if;
  ns := case when jsonb_typeof(new.payload -> 'slides') = 'array' then jsonb_array_length(new.payload -> 'slides') else 0 end;
  os := case when jsonb_typeof(old.payload -> 'slides') = 'array' then jsonb_array_length(old.payload -> 'slides') else 0 end;
  if ns > os then
    ls := new.payload -> 'slides' -> -1;
    insert into public.shipment_events (plan_id, kind, from_status, to_status, reason, detail)
      values (new.plan_id, 'slide', new.status, new.status, ls ->> 'reason', jsonb_build_object('fromDate', ls ->> 'fromDate', 'toDate', ls ->> 'toDate'));
  end if;
  if (new.payload -> 'dimApproval' ->> 'result') = 'ng' and (old.payload -> 'dimApproval' ->> 'result') is distinct from 'ng' then
    insert into public.shipment_events (plan_id, kind, from_status, to_status, reason)
      values (new.plan_id, 'dim_ng', new.status, new.status, new.payload -> 'dimApproval' ->> 'reason');
  end if;
  if (new.models is distinct from old.models or new.allocations is distinct from old.allocations) then
    insert into public.shipment_events (plan_id, kind, from_status, to_status, detail)
      values (new.plan_id, 'plan_edit', new.status, new.status, jsonb_build_object('calcVersion', new.payload ->> 'calcVersion'));
  end if;
  return null;
end
$function$;
