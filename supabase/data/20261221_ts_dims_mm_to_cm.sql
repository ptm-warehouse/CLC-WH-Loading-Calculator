-- CLC Warehouse · data fix 21/12/2026 (ผู้ใช้ยืนยัน "ตาม Claude คำนวณ"): 4 speaker Models had carton / pallet sizes typed in mm (335 x 288 x 670).
-- Now cm: 33.5 x 28.8 x 67 (a loose-carton record: the "pallet" is the carton itself). CBM = 0.335 x 0.288 x 0.670 = 0.06464 m3 (was 64.6416).
-- Weights / quantities unchanged. Old rows kept in public.part_master_dimbackup_20261221. Updated only if the row still has the mm values.
begin;
create table if not exists public.part_master_dimbackup_20261221 as select p.*, now() as backed_up_at from public.part_master p where false;
alter table public.part_master_dimbackup_20261221 enable row level security;
insert into public.part_master_dimbackup_20261221
  select p.*, now() from public.part_master p
  where p.model in ('TS-G1611R','TS-G1041R','TS-04009ZT/XN/ES','TS-04009ZT91/XN/ES') and p.carton_w=335 and p.carton_d=288 and p.carton_h=670 and p.pallet_w=335 and p.pallet_d=288 and p.pallet_h=670;
update public.part_master set carton_w=33.5, carton_d=28.8, carton_h=67, pallet_w=33.5, pallet_d=28.8, pallet_h=67, carton_cbm=0.06464, pallet_cbm=0.06464
  where model in ('TS-G1611R','TS-G1041R','TS-04009ZT/XN/ES','TS-04009ZT91/XN/ES') and carton_w=335 and carton_d=288 and carton_h=670 and pallet_w=335 and pallet_d=288 and pallet_h=670;
commit;
-- Rollback: update public.part_master p set carton_w=b.carton_w, carton_d=b.carton_d, carton_h=b.carton_h, pallet_w=b.pallet_w, pallet_d=b.pallet_d, pallet_h=b.pallet_h,
--   carton_cbm=b.carton_cbm, pallet_cbm=b.pallet_cbm from public.part_master_dimbackup_20261221 b where p.model=b.model;
