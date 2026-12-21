-- v3.90 · Roadmap 2.8 Soft delete + trash (DS-09). User allowed the schema change on 21/12/2026 ("แก้ schema ได้" / "แก้ได้").
-- Deleting a plan in the app now moves it to the trash (deleted_at) instead of removing the row; it can be restored.
-- Permanent delete stays the old path (photos purged in R2, then DELETE) after a restore, for plans.delete only.
-- Rollback: 20261221_plan_trash_rollback.sql (puts the read policy and the event trigger back, drops the columns; run it only after
-- every trashed plan has been restored or purged, because the rollback makes trashed rows visible again).

alter table public.shipment_plans add column if not exists deleted_at timestamptz;
alter table public.shipment_plans add column if not exists deleted_by uuid references auth.users(id) on delete set null;
comment on column public.shipment_plans.deleted_at is 'v3.90 trash: set by plan_trash(), cleared by plan_restore(); rows with a value are hidden by RLS';

-- trashed rows are hidden from the app (read policy); the trash list and restore go through the functions below
drop policy if exists "shipment_plans read" on public.shipment_plans;
create policy "shipment_plans read" on public.shipment_plans for select to authenticated
  using (deleted_at is null and (
    (select public.clc_can('plans.view')) or ((select public.clc_can('plans.view_own')) and created_by = (select auth.uid()))));

create or replace function public.plan_trash(p_plan_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.shipment_plans;
begin
  select * into r from public.shipment_plans where plan_id = p_plan_id and deleted_at is null;
  if not found then raise exception 'ไม่พบแผน %', p_plan_id using errcode = 'P0002'; end if;
  if not (public.clc_can('plans.delete') or (public.clc_can('plans.delete_own') and r.created_by = (select auth.uid()))) then
    raise exception 'สิทธิ์ของคุณลบแผนนี้ไม่ได้' using errcode = '42501';
  end if;
  update public.shipment_plans set deleted_at = now(), deleted_by = (select auth.uid()) where plan_id = p_plan_id;
end $$;

create or replace function public.plan_restore(p_plan_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.shipment_plans;
begin
  select * into r from public.shipment_plans where plan_id = p_plan_id and deleted_at is not null;
  if not found then raise exception 'ไม่พบแผน % ในถังขยะ', p_plan_id using errcode = 'P0002'; end if;
  if not (public.clc_can('plans.delete') or (public.clc_can('plans.delete_own') and r.created_by = (select auth.uid()))) then
    raise exception 'สิทธิ์ของคุณกู้คืนแผนนี้ไม่ได้' using errcode = '42501';
  end if;
  update public.shipment_plans set deleted_at = null, deleted_by = null where plan_id = p_plan_id;
end $$;

create or replace function public.plan_trash_list()
returns table(plan_id text, deleted_at timestamptz, deleted_by_email text, request_date text, destination text, shipment_type text, status text, models int, photos int)
language sql stable security definer set search_path = '' as $$
  select p.plan_id, p.deleted_at, u.email::text, p.request_date::text, p.destination, p.shipment_type, p.status,
         case when jsonb_typeof(p.models) = 'array' then jsonb_array_length(p.models) else 0 end,
         (select count(*)::int from public.delivery_photos d where d.plan_id = p.plan_id)
    from public.shipment_plans p left join auth.users u on u.id = p.deleted_by
   where p.deleted_at is not null
     and (public.clc_can('plans.delete') or (public.clc_can('plans.delete_own') and p.created_by = (select auth.uid())))
   order by p.deleted_at desc
$$;

revoke all on function public.plan_trash(text), public.plan_restore(text), public.plan_trash_list() from public, anon;
grant execute on function public.plan_trash(text), public.plan_restore(text), public.plan_trash_list() to authenticated;

-- history: trash / restore are written to shipment_events like the other changes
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
  if old.deleted_at is distinct from new.deleted_at then
    insert into public.shipment_events (plan_id, kind, from_status, to_status)
      values (new.plan_id, case when new.deleted_at is null then 'restore' else 'trash' end, new.status, new.status);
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
