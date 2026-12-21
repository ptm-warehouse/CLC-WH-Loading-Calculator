---
name: clc-db-change
description: >-
  Safe procedure for any change to the CLC Supabase database: a schema migration (tables, columns,
  triggers, functions, RLS, grants) or a data fix (Part Master values, plan rows). Covers the consent
  gates, file naming, backup table, the rolled-back test transaction, applying, verifying and the
  rollback file. Use whenever a task will write to the database in project takwoycaniiaesepbmss.
  Don't use for read-only questions (use execute_sql directly, or clc-db-health).
---

# CLC database change

> [!CAUTION]
> ### STOP AND VERIFY before writing
> 1. **Part Master in production is read-only** unless the user gave explicit permission for THIS fix
>    (CLAUDE.md rule 5). Suspicious values are reported, never "corrected" by guess.
> 2. **Irreversible statements need explicit consent** in the conversation, stating impact and reason:
>    `DROP TABLE/COLUMN/FUNCTION`, `TRUNCATE`, `DELETE`/`UPDATE` without a narrow `WHERE`,
>    dropping a backup table, changing RLS or grants so that a role gains access.
> 3. Applying a migration in production needs the user's go-ahead for that version (given for
>    Phase 2 on 21/12/2026: "รันเทสต์ merge และรัน migration ... ทีละเวอร์ชัน" → "ทำงานต่อได้เลย").
> When in doubt, ask: waiting is cheaper than restoring production data.

## Mandatory plan template (copy these 6 steps)

1. **Inspect** the current state with read-only queries: columns, triggers (`pg_trigger`), policies
   (`pg_policies`), and the exact rows a data fix will touch (count them; keep the count).
2. **Write the files** (names: `YYYYMMDD_<what>.sql`):
   - schema: `supabase/migrations/<name>.sql` + `<name>_rollback.sql`
   - data: `supabase/data/<name>.sql` (+ `_rollback.sql` restoring from the backup table)
   - header comment: version, roadmap item, why, what the user confirmed (quote, date), rollback file.
   - functions: `set search_path = ''` and schema-qualified names; SECURITY DEFINER only when needed,
     and then check the caller's role inside.
   - data fixes: `begin; create table if not exists public.<table>_<kind>backup_<date> ...; insert ... ; update ... where <old value still there>; commit;`
     The `WHERE` repeats the old values so a second run changes nothing (idempotent). Enable RLS on the
     backup table (no policy = not readable through the API).
3. **Dry run in a transaction that is rolled back**: run the migration body, then the checks, then
   `rollback;` in ONE `execute_sql` call (`begin; <migration>; <checks returning counts>; rollback;`).
   Check: rows touched = the count from step 1, triggers fire in the expected order (BEFORE triggers
   run in name order: `shipment_plans_sync_etd` → `shipment_plans_updated_at` → `shipment_plans_zstatus`),
   `updated_at` / `updated_by` not touched unless intended.
4. **Apply** with `apply_migration` (schema) or `execute_sql` (data file), only after step 3 passed and
   the gate above is satisfied.
5. **Verify** with read-only queries: same counts as the dry run; `get_advisors` security +
   performance show no new WARN; for Part Master heights also run `clc-layout-measure`
   (before / after parts export).
6. **Record** in `STATUS.md` (applied date, counts, backup table name) and in the PR body.

## Report format (Thai)

```
ฐานข้อมูล: <migration / data fix> · ใช้กับ production แล้ว <วันที่>
แถวที่เปลี่ยน: <n> (ตรงกับ dry run) · backup: <table> · ย้อนกลับ: <rollback file>
ผลกระทบ: <ตัวเลขก่อน/หลัง หรือ "ผลคำนวณไม่เปลี่ยน">
```

See `references/patterns.md` for the SQL snippets of the steps above.
