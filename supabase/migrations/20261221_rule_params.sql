-- v3.91 · Roadmap 2.7 Rule table (PQ-05, BL-12). User allowed the schema change on 21/12/2026 ("แก้ schema ได้" / "แก้ได้").
-- The layout / weight rules that were fixed in index.html are read from this table. The rows start with exactly the values in the
-- code, so no plan changes. Nobody can change a row through the app or the API (no write policy, writes revoked): a change is a
-- new migration made after clc-layout-measure (real orders + 40 random orders, CLAUDE.md), and it raises "version".
-- Rollback: 20261221_rule_params_rollback.sql (the app falls back to the values in the code).
create table if not exists public.rule_params (
  key text primary key check (key ~ '^[A-Z][A-Z_]*$'),
  value numeric not null,
  unit text,
  label text,
  version int not null default 1,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.rule_params enable row level security;
drop policy if exists "rule_params read" on public.rule_params;
create policy "rule_params read" on public.rule_params for select to authenticated using ((select public.clc_role()) is not null);
revoke insert, update, delete, truncate on public.rule_params from anon, authenticated;
revoke all on public.rule_params from anon;
grant select on public.rule_params to authenticated;
insert into public.rule_params (key, value, unit, label, note) values
  ('MIX_MAX_H', 130, 'cm', 'ความสูง Mix Pallet สูงสุด', 'กฎ Pallet 125±5'),
  ('MIX_TARGET_H', 125, 'cm', 'ความสูงเป้าหมาย Mix Pallet', null),
  ('MIX_BASE_H', 13, 'cm', 'ความสูงฐาน Pallet', 'Pallet 110 × 110 × 13 (Q15)'),
  ('MIX_OVER_STD', 6, 'cm', 'ยื่นเกินขอบ Pallet ได้ (ปกติ)', null),
  ('MIX_OVER_WIDE', 12, 'cm', 'ยื่นเกินขอบได้ 1 ชั้น เมื่อพื้นตู้ล้น', null),
  ('PALLET_TARE_KG', 7, 'kg', 'น้ำหนัก Pallet เปล่า ต่อ Skid', null),
  ('MIX_SIM_CM', 3, 'cm', 'กล่องขนาดใกล้กัน: ต่างไม่เกิน', null),
  ('MIX_SIM_PCT', 0.08, 'ratio', 'กล่องขนาดใกล้กัน: ต่างไม่เกิน (สัดส่วน)', null)
on conflict (key) do nothing;
