-- CLC Warehouse v3.85 (audit roadmap 2.4 + 2.5): who does which Shipment step, and reason codes.
-- User decisions 21/12/2026: step 2 Dimension = warehouse (WH FG) · step 3 Confirm Schedule = logistics · steps 4 เตรียมของ + 5 Delivered = warehouse ·
-- Slide / Cancel = both · admin = every step. Transition "เตือนก่อน แล้ว Block": the app warns (and logs the override in payload.gateLog) until
-- 03/01/2027; from 04/01/2027 00:00 (Asia/Bangkok) this trigger refuses a step done without its permission. 2.5 is included in v3.85.
-- Also fixes a v3.84 gap: plan_delivery_update() (used by Slide-only users, i.e. logistics) refused / dropped gateLog and prepShort.
-- Rollback: 20261221_step_perms_reasons_rollback.sql

-- 1. four step permissions
alter table public.user_roles drop constraint if exists user_roles_perms_valid;
alter table public.user_roles add constraint user_roles_perms_valid check (perms <@ array['plans.view','plans.view_own','plans.edit','plans.create','plans.slide','plans.delete','plans.delete_own','parts.view','parts.edit','parts.delete','masters.view','masters.edit','masters.delete','photos.view','photos.edit','step.dim','step.sched','step.prep','step.deliver']::text[]);

create or replace function public.clc_role_perms(r text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case r
    when 'admin' then array['plans.view','plans.view_own','plans.edit','plans.create','plans.slide','plans.delete','plans.delete_own','parts.view','parts.edit','parts.delete','masters.view','masters.edit','masters.delete','photos.view','photos.edit','step.dim','step.sched','step.prep','step.deliver']
    when 'logistics' then array['plans.view','plans.create','plans.slide','plans.delete_own','parts.view','masters.view','masters.edit','masters.delete','photos.view','photos.edit','step.sched']
    when 'warehouse' then array['plans.view','plans.edit','plans.delete_own','parts.view','parts.edit','parts.delete','masters.view','photos.view','photos.edit','step.dim','step.prep','step.deliver']
    when 'viewer' then array['plans.view','parts.view','masters.view','photos.view']
    else array[]::text[]
  end
$$;

-- existing users get their role's step permissions; every other choice an admin made per user is kept.
-- The guard trigger is paused so "updated_by / updated_at" (last edited by an admin) stay as they are.
alter table public.user_roles disable trigger user_roles_guard_write;
update public.user_roles u
   set perms = (select array_agg(distinct x order by x) from unnest(u.perms || case u.role
                  when 'admin' then array['step.dim','step.sched','step.prep','step.deliver']
                  when 'warehouse' then array['step.dim','step.prep','step.deliver']
                  when 'logistics' then array['step.sched']
                  else array[]::text[] end) x)
 where u.role in ('admin','warehouse','logistics');
alter table public.user_roles enable trigger user_roles_guard_write;

-- 2. the database blocks a step done without its permission, from the end of the warn period
create or replace function public.clc_plan_step_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  miss text[] := '{}';
begin
  if (select auth.uid()) is null or now() < timestamptz '2027-01-04 00:00:00+07' then return new; end if;
  if (old.payload -> 'dimApproval') is distinct from (new.payload -> 'dimApproval') and not public.clc_can('step.dim') then miss := miss || 'ขั้น 2 ยืนยัน Dimension'::text; end if;
  if (old.payload -> 'fwd') is distinct from (new.payload -> 'fwd') and not public.clc_can('step.sched') then miss := miss || 'ขั้น 3 Confirm Schedule'::text; end if;
  if ((old.payload -> 'prep') is distinct from (new.payload -> 'prep') or (old.payload -> 'prepShort') is distinct from (new.payload -> 'prepShort'))
     and not public.clc_can('step.prep') then miss := miss || 'ขั้น 4 เตรียมของ'::text; end if;
  if (old.payload -> 'booking') is distinct from (new.payload -> 'booking') and not public.clc_can('step.deliver') then miss := miss || 'ขั้น 5 Delivered Complete'::text; end if;
  if cardinality(miss) > 0 then
    raise exception 'สิทธิ์ของคุณทำขั้นนี้ไม่ได้: %', array_to_string(miss, ', ') using errcode = '42501';
  end if;
  return new;
end
$$;
revoke all on function public.clc_plan_step_guard() from public, anon, authenticated;
drop trigger if exists shipment_plans_step_guard on public.shipment_plans;
create trigger shipment_plans_step_guard before update on public.shipment_plans for each row execute function public.clc_plan_step_guard();

-- 3. Slide-only users may also save the v3.84 gate log and the "ของไม่พอ" reason
create or replace function public.plan_delivery_update(p_plan_id text, p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
  allowed text[] := array['booking','slides','cancel','prep','photoReq','fwd','dimApproval','cancelLog','gateLog','prepShort'];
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

-- 4. reason codes (2.5): editable afterwards on the Destination-Port & Options page
insert into public.shipment_options (category, value) values
  ('Reason Slide','ลูกค้าเลื่อน'),('Reason Slide','ของไม่พร้อม / ผลิตไม่ทัน'),('Reason Slide','ตู้หรือรถไม่ว่าง'),('Reason Slide','เรือ / Forwarder เลื่อน'),('Reason Slide','เอกสารไม่พร้อม'),('Reason Slide','อื่น ๆ'),
  ('Reason Cancel','ลูกค้ายกเลิก'),('Reason Cancel','รวมกับแผนอื่น'),('Reason Cancel','สร้างแผนซ้ำ'),('Reason Cancel','เปลี่ยนวิธีขนส่ง'),('Reason Cancel','อื่น ๆ'),
  ('Reason NG','Pallet สูงเกิน'),('Reason NG','น้ำหนักเกิน'),('Reason NG','ขนาดไม่ตรง Master'),('Reason NG','จำนวนไม่ตรง Order'),('Reason NG','อื่น ๆ'),
  ('Reason Short','ผลิตไม่ทัน'),('Reason Short','ของเสีย / QC Hold'),('Reason Short','สต็อกไม่ตรงระบบ'),('Reason Short','วัสดุแพ็คไม่พอ'),('Reason Short','อื่น ๆ')
on conflict (category, value) do nothing;
