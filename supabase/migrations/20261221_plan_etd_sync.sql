-- CLC Warehouse v3.81 (audit roadmap 2.15 / DS-12, BL-16): the etd / delivery_time columns hold the REAL ETD PTM.
-- The app derives the delivery date from the FIRST Forwarder round that Logistics confirmed (fwdBase() in index.html: payload.fwd[0].confDate / confTime,
-- ignored when the plan was slid before that round). Until now the columns stayed empty (19 / 19 plans), so SQL reports and the Shipment status
-- (Phase 2) could not use them. A BEFORE INSERT / UPDATE trigger now writes them from the payload on every save, whichever way the plan is saved
-- (whole plan by plans.edit, or plan_delivery_update() by a Logistics user). No legacy plan has its own etd (checked 21/12/2026), so nothing is lost.
-- Rollback: 20261221_plan_etd_sync_rollback.sql (drops the trigger; the columns keep their last values).

create or replace function public.clc_plan_sync_etd()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  r jsonb := case when jsonb_typeof(new.payload -> 'fwd') = 'array' then new.payload -> 'fwd' -> 0 end;
  s0 jsonb := case when jsonb_typeof(new.payload -> 'slides') = 'array' then new.payload -> 'slides' -> 0 end;
  d text := left(coalesce(r ->> 'confDate', ''), 10);
  t text := left(coalesce(r ->> 'confTime', ''), 5);
begin
  if d ~ '^\d{4}-\d{2}-\d{2}$' and not (s0 is not null and coalesce(s0 ->> 'at', '') <> '' and (s0 ->> 'at') < coalesce(r ->> 'at', '')) then
    new.etd := d::date;
    new.delivery_time := case when t ~ '^\d{2}:\d{2}$' then t else null end;
  else
    new.etd := null;
    new.delivery_time := null;
  end if;
  return new;
end
$$;

drop trigger if exists shipment_plans_sync_etd on public.shipment_plans;
create trigger shipment_plans_sync_etd before insert or update on public.shipment_plans
  for each row execute function public.clc_plan_sync_etd();

-- fill the existing plans once (updated_at / updated_by are not touched)
alter table public.shipment_plans disable trigger shipment_plans_updated_at;
update public.shipment_plans set payload = payload;
alter table public.shipment_plans enable trigger shipment_plans_updated_at;
