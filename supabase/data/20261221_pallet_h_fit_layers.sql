-- CLC Warehouse · data fix 21/12/2026 (ผู้ใช้สั่ง: "3 model ปรับให้ลงตัว"). Pallet H = 13 cm pallet + whole carton layers.
-- AVH-SZ600ZS/XNJP: 120 cartons, 20 per layer on 110 x 110 (carton 27.2 x 21.8) = 6 layers x 18 cm -> 121.0 (was 112 = 5.5 layers)
-- SDV-0019ZSS1/XNRB, SDV-1349ZS/XNRB: 4 layers x 29.8 cm (as the old value 129.2 = 3.9 layers implied) -> 132.2
-- Pallet CBM = 1.10 x 1.10 x new H. Measured before applying: 19 real plans + 40 random orders: floor / pallets / Gross unchanged;
-- PTM-261210-X-001 and PTM-261221-S-001 highest stacked position 258.4 -> 264.4 cm (container 269 cm).
-- Old values kept in public.part_master_hbackup_20261221 (same rollback as 20261221_pallet_h_add_base_rollback.sql).
begin;
with v(model, old_h, old_cbm, new_h, new_cbm) as (values
  ('AVH-SZ600ZS/XNJP', 112, 1.3552, 121.0, 1.4641),
  ('SDV-0019ZSS1/XNRB', 129.2, 1.56332, 132.2, 1.59962),
  ('SDV-1349ZS/XNRB', 129.2, 1.56332, 132.2, 1.59962)
), b as (
  insert into public.part_master_hbackup_20261221 (model, pallet_h, pallet_cbm, new_pallet_h, new_pallet_cbm)
  select v.model, v.old_h, v.old_cbm, v.new_h, v.new_cbm from v join public.part_master p on p.model = v.model and p.pallet_h = v.old_h and p.pallet_cbm = v.old_cbm
  on conflict (model) do nothing returning model)
update public.part_master p set pallet_h = v.new_h, pallet_cbm = v.new_cbm
  from v where p.model = v.model and p.pallet_h = v.old_h and p.pallet_cbm = v.old_cbm;
commit;
