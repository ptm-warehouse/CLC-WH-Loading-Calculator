-- Rollback of 20261221_shipment_status.sql. shipment_events is kept (rename or drop it by hand if really wanted: it is the audit history).
drop trigger if exists shipment_plans_log_event on public.shipment_plans;
drop trigger if exists shipment_plans_zstatus on public.shipment_plans;
drop function if exists public.clc_plan_log_event();
drop function if exists public.clc_plan_set_status();
drop function if exists public.clc_plan_status(jsonb, date);
drop index if exists public.idx_shipment_plans_status;
alter table public.shipment_plans drop column if exists status;
