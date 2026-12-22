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
   **Hand-arranged plans** (the warehouse's own lessons, since v3.108): export them too, into the same
   folder as `manual.json`:
   ```sql
   select json_agg(json_build_object('planId',plan_id,'models',models,'allocations',allocations,'summary',summary,
     'manualStack',coalesce(payload->'manualStack','[]'::jsonb),'manualLayout',coalesce(payload->'manualLayout','[]'::jsonb),
     'calcVersion',payload->>'calcVersion') order by plan_id) as data
   from shipment_plans p where deleted_at is null and (
     jsonb_array_length(coalesce(payload->'manualStack','[]'))>0 or jsonb_array_length(coalesce(payload->'manualLayout','[]'))>0 or
     exists(select 1 from jsonb_array_elements(coalesce(p.allocations,'[]')) a where a->>'manual'='true'
       or lower(coalesce(a->>'remark',''))='manual' or a->>'mixLock'='true' or a ? 'hManual'));
   ```
   `node $S/extract.js <saved file> $D/manual.json`. measure.js then sets each saved hand plan next to the
   program's plan for the same order: `better` / `same` / `worse` / `manual-over-rule` (the hand plan
   breaks a height rule the program has to keep, so it is not counted as a loss).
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
   Since v3.107 the app has no clock budgets, so a SECOND run of the new index.html (ideally while
   another measurement runs, i.e. a busy CPU) must also compare as "ไม่เปลี่ยน = all". If it does not,
   something in the calculation depends on time or chance again: find it before trusting any numbers.
   For quick checks while working: `--only RND-13,RND-21` measures just those orders (same seed).
6. **Report** in the format below. If the result is worse or the idea did not work, say so and say what
   was taken out.

## What the harness checks per order

floor positions used · physical pallets · pallets · gross kg · tallest stack · tallest Mix row ·
Mix rows over 130 cm (with Model and height) · positions over the container ceiling (`tooHigh`) ·
container over limit · quantity per Model against `actualQty ?? planQty` (the app ships actualQty when
set) · Mix layer quality (layers, mixed layers, overhang, fill order) · script errors.

**Which result is better** (user 22/12/2026, from the warehouse's own plans), in this order: fits the
container > fewer pallets > fewer pallets stacked (pallets - floor positions) > fewer floor positions.
`compare.js` reports a regression at the first of these that gets worse; so more floor positions are
fine when they save a pallet or a stacked pallet (PTM-261215-X-002: 21 pallets / 18 positions with 3
stacked -> 20 / 20 with nothing stacked).

Height limit per plan (v3.109): a plan with NOTHING stacked may have pallets up to `MIX_SOLO_H`
(150 cm); a plan with any stacking keeps `MIX_MAX_H` (130 cm) for the pallets on the floor. A one-layer
top-up of a full pallet (`soloTop`) is checked against the same limit.

The 130 cm rule (`MIX_MAX_H`) is for pallets standing on the floor (Layer 1). A Mix put back together
ON TOP of a stacked pair (`topFree`, `relaxTopMixGroups`) may be taller: it only has to fit under the
ceiling with the pallet below it (README, Layer 2 is not levelled). Those rows are listed apart in
`topOver130` and are not a regression; the ceiling is checked by `tooHigh`.

More Mix layers is a regression only when the order saved nothing: when a position or a pallet is
saved, the cartons of that pallet now sit in a Mix, so the Mix layer count may rise.

## Known results

- v3.83 listed RND-13 / RND-36 "Mix Rem" pallets over 130 cm as a pre-existing fault. Checked again in
  v3.107 (data of 22/12/2026): the ones seen now (RND-36 143.8 cm on main, RND-13 151 cm) are `topFree`
  (on top of a stacked pair, 267.8 / 250 cm with the pallet below, under the 269 cm ceiling), which the
  stacking rule allows. They were counted as over 130 cm because the harness did not separate them.
- v3.107: before that version the Mix grouping and the remainder-fill search stopped on the CLOCK
  (1.2 s / 1.5 s), so two runs of the same index.html could differ (RND-21: 23 or 24 positions) and
  every before/after measurement carried that noise. Measurements of v3.106 and older are only
  comparable when taken on an idle machine.

## Hand-arranged plans

The order of what counts: fits the container > fewer pallets > fewer pallets stacked (pallets -
positions) > fewer floor positions. `compare.js` fails when a plan falls further behind the warehouse
(`same` → `worse`, or a wider pallet gap). A plan that is `worse` is a lesson the program has not
learned yet: say so in the report, with what the warehouse did differently.

## Report format (Thai)

```
วัดก่อน/หลัง: <N> Order (จริง <n> + สุ่ม 40, seed <seed>)
ไม่เปลี่ยน <a> · เปลี่ยนโดยไม่แย่ลง <b> · แย่ลง/ผิดกฎ <c>
Order จริงที่เปลี่ยน: <id: ค่าเดิม→ค่าใหม่>
Mix Pallet เกิน 130 cm: ก่อน <x> → หลัง <y> · ยอดทุก Model ครบ: ใช่/ไม่
แผนที่คลังจัดเอง: เท่าคลัง <a> · ดีกว่าคลัง <b> · แพ้คลัง <c> · คลังเกินกฎ <d>
```
