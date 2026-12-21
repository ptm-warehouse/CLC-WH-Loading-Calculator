-- Rollback of 20261221_plan_etd_sync.sql: etd / delivery_time are no longer written by the database (they keep their last values).
drop trigger if exists shipment_plans_sync_etd on public.shipment_plans;
drop function if exists public.clc_plan_sync_etd();
