-- v3.109 · MIX_SOLO_H: pallets of a plan with NOTHING stacked may stand up to this height (user 22/12/2026: 150 cm, learnt from the warehouse's own plans
-- PTM-261215-X-002 139.4 cm and PTM-261224-S-001 158 cm). The row holds the same value as index.html, so no plan changes when the table is read.
-- Read-only through the API like every rule_params row (20261221_rule_params.sql). Rollback: 20261222_rule_solo_h_rollback.sql.
insert into public.rule_params (key, value, unit, label, note) values
  ('MIX_SOLO_H', 150, 'cm', 'ความสูง Pallet สูงสุด เมื่อไม่ต้องซ้อน', 'ผู้ใช้กำหนด 22/12/2026 จากแผนที่คลังจัดเอง · แผนที่ต้องซ้อนใช้ MIX_MAX_H')
on conflict (key) do nothing;
