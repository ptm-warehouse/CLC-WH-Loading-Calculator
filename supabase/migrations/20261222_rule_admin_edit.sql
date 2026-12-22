-- v3.110 · Master Config & Rule Parameters page: an admin may change a rule value in the app.
-- User asked 22/12/2026 and chose "แก้ได้ มีช่วงกันพลาด" (reason, history, revert; the database is changed for it).
-- No data row is added or changed here. rule_params keeps its read-only grants and has no write policy: the only write path is
-- rule_params_set(), which checks the caller is an admin (clc_role(): MFA included), the keys, ranges, the version the caller saw
-- and the order of the values, writes one history row per value, and changes nothing if any check fails. Rollback: 20261222_rule_admin_edit_rollback.sql
create table if not exists public.rule_params_history (
  id bigint generated always as identity primary key,
  key text not null,
  old_value numeric,
  new_value numeric not null,
  version int not null,
  reason text not null,
  changed_by uuid,
  changed_email text,
  changed_at timestamptz not null default now()
);
alter table public.rule_params_history enable row level security;
drop policy if exists "rule_params_history admin read" on public.rule_params_history;
create policy "rule_params_history admin read" on public.rule_params_history for select to authenticated using ((select public.clc_role()) = 'admin');
revoke all on public.rule_params_history from anon, authenticated;
grant select on public.rule_params_history to authenticated;

-- all changes of one Save go in together or not at all (p_changes = [{"key":..,"value":..,"version":..}, ..])
create or replace function public.rule_params_set(p_changes jsonb, p_reason text)
returns setof public.rule_params
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  spec record;
  old_value numeric;
  old_version int;
  h_target numeric; h_max numeric; h_solo numeric; o_std numeric; o_wide numeric;
  res public.rule_params;
  keys text[] := '{}';
begin
  if coalesce(public.clc_role(), '') <> 'admin' then
    raise exception 'เฉพาะ admin เท่านั้น (rule_params_set)' using errcode = '42501';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 20 then
    raise exception 'ไม่มีค่าที่จะบันทึก' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'ต้องใส่เหตุผลที่แก้ (อย่างน้อย 3 ตัวอักษร)' using errcode = '22023';
  end if;
  -- one Save at a time, so the version checks and the order checks see the latest rows
  perform pg_advisory_xact_lock(hashtext('public.rule_params'));
  for c in select x.key, x.value, x.version from jsonb_to_recordset(p_changes) as x(key text, value numeric, version int) loop
    select * into spec from (values
      ('MIX_MAX_H',      80::numeric, 200::numeric, 'cm',    'ความสูง Mix Pallet สูงสุด'),
      ('MIX_SOLO_H',     80, 260,  'cm',    'ความสูง Pallet สูงสุดเมื่อไม่ซ้อน'),
      ('MIX_TARGET_H',   80, 200,  'cm',    'ความสูงเป้าหมาย Mix Pallet'),
      ('MIX_BASE_H',      5, 30,   'cm',    'ความสูงฐาน Pallet'),
      ('MIX_OVER_STD',    0, 20,   'cm',    'ยื่นเกินขอบ Pallet ได้ (ปกติ)'),
      ('MIX_OVER_WIDE',   0, 30,   'cm',    'ยื่นเกินขอบได้ 1 ชั้น เมื่อพื้นตู้ล้น'),
      ('PALLET_TARE_KG',  0, 50,   'kg',    'น้ำหนัก Pallet เปล่า ต่อ Skid'),
      ('MIX_SIM_CM',      0, 20,   'cm',    'กล่องขนาดใกล้กัน: ต่างไม่เกิน'),
      ('MIX_SIM_PCT',     0, 0.5,  'ratio', 'กล่องขนาดใกล้กัน: ต่างไม่เกิน (สัดส่วน)'),
      ('STACK_CLEAR_CM',  0, 50,   'cm',    'ระยะเผื่อเหนือ Pallet ซ้อน'),
      ('DOOR_CHECK',      0, 1,    '0/1',   'ตรวจความสูงประตูตู้กับ Pallet ซ้อน')
    ) s(key, lo, hi, unit, label) where s.key = c.key;
    if not found then
      raise exception 'ไม่รู้จักค่า %', c.key using errcode = '22023';
    end if;
    if c.key = any(keys) then
      raise exception '% ถูกส่งมาซ้ำ', c.key using errcode = '22023';
    end if;
    keys := keys || c.key;
    if c.value is null or c.value < spec.lo or c.value > spec.hi then
      raise exception '% ต้องอยู่ในช่วง % ถึง %', c.key, spec.lo, spec.hi using errcode = '22023';
    end if;
    if c.key = 'DOOR_CHECK' and c.value not in (0, 1) then
      raise exception 'DOOR_CHECK ต้องเป็น 0 หรือ 1' using errcode = '22023';
    end if;
    old_value := null; old_version := null;
    select r.value, r.version into old_value, old_version from public.rule_params r where r.key = c.key;
    if coalesce(old_version, 0) <> coalesce(c.version, 0) then
      raise exception '% ถูกแก้โดยคนอื่นแล้ว กด Reload แล้วลองใหม่', c.key using errcode = 'P0001';
    end if;
    insert into public.rule_params as r (key, value, unit, label, version, updated_at)
      values (c.key, c.value, spec.unit, spec.label, 1, now())
    on conflict (key) do update set value = excluded.value, version = r.version + 1, updated_at = now()
    returning r.* into res;
    insert into public.rule_params_history (key, old_value, new_value, version, reason, changed_by, changed_email)
      values (c.key, old_value, c.value, res.version, btrim(p_reason), auth.uid(), auth.jwt() ->> 'email');
    return next res;
  end loop;
  -- checked on the result of the whole Save: MIX_TARGET_H <= MIX_MAX_H <= MIX_SOLO_H, MIX_OVER_STD <= MIX_OVER_WIDE (no row = program default)
  h_target := coalesce((select value from public.rule_params where key = 'MIX_TARGET_H'), 125);
  h_max    := coalesce((select value from public.rule_params where key = 'MIX_MAX_H'), 130);
  h_solo   := coalesce((select value from public.rule_params where key = 'MIX_SOLO_H'), greatest(150, h_max));
  o_std    := coalesce((select value from public.rule_params where key = 'MIX_OVER_STD'), 6);
  o_wide   := coalesce((select value from public.rule_params where key = 'MIX_OVER_WIDE'), 12);
  if keys && array['MIX_TARGET_H', 'MIX_MAX_H', 'MIX_SOLO_H'] and not (h_target <= h_max and h_max <= h_solo) then
    raise exception 'ต้องเรียง MIX_TARGET_H (%) <= MIX_MAX_H (%) <= MIX_SOLO_H (%)', h_target, h_max, h_solo using errcode = '22023';
  end if;
  if keys && array['MIX_OVER_STD', 'MIX_OVER_WIDE'] and o_std > o_wide then
    raise exception 'MIX_OVER_STD (%) ต้องไม่เกิน MIX_OVER_WIDE (%)', o_std, o_wide using errcode = '22023';
  end if;
end
$$;
revoke all on function public.rule_params_set(jsonb, text) from public, anon;
grant execute on function public.rule_params_set(jsonb, text) to authenticated;

-- open screens pick a changed rule up without a reload
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rule_params') then
    alter publication supabase_realtime add table public.rule_params;
  end if;
end $$;
