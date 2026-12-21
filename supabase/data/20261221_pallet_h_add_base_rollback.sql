-- Rollback of 20261221_pallet_h_add_base.sql: put back the old Pallet H / Pallet CBM of the rows that still have the values the fix wrote.
begin;
update public.part_master p set pallet_h = b.pallet_h, pallet_cbm = b.pallet_cbm
  from public.part_master_hbackup_20261221 b where p.model = b.model and p.pallet_h = b.new_pallet_h and p.pallet_cbm = b.new_pallet_cbm;
commit;
