-- Rollback of 20261221_step_perms_reasons.sql (v3.85). Run with the app back on v3.84.
drop trigger if exists shipment_plans_step_guard on public.shipment_plans;
drop function if exists public.clc_plan_step_guard();

alter table public.user_roles disable trigger user_roles_guard_write;
update public.user_roles set perms = array(select x from unnest(perms) x where x not like 'step.%');
alter table public.user_roles enable trigger user_roles_guard_write;

alter table public.user_roles drop constraint if exists user_roles_perms_valid;
alter table public.user_roles add constraint user_roles_perms_valid check (perms <@ array['plans.view','plans.view_own','plans.edit','plans.create','plans.slide','plans.delete','plans.delete_own','parts.view','parts.edit','parts.delete','masters.view','masters.edit','masters.delete','photos.view','photos.edit']::text[]);

create or replace function public.clc_role_perms(r text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case r
    when 'admin' then array['plans.view','plans.view_own','plans.edit','plans.create','plans.slide','plans.delete','plans.delete_own','parts.view','parts.edit','parts.delete','masters.view','masters.edit','masters.delete','photos.view','photos.edit']
    when 'logistics' then array['plans.view','plans.create','plans.slide','plans.delete_own','parts.view','masters.view','masters.edit','masters.delete','photos.view','photos.edit']
    when 'warehouse' then array['plans.view','plans.edit','plans.delete_own','parts.view','parts.edit','parts.delete','masters.view','photos.view','photos.edit']
    when 'viewer' then array['plans.view','parts.view','masters.view','photos.view']
    else array[]::text[]
  end
$$;

-- plan_delivery_update keeps gateLog / prepShort in its allowed list (harmless, the v3.84 app sends them).
-- Reason code options stay in shipment_options; remove them only if wanted:
-- delete from public.shipment_options where category in ('Reason Slide','Reason Cancel','Reason NG','Reason Short');
