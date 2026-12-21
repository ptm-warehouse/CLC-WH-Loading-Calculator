-- CLC Warehouse v3.83 (audit roadmap 2.11 + 2.1 / WF-15, DS-01, WF-13): ONE Shipment status per plan + an append-only history.
-- Status (5 steps + Cancel, confirmed by the user 21/12/2026; docs/audit/04_system_flows.md section 5):
--   saved (1 บันทึกแผนแล้ว) -> dim_ok (2 Dimension อนุมัติ) -> firm (3 Schedule ยืนยัน) -> ready (4 เตรียมของครบ) -> delivered (5 ส่งแล้ว) / cancelled
-- The database DERIVES it from what the plan already holds (payload.dimApproval, etd from the confirmed Forwarder round, payload.prep, payload.booking,
-- payload.cancel), on every save, whichever way the plan is saved (whole plan or plan_delivery_update()), so the app and the database always agree.
-- shipment_events: written ONLY by triggers (security definer); signed-in users can read it, nobody can insert / change / delete rows (no policy).
-- Gates that BLOCK a step (G3-G5) come in v3.84. Run AFTER 20261221_plan_etd_sync.sql. Rollback: 20261221_shipment_status_rollback.sql.

alter table public.shipment_plans add column if not exists status text not null default 'saved'
  check (status in ('saved','dim_ok','firm','ready','delivered','cancelled'));
create index if not exists idx_shipment_plans_status on public.shipment_plans (status);

create or replace function public.clc_plan_status(p jsonb, etd date)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p -> 'cancel') = 'object' then 'cancelled'
    when jsonb_typeof(p -> 'booking') = 'object'
         and (select bool_and(btrim(coalesce(p -> 'booking' ->> k, '')) <> '')
              from unnest(array['containerNo','sealNo','loadingBy','loadDate','loadTime','invoiceNo','driver','subTruck']) k) then 'delivered'
    when p ->> 'prep' = 'ready' then 'ready'
    when etd is not null then 'firm'
    when p -> 'dimApproval' ->> 'result' = 'ok' then 'dim_ok'
    else 'saved' end
$$;

-- runs after shipment_plans_sync_etd (triggers of the same timing fire in name order: "sync" < "zstatus")
create or replace function public.clc_plan_set_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.status := public.clc_plan_status(new.payload, new.etd);
  return new;
end
$$;
drop trigger if exists shipment_plans_zstatus on public.shipment_plans;
create trigger shipment_plans_zstatus before insert or update on public.shipment_plans
  for each row execute function public.clc_plan_set_status();

create table if not exists public.shipment_events (
  id bigserial primary key,
  plan_id text not null,
  at timestamptz not null default now(),
  by uuid default auth.uid(),
  kind text not null,
  from_status text,
  to_status text,
  reason text,
  detail jsonb
);
create index if not exists idx_shipment_events_plan on public.shipment_events (plan_id, at);
alter table public.shipment_events enable row level security;
drop policy if exists "shipment_events read" on public.shipment_events;
create policy "shipment_events read" on public.shipment_events as permissive for select to authenticated
  using ((select public.clc_can('plans.view')) or (select public.clc_can('plans.view_own')));
revoke insert, update, delete, truncate on public.shipment_events from anon, authenticated;

create or replace function public.clc_plan_log_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.clc_plan_log_event() from public, anon, authenticated;
drop trigger if exists shipment_plans_log_event on public.shipment_plans;
create trigger shipment_plans_log_event after insert or update or delete on public.shipment_plans
  for each row execute function public.clc_plan_log_event();

-- existing plans: set the status once (updated_at / updated_by untouched, no history rows), then one baseline event each
alter table public.shipment_plans disable trigger shipment_plans_updated_at;
alter table public.shipment_plans disable trigger shipment_plans_log_event;
update public.shipment_plans set payload = payload;
alter table public.shipment_plans enable trigger shipment_plans_log_event;
alter table public.shipment_plans enable trigger shipment_plans_updated_at;
insert into public.shipment_events (plan_id, at, by, kind, to_status, detail)
  select plan_id, now(), null, 'baseline', status, jsonb_build_object('note', 'status at migration 20261221_shipment_status')
  from public.shipment_plans p where not exists (select 1 from public.shipment_events e where e.plan_id = p.plan_id);
