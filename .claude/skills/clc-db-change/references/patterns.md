# SQL patterns for clc-db-change

## Step 1 · inspect

```sql
-- triggers on a table, in firing order
select tgname, pg_get_triggerdef(t.oid) from pg_trigger t
where tgrelid = 'public.shipment_plans'::regclass and not tgisinternal order by tgname;
-- policies
select policyname, cmd, roles, qual, with_check from pg_policies where tablename = 'shipment_plans';
-- rows a data fix will touch (keep this number for steps 3 and 5)
select count(*) from public.part_master where <the exact old-value condition>;
```

## Step 3 · dry run that leaves nothing behind

```sql
begin;
-- paste the migration / data fix body here (without its own begin/commit)
select json_build_object(
  'touched', (select count(*) from public.part_master where <the new-value condition>),
  'still_old', (select count(*) from public.part_master where <the old-value condition>)
) as check;
rollback;
```

A status / trigger change is tested by inserting a throw-away row inside the same transaction and
reading what the triggers wrote (status, etd, events), then `rollback`.

## Data-fix rollback file

```sql
begin;
update public.part_master p set pallet_h = b.pallet_h, pallet_cbm = b.pallet_cbm
from public.part_master_hbackup_<date> b where b.model = p.model;
commit;
```

## Read-only checks after applying

```sql
select count(*) from public.<backup table>;            -- = rows touched
select status, count(*) from public.shipment_plans group by 1;   -- for status / trigger changes
```
