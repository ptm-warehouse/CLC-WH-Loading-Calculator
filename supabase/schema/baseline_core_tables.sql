-- CLC Warehouse · baseline schema of the 4 core tables (v3.76, audit roadmap 1.9 / DS-06).
-- Exported READ-ONLY from production (project takwoycaniiaesepbmss) on 2026-12-21 so the schema lives in the repo.
-- These tables were created before the migrations in supabase/migrations/ and are NOT created by any of them.
-- Idempotent (if not exists; policies and triggers are dropped and re-created identically): on production the schema stays the same; on a new project run it FIRST,
-- then 20261125_rbac_rls.sql and the other migrations in date order (they define clc_can() used by the policies below,
-- so on a new project run the policy part again after 20261125_rbac_rls.sql). Not a migration: it is not in supabase/migrations/ on purpose.

create or replace function public.clc_set_updated_at()
returns trigger
language plpgsql
set search_path to ''
as $function$ begin new.updated_at = now(); return new; end; $function$;

create table if not exists public.part_master (
  model text not null,
  description text default ''::text not null,
  oem text default ''::text not null,
  rev text default ''::text not null,
  qty_carton numeric default 0 not null,
  carton_w numeric default 0 not null,
  carton_h numeric default 0 not null,
  carton_d numeric default 0 not null,
  carton_cbm numeric default 0 not null,
  gross_carton numeric default 0 not null,
  qty_pallet numeric default 0 not null,
  pallet_w numeric default 0 not null,
  pallet_h numeric default 0 not null,
  pallet_d numeric default 0 not null,
  pallet_cbm numeric default 0 not null,
  gross_pallet numeric default 0 not null,
  net_pc numeric default 0 not null,
  net_pallet numeric default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint part_master_pkey PRIMARY KEY (model)
);
alter table public.part_master enable row level security;
drop policy if exists "part_master insert" on public.part_master;
create policy "part_master insert" on public.part_master as PERMISSIVE for INSERT to authenticated with check (( SELECT clc_can('parts.edit'::text) AS clc_can));
drop policy if exists "part_master delete" on public.part_master;
create policy "part_master delete" on public.part_master as PERMISSIVE for DELETE to authenticated using (( SELECT clc_can('parts.delete'::text) AS clc_can));
drop policy if exists "part_master read" on public.part_master;
create policy "part_master read" on public.part_master as PERMISSIVE for SELECT to authenticated using (( SELECT clc_can('parts.view'::text) AS clc_can));
drop policy if exists "part_master update" on public.part_master;
create policy "part_master update" on public.part_master as PERMISSIVE for UPDATE to authenticated using (( SELECT clc_can('parts.edit'::text) AS clc_can)) with check (( SELECT clc_can('parts.edit'::text) AS clc_can));
drop trigger if exists part_master_updated_at on public.part_master;
create trigger part_master_updated_at before update on public.part_master for each row execute function public.clc_set_updated_at();

create table if not exists public.shipment_options (
  id uuid default gen_random_uuid() not null,
  category text not null,
  value text not null,
  created_at timestamp with time zone default now() not null,
  constraint shipment_options_pkey PRIMARY KEY (id),
  constraint shipment_options_category_value_key UNIQUE (category, value)
);
alter table public.shipment_options enable row level security;
drop policy if exists "shipment_options delete" on public.shipment_options;
create policy "shipment_options delete" on public.shipment_options as PERMISSIVE for DELETE to authenticated using (( SELECT clc_can('masters.delete'::text) AS clc_can));
drop policy if exists "shipment_options update" on public.shipment_options;
create policy "shipment_options update" on public.shipment_options as PERMISSIVE for UPDATE to authenticated using (( SELECT clc_can('masters.edit'::text) AS clc_can)) with check (( SELECT clc_can('masters.edit'::text) AS clc_can));
drop policy if exists "shipment_options read" on public.shipment_options;
create policy "shipment_options read" on public.shipment_options as PERMISSIVE for SELECT to authenticated using (( SELECT clc_can('masters.view'::text) AS clc_can));
drop policy if exists "shipment_options insert" on public.shipment_options;
create policy "shipment_options insert" on public.shipment_options as PERMISSIVE for INSERT to authenticated with check (( SELECT clc_can('masters.edit'::text) AS clc_can));

create table if not exists public.destination_ports (
  id uuid default gen_random_uuid() not null,
  destination text not null,
  port text not null,
  created_at timestamp with time zone default now() not null,
  constraint destination_ports_pkey PRIMARY KEY (id),
  constraint destination_ports_destination_port_key UNIQUE (destination, port)
);
alter table public.destination_ports enable row level security;
drop policy if exists "destination_ports update" on public.destination_ports;
create policy "destination_ports update" on public.destination_ports as PERMISSIVE for UPDATE to authenticated using (( SELECT clc_can('masters.edit'::text) AS clc_can)) with check (( SELECT clc_can('masters.edit'::text) AS clc_can));
drop policy if exists "destination_ports read" on public.destination_ports;
create policy "destination_ports read" on public.destination_ports as PERMISSIVE for SELECT to authenticated using (( SELECT clc_can('masters.view'::text) AS clc_can));
drop policy if exists "destination_ports insert" on public.destination_ports;
create policy "destination_ports insert" on public.destination_ports as PERMISSIVE for INSERT to authenticated with check (( SELECT clc_can('masters.edit'::text) AS clc_can));
drop policy if exists "destination_ports delete" on public.destination_ports;
create policy "destination_ports delete" on public.destination_ports as PERMISSIVE for DELETE to authenticated using (( SELECT clc_can('masters.delete'::text) AS clc_can));

create table if not exists public.shipment_plans (
  plan_id text not null,
  request_date date,
  etd date,
  delivery_time text,
  order_type text,
  ship_by text,
  shipment_type text,
  destination text,
  port text,
  remark text,
  models jsonb default '[]'::jsonb not null,
  allocations jsonb default '[]'::jsonb not null,
  mix_pallet_calculation jsonb,
  summary jsonb default '{}'::jsonb not null,
  payload jsonb default '{}'::jsonb not null,
  created_by uuid,
  updated_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint shipment_plans_pkey PRIMARY KEY (plan_id),
  constraint shipment_plans_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL,
  constraint shipment_plans_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL
);
create index if not exists idx_shipment_plans_created_by ON public.shipment_plans USING btree (created_by);
create index if not exists idx_shipment_plans_updated_by ON public.shipment_plans USING btree (updated_by);
create index if not exists idx_shipment_plans_etd ON public.shipment_plans USING btree (etd);
create index if not exists idx_shipment_plans_destination ON public.shipment_plans USING btree (destination);
alter table public.shipment_plans enable row level security;
drop policy if exists "shipment_plans delete" on public.shipment_plans;
create policy "shipment_plans delete" on public.shipment_plans as PERMISSIVE for DELETE to authenticated using ((( SELECT clc_can('plans.delete'::text) AS clc_can) OR (( SELECT clc_can('plans.delete_own'::text) AS clc_can) AND (created_by = ( SELECT auth.uid() AS uid)))));
drop policy if exists "shipment_plans insert" on public.shipment_plans;
create policy "shipment_plans insert" on public.shipment_plans as PERMISSIVE for INSERT to authenticated with check ((( SELECT clc_can('plans.edit'::text) AS clc_can) OR ( SELECT clc_can('plans.create'::text) AS clc_can)));
drop policy if exists "shipment_plans read" on public.shipment_plans;
create policy "shipment_plans read" on public.shipment_plans as PERMISSIVE for SELECT to authenticated using ((( SELECT clc_can('plans.view'::text) AS clc_can) OR (( SELECT clc_can('plans.view_own'::text) AS clc_can) AND (created_by = ( SELECT auth.uid() AS uid)))));
drop policy if exists "shipment_plans update" on public.shipment_plans;
create policy "shipment_plans update" on public.shipment_plans as PERMISSIVE for UPDATE to authenticated using (( SELECT clc_can('plans.edit'::text) AS clc_can)) with check (( SELECT clc_can('plans.edit'::text) AS clc_can));
drop trigger if exists shipment_plans_updated_at on public.shipment_plans;
create trigger shipment_plans_updated_at before update on public.shipment_plans for each row execute function public.clc_set_updated_at();

