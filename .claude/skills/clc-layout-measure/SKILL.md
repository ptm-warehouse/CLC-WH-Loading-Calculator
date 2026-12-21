---
name: clc-layout-measure
description: >-
  Before/after measurement for any change to the CLC loading logic (Mix, Pinwheel, remainder pallets,
  stacking, floor use, Part Master heights): runs every real plan plus 40 seeded random orders through
  the old and new index.html in jsdom and fails on any regression. Use before saying a layout change is
  "better", before opening a PR that touches mixSizeGroups / regroupAutoMix / mixPackGroup /
  mixSplitPallets / autoSplitMixGroups / planStacking / autoStackOnOverflow / fillRemainderOnOverflow,
  and after any Part Master data fix. Don't use for UI-only or text-only changes.
---

# CLC layout before/after measurement

> [!CAUTION]
> CLAUDE.md: a layout change may only be called "ดีขึ้น" after this check passes on the user's real
> orders **and** ≥ 40 random orders: no order worse, no Mix Pallet over 130 cm (`MIX_MAX_H`), every
> Model's quantity complete. `compare.js` exits 1 if any of that fails: then the change does not ship
> as is, and the report says so plainly.

## Steps (always in this order)

1. **Export the data, outside the repo** (real orders are customer data: never commit them).
   Run both with `execute_sql` and `_save_result_to_file: true`, then extract:
   ```sql
   select json_agg(json_build_object('planId',plan_id,'models',models) order by plan_id) as data from shipment_plans;
   select json_agg(json_build_object('model',model,'description',description,'qtyCarton',qty_carton,'cartonW',carton_w,
     'cartonH',carton_h,'cartonD',carton_d,'cartonCBM',carton_cbm,'grossCarton',gross_carton,'qtyPallet',qty_pallet,
     'palletW',pallet_w,'palletH',pallet_h,'palletD',pallet_d,'palletCBM',pallet_cbm,'grossPallet',gross_pallet,
     'netPC',net_pc,'netPallet',net_pallet) order by model) as data from part_master;
   ```
   ```bash
   S=.claude/skills/clc-layout-measure/scripts; D=/home/claude/clc-data; mkdir -p $D
   node $S/extract.js <saved plans file> $D/plans.json
   node $S/extract.js <saved parts file> $D/parts.json
   ```
   For a Part Master fix, export parts twice (before and after the fix) into two folders.
2. **Old app**: `git show origin/main:index.html > /tmp/before.html`.
3. **Measure both** (about 2 minutes each; run them together in the background if needed):
   ```bash
   node $S/measure.js --html /tmp/before.html --data $D --out /tmp/before.json
   node $S/measure.js --html index.html      --data $D --out /tmp/after.json
   ```
   Same `--data`, `--seed` (default 20261221) and `--random` (default 40) on both sides, or the
   comparison is refused.
4. **Compare**: `node $S/compare.js /tmp/before.json /tmp/after.json --md /tmp/compare.md`
   (exit 0 = no regression). Read `/tmp/compare.md` for every changed order.
5. **Sanity check of the harness**: comparing a file with itself must give "ไม่เปลี่ยน = all".
6. **Report** in the format below. If the result is worse or the idea did not work, say so and say what
   was taken out.

## What the harness checks per order

floor positions used · physical pallets · pallets · gross kg · tallest stack · tallest Mix row ·
Mix rows over 130 cm (with Model and height) · container over limit · quantity per Model against
`actualQty ?? planQty` (the app ships actualQty when set) · script errors.

## Known on main v3.83 (21/12/2026, 19 real + 40 random)

All quantities complete. 2 random orders (RND-13, RND-36) put one Model alone on a "Mix Rem" pallet
of 151 cm and 173 cm (DEH-8428ZTS1/XNES, DEH-9318ZT/XNES): over `MIX_MAX_H`. Pre-existing; a
layout fix must not make it worse, and should make it 0.

## Report format (Thai)

```
วัดก่อน/หลัง: <N> Order (จริง <n> + สุ่ม 40, seed <seed>)
ไม่เปลี่ยน <a> · เปลี่ยนโดยไม่แย่ลง <b> · แย่ลง/ผิดกฎ <c>
Order จริงที่เปลี่ยน: <id: ค่าเดิม→ค่าใหม่>
Mix Pallet เกิน 130 cm: ก่อน <x> → หลัง <y> · ยอดทุก Model ครบ: ใช่/ไม่
```
