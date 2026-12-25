# CLC-WH-Loading-Calculator
CLC – Container Loading Calculator for Logistics and Warehouse (Pioneer Manufacturing).

- **Web app:** https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/ (GitHub Organization `ptm-warehouse`; until the repository is transferred there it is still https://nattapongfc11-max.github.io/CLC-WH-Loading-Calculator/ — the app works on both, steps in `docs/OFFICIAL_URL.md`)
- **Database / auth:** Supabase project "CLC Warehouse" (`part_master`, `destination_ports`, `shipment_options`, `shipment_plans`)
- **Files:** `index.html` (UI + calculation logic), `supabase.js` (auth, cloud sync, realtime), `README.txt` (warehouse rules and calculation notes)

## Pages
| Page | What it does |
|---|---|
| Dashboard | Plan overview by month / week / day, metric selector (Pallet, Gross kg, CBM, Qty), Daily Delivery Plan table |
| Shipment Order Record *(v3.20, was "WH Calculate")* | Shipment info, model input, pallet allocation, Mix Pallet layout with Top View, container summary, shipment slip |
| WH FG · Dimension *(v3.10)* | WH FG confirms the Dimension (Simulate Container) of each open plan: OK · Approve, or NG · Re-calculate → Approve, with the Preparation and Confirm Dimension symbols |
| Logistics · Schedule *(v3.10)* | Logistics types what the Forwarder confirmed by e-mail (ETD PTM Date / Time, Carrier Name, Booking No., Invoice No., Ref No.) in the plan's row and presses Confirm = **Logistics Confirm Schedule** |
| Delivery Booking | Firm Booking, Sub vendor truck / container reply = Delivered Complete, Slide / Cancel (see *Delivery board, booking, simulation*) |
| Loading History | Search, date filter, open/edit, delete saved plans |
| Management Overview | Plan Overview by month / week / day for management: Delivery Performance (On plan), Air / Sea, Slide / Cancel |
| Part & Packing Master | Add / edit / delete part and packing data |
| Destination-Port | Destination–port pairs and dropdown options |
| Users | Create / manage users and per-user permissions (admin) |

## Confirmed rules
Pallet 110 × 110 cm · pallet (skid) 13 cm high, 7 kg · target height 125 cm (120–130 cm acceptable) · cartons placed 0° / 90° (a layer may overhang the pallet by 6 cm in total = 3 cm each side) · layer 1 filled before layer 2 · full layers hold cartons of one height, leftover layers may mix cartons up to 8 cm apart in height (the layer is as high as its tallest carton) · pallet tare 7 kg per **physical** pallet (a Mix group = 1 pallet).

## Access control (roles + per-user permissions)
Run `supabase/migrations/20261125_rbac_rls.sql`, `supabase/migrations/20261126_user_permissions.sql` and (v2.9) `supabase/migrations/20261127_plans_slide_permission.sql` once, in this order (rollbacks: `..._rollback.sql`). Users without a row in `public.user_roles` can sign in but see nothing ("pending approval").

**Admin page `👥 Users`** (menu, admin only) – no SQL needed any more:
- **รออนุมัติ**: every account that registered with *Create account* and has no role yet. Pick a role and press *อนุมัติ* (gets that role's default permissions), or *กำหนดสิทธิ์เอง…*.
- **แก้สิทธิ์**: per user, choose what the person may **see**, **add / edit** and **delete**:

| Data | See | Add / edit | Delete |
|---|---|---|---|
| Loading Plans (Dashboard, Management, Booking, History, Calculate) | none · **own plans only** · all | **แก้ไขแผนที่บันทึกแล้ว** · **สร้างแผนใหม่** · **Slide / Cancel** (3 separate ticks, v2.9) | none · **own** · all |
| Part & Packing Master | on / off | on / off | on / off |
| Destination-Port & Options | on / off | on / off | on / off |
| Container photos (only photos of plans the user can see) | on / off | upload / replace / delete | – |

- The **role is the starting template** (admin / logistics / warehouse / viewer, same behaviour as before: admin = everything + Users page; logistics = create new plans + **Slide / Cancel** + Destination/Options (v2.9: cannot edit a saved plan or the Part & Packing Master); warehouse = plans + Part Master; viewer = read only). *ใช้ค่ามาตรฐานของ role* resets the ticks; a user whose ticks differ is marked **ปรับเอง**.
- *ถอนสิทธิ์* returns the user to pending (the account stays; delete accounts in Supabase → Authentication). You cannot remove or change your own access, and the database refuses to remove the **last admin**.
- Everything is **enforced in the database (RLS)**, not just hidden in the menu: a user without "see Part Master" gets no rows from `part_master`; "plans: own only" filters `shipment_plans` by `created_by`; delete rights are separate policies. The menu hides pages the user cannot use, and a user with no permission at all sees "ไม่มีสิทธิ์". Changes apply to the database immediately; the user's menu updates on the next page load.
- Permissions are stored in `user_roles.perms` (`plans.view`, `plans.view_own`, `plans.edit`, `plans.create`, `plans.slide`, `plans.delete`, `plans.delete_own`, `parts.view|edit|delete`, `masters.view|edit|delete`, `photos.view|edit`). Old SQL that only sets a role still works (`insert … role` / `on conflict … set role`): the permissions follow that role's template. The Edge Function `photos` reads the same permissions.
- Tests: `tests/users.test.js` (page), `tests/auth.test.js` (permission checks in the client), and `supabase/tests/user_permissions_test.sql` (run in the SQL editor: simulates 6 users against every table policy and always rolls back; expected message `USER_PERMISSIONS_TEST FAILED=0`).

Approve a user without the page (SQL editor): `insert into public.user_roles (user_id,email,role) select id,email,'warehouse' from auth.users where email='name@company.com' on conflict (user_id) do update set role=excluded.role;`

Dashboard-only Auth settings (cannot be set from code): enable **Leaked password protection** and, if self-registration is not needed, turn off **Allow new users to sign up**.

## Pallet rules added
- A Mix group taller than 130 cm is split automatically into several physical pallets (`Mix Pallet 1`, `Mix Pallet 1 (2)`, …); each pallet carries its own 7 kg tare.
- Container Summary checks floor capacity (Layer 1): **40HC = 20 pallets**; more than 20 shows how many containers are needed.

## Development
```
npm install
npm test      # jsdom smoke tests for allocation, mix pallet, tare, dashboard, history
```
Open `index.html` through any static server (`python -m http.server 8080`). Work on a feature branch and open a pull request; do not change the production Supabase schema without review.

## Delivery board, booking, simulation
- **Dashboard › Delivery Board**: Firm trips per day, Delivered Complete, outstanding, on-time / delay, Slide / Cancel, day slide strip, plan-vs-delivered chart. Plan time = **FG Ship Container Date (ETD PTM)** + Delivery Time (Thai time); a plan saved without an ETD falls back to Log Request Container Date.
- **Delivery Booking**: an order is a *Firm booking*. Filling Container No., Seal No., Loading by, Loading date/time, Invoice No., Driver (พขร.) and Sub control truck (plate optional) = **Delivered Complete**. Previously entered drivers / sub trucks / plates / loading-by are suggested and can be reused. *Slide* (new date/time) or *Cancel* keeps the original booking date, which is the baseline for on-plan delivery KPI. Data is stored in the plan payload (`booking`, `slides`, `cancel`), no schema change.
- **WH Calculate**: *Hide/Show Pallet Dimensions* toggles the *Mix Pallet Dimension Calculation* section only. *Paste Model / Qty (Excel)* imports Model Code + Qty (also by pasting multi-line text into the Model Code box). *Simulate Layout* draws container Top View / Side View with SKID numbers, model colours and free space.
- **Dashboard › Plan Overview**: metrics *Shipments* and *Delivered Complete*, plus *Shipment by Month · Air / Sea* (from SHIP BY).

### Rules added in v2.3
- **Delivery Board**: a trip is counted on its *current* schedule date (the last Slide, any number of Slides); On time / Delay is still measured against the original booking date. Count/Trip = Delivered Complete + Slide (waiting) + Cancel + Outstanding. Outstanding trips past their scheduled time without any status are listed under *ยังไม่ Judge Status*.
- **Mix Pallet calculation**: full layers at the bottom (tallest cartons first), the incomplete layer on top (flat surface below); pallet height target 125 ± 5 cm (max 130). Taller mixes are split into the fewest pallets with balanced heights.
- **Save is blocked** when Physical Pallet exceeds the container floor capacity (20 for 40HC).

### Rules added in v2.4
- **Stacking pallets in the container**: when Physical Pallet exceeds the floor capacity, pallets are stacked 2-high automatically (option *ซ้อน Pallet 2 ชั้น*, on by default). A stacked pair counts as **one floor position**. Stability rules: the bottom pallet must have a flat top (every layer complete) and be the heavier one, each pallet ≤ 130 cm (125 ± 5), and the pair ≤ container inner height (269 cm for 40HC). Save is blocked only if the floor positions still exceed capacity after stacking. Tare stays 7 kg per physical pallet.
- **Management Overview** page: Plan Overview (Month / Week / Day), Delivery Performance (On plan % by original booking date), Shipment by Month Air / Sea, Slide / Cancel. The Dashboard keeps the Delivery Board.

## v2.5 – Print templates (Slip · Delivered Complete · ใบส่งงาน)
- **Shipment Slip** (WH Calculate → Print Shipment Slip): new A4 layout with the Pioneer logo top-left, shipment information cards, KPI strip (models / qty / pallet / net / gross / CBM), model detail and colour-banded pallet allocation, remark and sign-off. Up to ~12 models / 18 pallets fit on one page; longer lists continue on the next page with repeated table headers.
- **ใบส่งงาน / Delivery Note** (Delivery Booking → `🖨 ใบส่งงาน` on a Delivered Complete row, or the button inside the booking dialog): prints **only** the delivery note, exactly **one A4 page** – From / To, container, seal, invoice, driver, sub truck and plate, item list with pallet numbers (Shipment Qty), receiving check and four signature boxes (Warehouse, Driver, Logistics, Receiver). With many models the list switches to a compact two-column layout so it never spills onto a second page.
- **Logo**: the Pioneer logo (from `Pioneer_logo.svg`, brand colour `#A90533`) is embedded in the app and printed top-left on every slip. Since v3.0 the *Print Logo* card is **hidden on the web page** (the logo still works in the background: the Pioneer logo is used in the header and on every printout; a logo already saved in a browser under `clcPrintLogo` is still honoured).

## v2.6 – Container photos (Cloudflare R2)
Some customers require photos of the container. Tick **Customer ต้องการรูป** in the *Delivery Booking* dialog of that trip and five slots appear:
1 ก่อนโหลด (Cargo Empty) · 2 กลางตู้ 50% (Loading on Cargo 50%) · 3 โหลดเสร็จ (Loading complete) · 4 ปิดตู้ (Close Cargo door) · 5 Seal / Lock cargo.

- **From a digital camera (Canon etc.)**: copy the JPEGs to the PC, press *เลือกรูปจากกล้อง* and select several files at once – they are sorted by file name and put into the empty slots in order; or use *เลือกรูป / เปลี่ยน* on a single slot. Photos are shrunk in the browser (long edge 2048 px, JPEG ≈ 0.3–0.6 MB) before upload. RAW (CR2/CR3) is not accepted – set the camera to JPEG.
- The table in *Delivery Booking* shows `📷 n/5` on trips that require photos (green = complete) and the status filter has **📷 รูปยังไม่ครบ**. Photos are optional – nothing blocks *Delivered Complete*.
- Files are stored in a **private** Cloudflare R2 bucket, not in Supabase: the database keeps only a small row per photo (`delivery_photos`). The browser uploads/downloads with short-lived presigned links created by the Supabase Edge Function `photos` after it checks the user's role (admin / logistics / warehouse may upload and delete; every role can view). Deleting a plan also deletes its photos.

### One-time setup (Cloudflare + Supabase)
1. Cloudflare dashboard → **R2** → create a bucket (e.g. `clc-photos-apac`). Keep *public access* OFF. *Location*: pick **Asia-Pacific** (a hint, applied only when the bucket is first created; R2 has no Thailand-specific region).
2. R2 → **Manage API tokens** → create a token with **Object Read & Write** limited to that bucket. Note the *Access Key ID*, *Secret Access Key* and your *Account ID* (R2 overview; **32 hex characters**, not the account name).
3. Bucket → **Settings → CORS policy** (JSON tab; the origin must match exactly – no trailing `/`, no path. Without it the browser blocks the upload with “No 'Access-Control-Allow-Origin' header”):
   ```json
   [{"AllowedOrigins":["https://ptm-warehouse.github.io","https://nattapongfc11-max.github.io"],"AllowedMethods":["PUT","GET","HEAD"],"AllowedHeaders":["*"],"ExposeHeaders":["ETag"],"MaxAgeSeconds":3600}]
   ```
4. Bucket → **Settings → Object lifecycle rules**: delete objects after the retention you need (e.g. 365 days). The photo rows stay in the database until the plan is deleted; expired files simply show an empty thumbnail.
5. Supabase → **Edge Functions → photos → Secrets** (never paste these in chat or commit them): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.
6. Open a trip, tick *Customer ต้องการรูป*: until step 5 is done the dialog says “ยังไม่ได้ตั้งค่า Cloudflare R2”, and if a secret is present but malformed it names it (e.g. `R2_ACCOUNT_ID: must be 32 characters…`).

### Checking the secrets
The **🔧 ตรวจ R2 button was removed in v3.1** (it was clutter for everyday users). The check itself is still in the Edge Function (action `check`): when an upload fails or R2 is not configured, the booking dialog shows **which** secret is wrong – `R2_ACCOUNT_ID` (host not found), `R2_BUCKET` (no such bucket), `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, or a token without *Object Read & Write* on that bucket. Secret values are never shown.

### Photos on the printed ใบส่งงาน (optional)
For a trip that has **Customer ต้องการรูป** ticked, the print buttons read `🖨 ใบส่งงาน + 📷`. The print window opens at once, fetches fresh signed links and then adds a second A4 page **CONTAINER PHOTOS** after the one-page ใบส่งงาน: the five slots with their customer captions (Cargo Empty … Lock cargo), empty slots marked *ไม่มีรูป*, and a *Loading record* box (plan, container, seal, invoice, loading by, date/time, plate, driver).
- The top bar of the print window has the option **☑ แนบรูปถ่ายตู้ท้ายใบส่งงาน (n/5)** – untick it to print the ใบส่งงาน alone (page 1 is never changed). It says *ยังไม่ครบ* when fewer than 5 photos exist.
- **Print / Save PDF** waits (max 20 s) until the photos have loaded, so none is missing from the printout or the PDF.
- Trips without the flag are unchanged: one page, no photo request. If the photos cannot be fetched (not signed in, R2 not configured) the ใบส่งงาน still prints and the bar says why.

Code: `supabase/functions/photos/` (function), `supabase/migrations/20261126_delivery_photos.sql` (table + RLS; rollback file next to it). The function is deployed with `verify_jwt=false` because it authenticates the caller itself (`auth.getUser()`) and runs every database call with the caller's token, so RLS stays in force.

## v2.7 – Board plan visibility, Count/Trip matrix, Manual Pallet, 3D layout
- **New Shipment → Delivery Board**: after *Save Plan* the board jumps to the plan's Request Date, the new row is highlighted (`ใหม่ · เพิ่งบันทึก`) and a toast with a *ดู Delivery Board* button confirms it. A plan with no Request Date shows a message explaining why it is not on the board. The board also lists **แผนส่งล่วงหน้า** (upcoming plans from today) as clickable chips.
- **Count/Trip ต่อวัน**: the chart label is `Delivered / Plan` and a monthly matrix shows **Plan · Actual Delivered · Outstanding · Slide · Cancel** per day with a month total. Plan = Delivered + Outstanding + Slide + Cancel, counted on the trip's *current* (post-Slide) date. Click a day to open it.
- **Pallet Allocation (Warehouse / Hybrid)**
  - *Layer 1* (bottom) pallets must have a flat top (Mix / remainder levelling applies here only) and height ≤ 130 cm. *Layer 2* (stacked on top) is **not** levelled — it only has to stay under the container height together with the bottom pallet (bottom + top ≤ container height) and weigh no more than the bottom pallet. A Mix group that was split but ends up on top is re-joined into one taller pallet when this saves a floor position.
  - Editing **Qty/Pallet** recalculates the pallet height (full pallet = master pallet height; partial = 7 cm base + layers × layer height). A height typed by hand is kept until Qty is edited again.
  - **Add Manual Pallet** opens a popup listing the Shipment Order models (Shipment Qty · already allocated · balance). Enter the Qty for each model (*เหลือ* fills the balance); 2+ models = one Mix Pallet or separate pallets. The balance is used first, otherwise the quantity is deducted from that model's last rows, so totals still equal the Shipment Qty. Rows carry the remark `Manual`.
  - **CTN.NO removed.** The first column is **Separate Type Model** (bold). One **Skid Pallet No.** column shows `No./Total` (e.g. `3/4` = 3rd of the 4 pallets of that Model); the separate *Skid Pallet Total* column was removed.
- **Simulate Layout – 3D**: one 3D View of the container (cut-away: glass near wall, corrugated far walls, open doors) — see v2.8 for the labels, camera and stacking plan.
- Tests: `tests/calc.test.js` (columns, heights, skid numbering, manual popup, Layer 1/2 rule), `tests/sim3d.test.js` (3D scene, draw order, camera, overflow). No database change.

## v2.8 – one 3D view, readable pallet numbers, stacking plan, Plan ID code
- **Delivery Board / Count/Trip use FG Ship Container Date (ETD PTM)** as the Trip date (Log Request Container Date only when a plan has no ETD). *Dashboard › Date basis* still lets you choose either date for the Plan Overview.
- **Plan ID** = `PTM-YYMMDD-M-NNN` (fixed 16 characters): company code `PTM`, the ETD date (YYMMDD), ship mode (`S` = Sea, `A` = Air, `X` = other) and a running no. that counts up through that day, e.g. `PTM-261130-S-001`, `PTM-261130-A-002`. It is created when a **new** plan is saved; editing a plan keeps its ID, and old `CLC-…` IDs are unchanged. In the cloud the next number is read from the database right before saving and a duplicate (two people saving at once) is retried with the next number. The company code is the constant `PLAN_ID_COMPANY` in `index.html`.
- **Mix Pallet running no.**: Mix Pallets are numbered `Mix Pallet 1, 2, 3 …` in the order they appear — pieces of a Mix group that was split because of the 130 cm limit get their own number (no more `Mix Pallet 1 (2)`). A group you name yourself (e.g. `Mix Special`) keeps its name.
- **Skid Pallet No.** is a single always-visible column `No./Total`; **Skid Pallet Total** was removed.
- **Stacking plan** (*Simulate Layout*): a table of every floor position showing **Layer 1 · ล่าง** and **Layer 2 · ซ้อนบน**, the pair's dimension `D × W × (H bottom + H top)`, total Gross kg and the check against the container height. Each Mix Pallet card shows its **Pallet No.** and which pallet it is stacked with. How a stacked pair is measured: D × W = the bottom pallet's base (a pair uses ONE floor position); **H = H bottom + H top** (each includes its own 7 cm skid) and must be ≤ the container's inner height (40HC 269 cm); weight = bottom + top (7 kg tare each) with the top not heavier than the bottom; Layer 1 flat and ≤ 130 cm, Layer 2 not levelled.
- **3D View** (Top / Side panels merged): drag to rotate, wheel to zoom, presets *มุมเฉียง · มองจากด้านบน · ด้านข้าง · จากประตูตู้*, *รีเซ็ตมุม*, Kraft / Model colours. **Pallet No. labels** are drawn last (nothing can cover them), placed on a spot of the pallet the camera can see, never overlap each other, and use a leader line when moved. White = Pallet No., yellow = Mix Pallet (`5` / `Mix 2`), blue = stacked pair (`▲` top / `▼` bottom), dashed = hidden from this angle (hover for model / height / weight).
- Tests: `tests/planid.test.js` (ETD trip date, Plan ID, cloud save + retry), `tests/calc.test.js` (Skid cell, Mix numbering, stacking plan), `tests/sim3d.test.js` (labels visible / not overlapping from 10 angles). No database change.

## v2.9 – Pallet Seq, Mix Pallet / Pallet เศษ, Stack, Delivery Board status, Logistics permissions
**Pallet Allocation**
- **Group Mix column removed → `Pallet Seq`** (read-only): the physical pallet number on the container floor. Rows that share one pallet (a Mix Pallet) **repeat the same Seq**, e.g. `1, 2, 2, 3`. Grouping is automatic; hand-grouping is done with *Add Manual Pallet* (popup).
- **Names**: a pallet holding **2+ models** is `Mix Pallet 1, Mix Pallet 2, Mix Pallet 3 …` (running number, no more `Mix Pallet 1 (6)/4`). A pallet that holds **one model only and is not full** is a **`Pallet เศษ`** (remainder pallet — not placed together with another model). Older plans are renumbered when they are opened.
- **Stack** = 2 pallets of the **same Model** stacked and counted as **one** pallet position: Qty/Pallet 64 with *Stack = Y* → 128 pcs = 2 pallets, one Seq. Each pallet is filled to full before the next (bottom first) and the 3D sketch draws **both pallets**. A Stack remainder larger than one pallet stays its own stacked row (it is not pushed into a Mix Pallet).
- **Mix Pallet Dimension Calculation**: *Top View 2D* became a **3D view per pallet** (drag to rotate, applies to all cards).

**Delivery Board · แผนส่ง vs ส่งจริง** – table columns: วันที่ส่ง · เวลา · คันที่ (trip order within the day, by time) · Order Type · จุดส่ง (Destination · Port) · ขนาดตู้ · Pallet · สถานะ. Status = a coloured circle + label, decided in this order: **Cancel** (dark) → **สำเร็จ** (green, delivered; shows how late if late) → **Slide** (yellow; becomes **Delay** when the new date/time has also passed) → **Delay** (red, overdue) → otherwise the preparation status: **จัดเตรียมชิ้นงานแล้ว** (blue) · **ชิ้นงานไม่พอจัดส่ง** (orange) · **ยังไม่จัดเตรียม** (grey, default). The preparation status (`จัดเตรียมแล้ว / ชิ้นงานไม่พอ / ยังไม่จัดเตรียม`) is set in the Booking dialog and stored in the plan payload (`prep`, no schema change). Container / driver / loading columns left the board (still in the Booking dialog).

**Save Loading Plan** saves, then **clears the form to New** (next plan starts empty, Plan ID empty). Open a saved plan from History / Management.

**Logistics permissions (item 9)** – role *logistics* = **create** new plans + **Slide / Cancel / prep status**; it **cannot edit a saved plan** ("1. Shipment Information (Logistics)", models, pallet allocation are read-only and a banner explains it) and **cannot edit Part & Packing Master** (Add / Edit / Delete hidden).
- New permissions `plans.create` and `plans.slide`; `plans.edit` includes both. The admin can change them per user on the Users page.
- Enforced in the database by `20261127_plans_slide_permission.sql`: the insert policy accepts `plans.edit` **or** `plans.create`, and users with only `plans.slide` change a plan through the `SECURITY DEFINER` function `plan_delivery_update(plan_id, patch)` that accepts **only** `booking, slides, cancel, prep, photoReq` (everything else is refused). The migration also updates the admin row and any logistics user still on the old template; users with hand-customised permissions keep them.
- Limit: Postgres RLS works on rows, not columns, so a user who has `plans.edit` can change every field of a plan; "Shipment Information only" cannot be separated from the rest of a plan in the database.
- Tests: `tests/logistics.test.js` (page + save paths), `tests/users.test.js` (new checkboxes / templates / constraint), `supabase/tests/plans_slide_permission_test.sql` (SQL editor; simulates 7 users, always rolls back; expected message `PLANS_SLIDE_TEST FAILED=0`).

## v3.0 – sticky header, Stack tags, Print Sketch, 3D in Booking
**Header / menu**
- Header + tab menu are **frozen** at the top while scrolling (`.topwrap`, `position: sticky`, below the pop-up dialogs). **Pioneer logo** at the left (on a white tile), title **Delivery Monitoring and CLC Container Loading**, sub title *Truckplan Delivery, Warehouse Container Loading · Logistics · Shipment*.
- The *Print Logo · โลโก้บนใบพิมพ์* card is hidden on the web page (no UI to upload / remove any more; logic kept).

**Skid Pallet No. (No./Total)** now also says **which pallet it is stacked with**: `Stack 18-19` (two different pallets – Mix Pallet, Pallet เศษ, or Stack = Y – sitting on each other; both rows show the same text, lower Pallet No. first, tooltip says which is on the bottom) or `Stack ×2` (one Pallet No. = two pallets of the same Model, e.g. 64 × 2 = 128). The tags follow the stacking plan (container type, floor capacity, *Stack Pallet* switch).

**Print Sketch เตรียมงาน** (WH Calculate → *Print Sketch*, or *✎ Print Sketch* in Delivery Booking for a saved plan): **A4 landscape, one page** – container 3D picture (pallet no. labels, ▲/▼ pairs), plan information, model colour legend, list of `Stack a-b` pairs, and **a 3D drawing of how each pallet is built** (single-model pallet, Stack = Y drawn as two pallets, Mix Pallet with its cartons). Pallets that are built the same way are merged into one drawing with `No. 1–9 ×9`, so even 40+ pallets stay on one page (the grid picks the largest drawing size that fits). Signature boxes: จัดเตรียมโดย / ตรวจสอบโดย / โหลดโดย.

**Delivery Booking dialog**
- **3D View · ภาพจำลองการจัดวางในตู้** of the plan's own pallets (drag to rotate, wheel to zoom, preset views, Kraft / Model colours) with a one-line summary (pallets, floor use, stacked pairs). Drawn from the saved plan, so the open WH Calculate form is not touched.
- The **history table was removed**. The four fields (พขร. · Sub control truck · ทะเบียน · Loading by) now **guess what you want to type**: suggestions come from earlier bookings, most used first (driver/sub truck/plate suggestions show the usual partner as a hint). Picking or completing a known **driver / plate / sub truck** fills the other **empty** fields from the latest booking that used it (never overwrites what you typed; a note says what was filled).

**Delivery Board**: date boxes are smaller (84 px, day number 19 px); the 8 KPI cards are **one row** (scrolls sideways on a narrow screen).

Internals: `s3svg()` / `pal3dSvg()` are pure renderers (scene → SVG text) shared by WH Calculate, the Booking dialog and the print sketch; `withPlanCtx(plan, fn)` loads a saved plan into the calculation globals and restores everything afterwards. No database change.
Tests: `tests/sketch.test.js` (new), `tests/delivery.test.js` (type-ahead / auto-fill).

## v3.1 – one 3D pipeline, languages, compact Booking table
**One 3D drawing pipeline (no drift between screens).** The WH Calculate form, the Delivery Booking 3D view and the Print Sketch all build their picture the same way: `prepareCalc()` (sort allocations, renumber Mix Pallets / skids, apply Mix Pallet dimensions — the exact steps `renderCalc()` runs) → `planStacking()` → `buildScene()` → `s3svg()`. For a saved plan, `withPlanCtx()` runs `prepareCalc()` on the plan's own data and `sceneOfPlan(plan)` returns `{st, sc}`; Booking and Sketch only draw that scene. A plan saved in another row order, or with a stale Mix Pallet height, therefore comes out **identical** to the open Calculate form (test: same SVG, byte for byte, in all three places; the test fails if the shared step is removed).

**Language: Standard / English / 日本語** — selector in the header (remembered per browser in `localStorage.clcLang`).
- *Standard* = the text exactly as written (Thai + English terms), nothing is changed.
- *English* / *日本語* translate what is on screen (text, placeholders, tooltips, `<title>`), `alert` / `confirm` messages and every **print window** (Shipment Slip, Print Sketch, Delivery Note) from one dictionary in `index.html` (`I18N_TH` rows `[Standard, English, 日本語]`, `I18N_EN` rows `[English label, 日本語]`). A MutationObserver translates content as the app renders it, so nothing needs to be re-rendered.
- Never translated: Plan IDs, Model codes, names / remarks typed by users (they are not in the dictionary). `<option>` labels are translated but their **values stay** (`Sea`, `Air`, …) so saved data does not depend on the language.
- To add or fix wording, edit the dictionary rows (longest text wins; keys shorter than 4 characters only match a whole word). Test `tests/lang.test.js` fails if any Thai is left on any page / dialog / print document in English or 日本語. Japanese wording is a first draft written for warehouse / logistics use — have a Japanese-speaking colleague review it.

**Delivery Booking table** is compact like Loading History: one line per cell (two where a sub-line helps), no words broken in the middle (Plan ID, name, Delay chip), *Loading by* moved under *Loading date · time*, fits a ~1320 px screen without sideways scrolling.

**Header / dialogs**: removed the *V2* badge (and "v2" in the page title), the **🖼 Print logo** button on Delivery Booking, and **🔧 ตรวจ R2** in the photo section.

**Official URL**: page title / description / tab icon / theme colour / `noindex` added. A company URL needs a company domain — see `docs/OFFICIAL_URL.md` (DNS `CNAME` → GitHub Pages custom domain, and the Supabase Auth URL / R2 CORS settings that must change with the origin). No `CNAME` file is committed on purpose.

No database change in v3.1. Tests: `tests/lang.test.js` (new), `tests/sketch.test.js` (one-pipeline consistency), `tests/delivery.test.js`.

## v3.2 – complete Print Sketch, one default camera, dd/mm/yyyy
**Print Sketch now shows everything.** A4 landscape, laid out for reading:
- **Container picture** (top-left) drawn by the shared `s3svg()` with the **same default camera as WH Calculate and Booking: yaw −24° / pitch 37°** (`S3_CAM`), and the pallet labels **1.5× bigger** on paper (`SK_LS`; `s3svg(…,{labelScale})`). Label placement now pulls every candidate position inside the picture *before* testing overlaps, so labels pushed against the edge no longer land on each other (this also helps the on-screen views). Apart from the label size, the picture is byte-for-byte the Calculate picture (tested).
- **Top-view floor plan** of the container (front left, door right): every position with its Pallet No., `▲/▼` for a stacked pair, `Mix n` / `เศษ` tags, `Stack ×2`.
- **Layer-by-layer card for every pallet type** (identical pallets are merged: `No. 2–4 ×3`): picture + Model × pcs × ctn, height, weight, Stack tag, and the layers — `Layer 1–4 · 4 ctn/layer · 61.9×42.8 ×2 + 42.8×61.9 ↻ ×2 cm`. Mix Pallet / Pallet เศษ(Mix) use the numbers of *Mix Pallet Dimension Calculation* (`calculateMixPalletLayouts()`); a single-model pallet uses the Part Master rule the app already uses for its height (layers = round((Pallet H − base) ÷ Carton H), cartons per layer = cartons per pallet ÷ layers; a Stack = Y position lists the bottom and top pallet). Cartons in the layers always add up to the pallet's cartons (tested).
- **One sheet when it fits** (11 pallet types / 23 pallets fit one sheet); otherwise the cards continue on the next sheet(s) — a card is as tall as its text (never clipped), signatures only on the last sheet. Tested with 4, 11 and 30–45 pallet types in headless Chrome (no sheet overflows).

**Every Model is named in the picture (a container with many Models no longer reads as one item).** The pallet labels in the 3D container (WH Calculate, Booking and Print Sketch — one renderer) now carry the Model: `6` / `2269ZY ×2` (Pallet No. + short Model code; `เศษ 1259ZY` for a remainder pallet; `Mix 1` / `3 Model` for a Mix Pallet; stacked pairs `▲ 19 · 2459ZY` / `▼ 18 · 1259ZY`). The short code is the part before `/` with the family prefix dropped (`AVH-2269ZY/XNJP` → `2269ZY`); it keeps the prefix or the full code only when two Models would otherwise look the same (`modelShortFn`). Labels are placed by a nearest-first ring search, so longer labels still never cover each other. The Print Sketch also names the Model in every floor-plan cell and lists **each Model with its quantity and the Pallet Nos. it is on** (`AVH-1969ZY/XNJP · 448 pcs · No. 2–4, 23`). Test `tests/realplan.test.js` uses the real saved plan CLC-1795687867851 (6 Models / 23 pallets).

**Dates are shown as dd/mm/yyyy everywhere** (screen, every table, tooltips, Slide history, Shipment Slip, Delivery Note, Print Sketch, all three languages) through one helper `dmy()`. Stored values stay `yyyy-mm-dd` (sorting, comparing, Plan ID, Supabase rows are unchanged).
- **Date boxes** (Request / ETD, Booking and History filters, Loading date, Slide date, Delivery Board day) are no longer the browser's native date field (it shows mm/dd/yyyy or a Buddhist year depending on the browser). Each is a text box that shows `dd/mm/yyyy`, adds the slashes while typing, accepts a pasted `yyyy-mm-dd`, marks an impossible date (31/02/2026) red, and has a 📅 button that opens the calendar. Its `.value` is still `yyyy-mm-dd`, so no other code changed; a half-typed date never reaches a page's own `onchange`.
- Test `tests/dates.test.js` scans every page, dashboard grouping, Booking dialog and print document in Standard / English / 日本語 and fails if any `yyyy-mm-dd` is still visible.

No database change in v3.2. Tests: `tests/dates.test.js` (new), `tests/sketch.test.js` (layers, floor plan, pagination, camera / label consistency), `tests/delivery.test.js`, `tests/lang.test.js`.

### v3.114 · ไฮไลท์ Mix Pallet, No Stack และเส้นแดงคั่นบน Slip

- Slip / Plan Detail: แถว Mix Pallet ไฮไลท์เหลืองอ่อน 30% (ช่อง Confirm Check เว้นขาวไว้เขียน)
- ช่อง Stack ของ Skid ที่ไม่ได้ซ้อน เขียน "No Stack"
- เส้นตาราง Pallet Allocation เข้มเท่าช่อง Confirm Check (#9a9094)
- เส้นแดงคั่นบน/ล่าง เฉพาะ Skid ที่มี Mix Pallet หรือซ้อนต่าง Model (ซ้อน Model เดียวกันไม่มีเส้นแดง) · `tests/slipmix3114.test.js`

### v3.113 · Pallet ที่ซ้อนกันใช้ Skid No. เดียว

- Pallet ที่ซ้อนกันนับเป็น **Skid เดียว ใช้เลขเดียวกัน** (เลขรันตามตำแหน่งพื้นตู้) ตรงกันทุกที่: Slip / Plan Detail (ช่อง 1st–End ช่องเดียวต่อกอง), ตารางคำนวณ, ใบส่งงาน (หัวคอลัมน์ "Skid No."), Sketch และภาพ 3D
- Stack ที่พิมพ์เปลี่ยนจาก "Stack 1-2" เป็น "Stack ×2" · ใบในกองเดียวกันเรียก 1A (ล่าง) / 1B (บน)
- ตาราง Pallet Allocation Detail: ช่อง **Stack** ย้ายมาอยู่ระหว่าง Skid No. กับ Qty · กองที่ซ้อนแสดง **Gross kg/Pallet รวม** และ **D × W × H รวม** (สูงรวม) ช่องเดียว · เพิ่มเส้นตารางสีอ่อนทุกช่อง
- จำนวน PALLETS / Physical Pallet ยังนับใบจริง · ผลการจัดวางและน้ำหนักไม่เปลี่ยน · `tests/stackskid3113.test.js`

### v3.112 · Shipment Order Record กลับเป็นหน้าเดียว

- **Shipment Order Record เปิดเป็นหน้าเดียวแบบก่อน v3.105 สำหรับทุกคน** (ผู้ใช้ขอ 23/12) · กด **ทำทีละขั้น** ถ้าต้องการแบบ 3 ขั้น (จำไว้ต่อเครื่อง) · ปุ่ม ช่อง สิทธิ์ และการคำนวณเหมือนเดิม
- คู่มือการใช้งานและรูปประกอบปรับให้ตรงกับหน้าเดียว (ปุ่ม **Save Loading Plan**) · ไม่มี migration · `tests/singlepage3112.test.js`

### v3.111 · คู่มือการใช้งาน: วิธีเพิ่ม Manual Pallet

- หน้า **คู่มือการใช้งาน** มีหัวข้อใหม่ **เพิ่ม Manual Pallet (จัด Pallet เอง)**: ใครทำได้ · 6 ขั้นตามชื่อปุ่มบนหน้าจอ · สิ่งที่ควรรู้ 7 ข้อ (ล็อกยอด, หักจากแถวเดิม, ความสูง, คนละ Invoice, ลบ / ล้าง) · มีลิงก์จากภาพ Flow
- ทุกขั้นมี **รูปหน้าจอจริงที่ครอปพร้อมวงแดงเลขขั้น** (`guide/manual-*.png` 8 รูป ข้อมูลสมมติ) แตะรูปเพื่อขยาย · ถ่ายใหม่เมื่อหน้าจอเปลี่ยนด้วย `node docs/guide-shots.js`
- แก้หน้าต่าง Add Manual Pallet ที่แคบกว่าตาราง จนปุ่ม **เหลือ** ถูกตัด: ขยายจาก 860 เป็น 1020 px
- การคำนวณไม่เปลี่ยน ไม่มี migration · `tests/guidemanual3111.test.js`

### v3.110 · หน้า Master Config & Rule Parameters (เฉพาะ admin)

- **เมนู ⚙ Master Config** (เฉพาะ admin): แก้ค่ากฎ Mix / ซ้อน / น้ำหนักได้ทีละหลายค่า มีช่วงที่ใส่ได้ ต้องใส่เหตุผล เก็บประวัติและย้อนค่าได้ · ทุกค่ามีคำอธิบายภาษาไทย · ตารางค่ากฎย้ายออกจากหน้า Users
- **ค่าใหม่ 2 ค่า** (ค่าเริ่มต้น 0 = เหมือนเดิม): `STACK_CLEAR_CM` ระยะเผื่อเหนือกอง Pallet ซ้อน · `DOOR_CHECK` 1 = ซ้อนนอกตู้ กองต้องลอดประตู
- **Part Master:** คำแปล + คำอธิบายทุกช่อง (บอกว่ารวม Pallet หรือไม่) ในหน้าต่าง Add / Edit, หัวตาราง และปุ่ม 📖 คำอธิบายค่า · ป้ายอังกฤษเดิมไม่เปลี่ยน (Import AS400 ใช้จับคอลัมน์)
- **เมนู 📖 คู่มือการใช้งาน:** Flow 5 ขั้น ผู้ทำ วิธีทำ เงื่อนไขที่ระบบตรวจ กรณีพิเศษ และสีจอ Andon
- วัดก่อน / หลัง ด้วยค่าเริ่มต้น: แผนจริง 22 + สุ่ม 40 ชุด ผลเหมือนเดิมทั้ง 62 ชุด (ตัววัดใช้ค่าในโปรแกรม ไม่อ่านค่าที่ admin แก้ในฐานข้อมูล)
- migration `20261222_rule_admin_edit.sql` (+ rollback) ใช้กับ production แล้ว 22/12/2026 ไม่มีแถวข้อมูลเปลี่ยน · `tests/config3110.test.js`

### v3.109 · ไม่ต้องซ้อน → Pallet สูงได้ถึง 150 cm (เรียนจากแผนที่คลังจัดเอง)

- ที่มา: บทเรียน v3.108 — PTM-261215-X-002 คลังวางเศษ 1 ชั้น (8 ลัง) ของ CD-1767ZH/XNWL ทับ Pallet เต็มของตัวเอง (3,840 pcs สูง 139.4 cm) ทำให้ตู้ 40HC ใช้ 20 Pallet วางพื้นทั้งหมด ไม่ต้องซ้อน · โปรแกรมเดิมได้ 21 Pallet ต้องซ้อน 3 · ผู้ใช้กำหนด 22/12/2026: **Pallet ที่ไม่ต้องซ้อนสูงได้ถึง 150 cm** ใช้เฉพาะแผนที่พื้นตู้พอโดยไม่ต้องซ้อน
- กฎใหม่ `MIX_SOLO_H` = 150 cm (Rule table · migration `20261222_rule_solo_h.sql` ค่าเดียวกับในโปรแกรม) · แผนที่มีการซ้อนใด ๆ ยังใช้ `MIX_MAX_H` 130 cm เหมือนเดิม
- ขั้นใหม่ `soloFit` ทำหลังคำนวณครั้งแรก ก่อนวางแผนซ้อน: 1) เศษไม่เกิน 1 ชั้นวางทับ Pallet เต็มของ Model เดียวกัน (Packing Model + Invoice เดียวกัน) ถ้าสูงไม่เกิน 150 cm 2) จัดกลุ่ม Pallet เศษ / Mix ใหม่โดยสูงได้ถึง 150 cm · **เก็บผลเฉพาะเมื่อลด Pallet ได้และทั้งแผนไม่ต้องซ้อนเลย** (ไม่มี Stack = Y ไม่มีคู่ที่จับเอง Pallet ไม่เกินจำนวนตำแหน่ง และจำนวน Pallet เป็นเลขคู่ เพราะเลขคี่กฎซ้าย/ขวาเป็นคู่ของ v3.93 จะซ้อน 1 ใบ) ไม่เช่นนั้นคืนค่าเดิมทั้งหมดแล้วไปขั้นซ้อนตามกฎ 130 cm · แถวที่ตั้งเอง (Manual / Mix lock) ไม่ถูกแตะ
- Mix ที่สูงเกิน 130 cm จากขั้นนี้ติดป้าย `soloFree`: แก้ไขแผนแล้วยังคงอยู่ตราบที่แผนไม่ต้องซ้อน · ถ้าภายหลังต้องซ้อน (เช่น เปลี่ยนเป็นตู้ 20FT) แบ่งกลับเป็น ≤ 130 cm อัตโนมัติ · หน้าสถานะพื้นตู้บอกสิ่งที่ทำ ("⚙ ไม่ต้องซ้อน → Pallet สูงได้ถึง 150 cm …")
- วัดก่อน/หลัง (`clc-layout-measure`, แผนจริง 22 + สุ่ม 40 + แผนที่คลังจัดเอง 3): แผนจริงเปลี่ยน 1 แผน PTM-261215-X-002 **21 → 20 Pallet ไม่ต้องซ้อน (เดิมซ้อน 3) = เท่าแผนคลัง** · สุ่ม 5 Order ลด 1–2 Pallet (RND-17, 23, 30, 34, 35) Mix สูงสุด 141.2–144.8 cm ไม่มีการซ้อน · ไม่มี Order แย่ลง · ยอดครบทุก Model · ไม่มี Pallet เกินกฎ · แผนคลัง: เท่าคลัง 2 (X-002, S-001) · PTM-261224-S-001 คลังจัด Mix ใบเดียว 158 cm เกิน 150 จึงยังไม่ทำตาม (โปรแกรม 11 Pallet)
- เกณฑ์วัดของ `compare.js` เปลี่ยนตามลำดับที่ผู้ใช้เลือก: ไม่เกินตู้ → Pallet น้อยกว่า → ซ้อนน้อยกว่า → ใช้พื้นน้อยกว่า (ใช้พื้นมากขึ้นได้ถ้าลด Pallet หรือลดการซ้อน เช่น X-002 18 → 20 ตำแหน่ง) · ตรวจความสูงตามแผน: ไม่ซ้อน 150 / มีซ้อน 130
- `CLC_CALC_VERSION` = 3.109.0 · migration `20261222_rule_solo_h.sql` (+ rollback) ใส่ค่า 150 ใน rule_params · `tests/solo3109.test.js` · `tests/rules391.test.js` นับ 9 กฎ · `tests/manualmix322.test.js`: Order 4 Model เศษในตู้ 40HC ที่ไม่ต้องซ้อน ได้ Mix ใบเดียว 133.9 cm (เดิม 2 ใบ) และตรวจว่าค่า 130 ได้แบบเดิม · `tests/mixsize323.test.js` และ `tests/lessons3108.test.js` ทดสอบกฎเดิมที่ 130 cm จึงตั้ง `MIX_SOLO_H` = 130 ในเทสต์ (กฎจัดกลุ่มเดิมไม่เปลี่ยน)

### v3.108 · บทเรียนจากแผนที่คลังจัดเอง (Manual เทียบโปรแกรม)

- ที่มา (ผู้ใช้ 22/12/2026: ให้โปรแกรมเรียนจากประวัติและการจัด Manual): การจัดวางที่ดีขึ้นทุกครั้งมาจากแผนที่คลังจัดเองได้ดีกว่า (Excel 9 ธ.ค. → v3.32 · Order 17 ธ.ค. → v3.74 · PTM-261222-S-001 → v3.94 · ภาพ Mix → v3.106) แต่โปรแกรมไม่เคยเก็บว่าตอนนั้นระบบเสนออะไร จึงรู้ได้เฉพาะเมื่อมีคนส่งภาพ / Excel มา
- **บันทึกระบบเสนอ vs คนแก้:** แผนที่มีการตั้งเอง (Manual Pallet · Mix 1 Pallet · พิมพ์ความสูงเอง · จับคู่ซ้อนเอง · วางตำแหน่งเอง) ตอน Save เก็บเพิ่ม 3 อย่างใน payload: `manualMarks` (ตั้งเองอะไรบ้าง) · `manualRef` (แผนที่บันทึก: Pallet · ตำแหน่ง · ซ้อน · สูงสุด) · `autoRef` (โปรแกรมจัด Order เดียวกันเองได้เท่าไร + เวอร์ชันสูตร) คำนวณบนสำเนา หน้าจอไม่เปลี่ยน · คำนวณไม่ได้ก็ยังบันทึกได้ตามปกติ
- **Management Overview → บทเรียนจากแผนที่คลังจัดเอง:** ทุกแผนที่ตั้งเอง: สิ่งที่คลังทำ (เช่น "3,840 pcs บน Pallet เดียว (Master 2,880) สูง 139.4 cm", "Mix 1 Pallet … สูง 158 cm") · คลังจัด · โปรแกรมตอนบันทึก · ปุ่ม **▶ เทียบกับโปรแกรมวันนี้** · ผล: เท่าคลัง (เรียนแล้ว) / โปรแกรมดีกว่า / ยังแพ้คลัง n Pallet / คลังเกินกฎความสูง (ไม่นับ) · เกณฑ์: ไม่เกินตู้ → Pallet น้อยกว่า → ซ้อนน้อยกว่า → ใช้พื้นน้อยกว่า
- **Part Master ที่คลังจัดต่าง:** Manual Pallet ของ Model เดียวที่ใส่มากกว่า Qty/Pallet ใน Master แสดง Master เทียบของจริง + Packing Model ที่มีจำนวนนั้นอยู่แล้ว (เช่น CD-1767ZH/XNWL คลังจัด 3,840 pcs · 32 ลัง · 139.4 cm → มี CD-1767ZH/XNWL1 = 3,840) · ให้คลังตรวจ ระบบไม่แก้ Part Master เอง
- ผลกับแผนจริง 3 แผนที่ตั้งเอง (ข้อมูล 22/12/2026): PTM-261222-S-001 เท่าคลัง (เรียนแล้วใน v3.94) · PTM-261215-X-002 คลังจัด 20 Pallet ไม่ซ้อน (ใบหนึ่งสูง 139.4 cm) โปรแกรม 21 Pallet ซ้อน 3 · PTM-261224-S-001 คลังจัด 10 Pallet (Mix ใบเดียว 158 cm) โปรแกรม 11 Pallet ซ้อน 1 · 2 แผนหลังสูงเกินกฎ 130 cm จึงยังไม่นับเป็นแพ้ — v3.109 สอนกฎ 150 cm เมื่อไม่ต้องซ้อน
- skill `clc-layout-measure`: export แผนที่คลังจัดเองเป็น `manual.json` แล้วเทียบกับโปรแกรมทุกครั้งที่วัด · `compare.js` ถือว่าแย่ลงเมื่อแพ้แผนคลังมากขึ้น
- ไม่แก้การคำนวณ (`CLC_CALC_VERSION` เท่าเดิม) · ไม่มี migration · `tests/lessons3108.test.js`

### v3.107 · ผลจัด Pallet คงที่ ไม่ขึ้นกับความเร็วเครื่อง

- ปัญหา (พบตอนตรวจรวม 22/12/2026): Order เดียวกันจัดได้ผลไม่เท่ากันทุกครั้ง · ตัวรวมกลุ่ม Mix (`mixSizeGroups`) และตัวลองตัดเศษ Stack ×2 แบบหลายตัวพร้อมกัน (`fillRemainderOnOverflow`) หยุดค้นหาเมื่อครบ 1.2 / 1.5 **วินาที** · เครื่องช้าหรือกำลังยุ่งจึงลองได้น้อยกว่า → Order สุ่ม RND-21 ได้ 23 หรือ 24 ตำแหน่งจากข้อมูลเดียวกัน · จำลองเครื่องช้ามาก Order 9 ธ.ค. ได้ 21 แทน 20 ตำแหน่ง · ตัวเลขวัดก่อน/หลังของทุกเวอร์ชันก่อนหน้าจึงมีความคลาดเคลื่อนนี้ปนอยู่
- แก้: งบการค้นหาเป็น **จำนวนครั้ง** ไม่ใช่เวลา — `MIX_GROUP_WORK` = 400 แผน Pallet ต่อการรวมกลุ่ม (Order ที่วัดใช้มากสุด 18) · `REM_FILL_WORK` / จำนวนแถว = จำนวนชุดที่ลอง (แผนไม่เกิน 38 แถวลองครบทั้ง 31 ชุด) ไม่น้อยกว่า `REM_FILL_MIN` = 5 · ผลเหมือนกันทุกเครื่อง ทุกครั้ง
- `partFor` (ค้นหา Part Master) ผ่านดัชนีแทนไล่ 4,492 แถวทุกครั้ง — เดิมกินเวลาราว 1/4 ของการคำนวณ · คำตอบเหมือน `parts.find` (แถวแรกของ Model, ไม่สนตัวพิมพ์) · ดัชนีสร้างใหม่เมื่อรายการเปลี่ยน
- วัดก่อน/หลัง (`clc-layout-measure`, แผนจริง 22 + สุ่ม 40): แผนจริงไม่เปลี่ยนทั้ง 22 · ดีขึ้น 2 Order: RND-13 พื้นตู้ 21 → 20, Pallet 32 → 30 · RND-21 Pallet 39 → 38 · ไม่มี Order แย่ลง · ยอดครบทุก Model · รันซ้ำตอนเครื่องยุ่งได้ผลเหมือนเดิมทั้ง 62 Order · เวลาคำนวณรวม 146 → 79 วินาที (เร็วขึ้นราว 45 %)
- `CLC_CALC_VERSION` = 3.107.0: แผนที่คำนวณด้วยเวอร์ชันเก่าขึ้นเตือนให้กด "↻ Recalculate from Master"
- แก้ตัววัดใน skill `clc-layout-measure`: กฎ 130 cm ใช้กับ Pallet ที่ตั้งบนพื้น (Layer 1) · Mix ที่วางบนคู่ซ้อน (`topFree`) แยกไว้ใน `topOver130` เพราะกติกาให้สูงได้ถึงเพดานตู้ (เดิมนับรวม ทำให้รายงานผิดว่า RND-36 143.8 cm เป็นบั๊ก) · เพิ่มตรวจความสูงเกินเพดานตู้ (`tooHigh`) · ชั้น Mix เพิ่มไม่นับเป็นแย่ลงเมื่อ Order ประหยัดตำแหน่ง / Pallet · `--only` วัดเฉพาะบาง Order
- ไม่มี migration · `tests/determinism3107.test.js` (นาฬิกาจำลองกระโดด 10 วินาทีทุกครั้งที่อ่าน = เครื่องช้ามาก: ผลต้องเหมือนเดิมทุกแถว · บน v3.106 ได้ 21 ตำแหน่ง)

### v3.106 · Mix Pallet: ชั้นเต็มมากไว้ล่าง ชั้นพื้นที่น้อยไว้บนสุด + ชั้นละ Model เดียวเมื่อเต็มเท่ากัน

- ปัญหา (ภาพผู้ใช้ 22/12/2026): Mix Pallet ของ NVF-0349ZS07 (56.8 × 46.6) + NVF-0449ZS07 (68.6 × 39.4) ถูกจัดเป็นชั้นผสม 2 + 2 กล่อง (Zones) ล้นขอบ 5.2 + 3.6 cm เกือบทุกชั้น · สาเหตุ: การเลือกชั้นให้พื้นที่มากสุดมาก่อน กล่อง 0449 ใหญ่กว่า 2 % จึงชนะ Pinwheel ของ Model เดียวที่อยู่ในขอบ Pallet
- แก้: ชั้นเต็มที่จำนวนกล่องเท่ากันและพื้นที่ต่างกันไม่เกิน 3 % ของ Pallet (`MIX_AREA_TOL`) ถือว่าเต็มเท่ากัน → เลือกชั้นที่มี Model น้อยกว่า แล้วล้นขอบน้อยกว่า (ลำดับเดิมต่อจากนั้น)
- Pallet ในภาพ: ชั้นละ Model เดียว (0349 × 4 · 0349 × 4 · 0449 Pinwheel × 4 · 0449 Pinwheel × 4) สูง 123 cm เท่าเดิม · ล้นขอบรวม 31.6 → 7.2 cm · Pallet อีกใบ 0449 3 กล่องอยู่ชั้นบนด้วยกัน
- **เรียงชั้นตาม Layer Area Fill** (ผู้ใช้ 22/12/2026 17:34): ชั้นความสูงเดียวกัน ชั้นที่เต็มกว่าอยู่ล่างต่อกัน ชั้นที่พื้นที่น้อยอยู่บนสุด (ต่างไม่เกิน 1 % = เท่ากัน) · ชั้นกล่องสูงกว่ายังอยู่ล่าง และชั้นไม่เต็มยังอยู่บนสุดเหมือนเดิม · ภาพ: Mix Pallet 1 จาก 91.8 · 68.9 · 91.8 % → 91.8 · 91.8 · 68.9 % · Mix Pallet 2 จาก 79.9 · 79.9 · 85.9 % → 85.9 · 79.9 · 79.9 %
- เรียงหลังจัดชั้นเสร็จ (`mixFillOrder`) ส่วนการแบ่ง Mix ที่สูงเกินเป็นหลาย Pallet ยังใช้ลำดับเดิมของตัวจัด (`packStack`) · ลองเรียงในตัวจัดแล้ว Order 9 ธ.ค. เพิ่มจาก 41 เป็น 42 Pallet จึงไม่ใช้วิธีนั้น
- วัดก่อน/หลังรวมทั้ง 2 เรื่อง (`clc-layout-measure`, แผนจริง 22 + สุ่ม 40): เปลี่ยน 7 Order ไม่มี Order แย่ลง · พื้นตู้ / Pallet / น้ำหนักเท่าเดิมทุก Order · ยอดทุก Model ครบ · ไม่มี Mix Pallet เกิน 130 cm เพิ่ม · ชั้นที่ผสม Model 65 → 63 · ล้นขอบรวม 394.9 → 382.2 cm · ชั้นที่เต็มกว่าวางบนชั้นที่ว่างกว่า 3 → 0
- เพิ่มตัววัดใน skill `clc-layout-measure`: ชั้น Mix · ชั้นที่ผสม Model · ล้นขอบรวม · ชั้นเต็มกว่าวางบนชั้นที่ว่างกว่า · ไม่มี migration · `tests/mixpure3106.test.js`

### v3.105 · Shipment Order Record แบบ 3 ขั้นตามดีไซน์ใหม่

- หน้า Shipment Order Record (แผนจัดตู้) เป็น 3 ขั้นตามดีไซน์ที่อนุมัติ 22/12/2026: แถบ 1 ข้อมูลการส่ง → 2 รุ่นและจำนวน → 3 ตรวจผลจัดตู้ กดข้ามขั้นได้ · ขั้น 1 เห็นเฉพาะ Shipment Information พร้อมบอกช่องที่ยังไม่กรอก ปุ่ม ถัดไป · ขั้น 2 เฉพาะ Shipment Model Input (วางจาก Excel ได้เหมือนเดิม) ปุ่ม คำนวณจัดตู้ · ขั้น 3 ตัวเลข 4 ช่อง (ตู้ · Pallet · พื้นตู้ · น้ำหนักรวม) และรายการตรวจ (พื้นตู้พอ / เกิน, เพดาน + น้ำหนักตู้, ข้อมูลครบบันทึกได้ ใช้ข้อความเดียวกับ savePlan) แล้ว Container Summary คู่กับรูปจำลอง ตามด้วยตาราง Pallet Allocation ปุ่ม บันทึกแผน · แผนใหม่เริ่มขั้น 1 เปิดแผนเดิมไปขั้น 3 · ปุ่ม "แสดงทั้งหมดในหน้าเดียว" กลับไปหน้ายาวแบบเดิม (จำไว้ในเครื่อง) · เปลี่ยนแค่การแสดงการ์ด ช่อง ปุ่ม การคำนวณ สิทธิ์ และการบันทึกเหมือนเดิม ไม่มี migration · `tests/sorwiz3105.test.js`

### v3.104 · แก้หัวข้อใน Plan Detail ถูกบีบจนขาดครึ่ง (ตรวจ Dimension / จองเรือ)

- Plan Detail ที่เปิดจากหน้า ตรวจ Dimension / จองเรือ · ยืนยันวันส่ง: กล่องถูกจัดเป็น flex แนวตั้งในหน้าต่างที่สูงไม่เกิน 90% ของจอ ทำให้แต่ละส่วนถูกบีบ หัวข้อขาดครึ่ง (ภาพจากผู้ใช้ 22/12/2026) · แก้ให้ทุกส่วนคงความสูงเต็มแล้วเลื่อนดูแทน
- วัดใน Chrome กับแผน PTM-270108-S-001: ก่อนแก้การ์ดสูง 46–109 px (เนื้อหาจริง 224–676 px) · หลังแก้ = ความสูงเต็ม · ไม่มี migration · ผลคำนวณไม่เปลี่ยน · `tests/pdsquash3102.test.js`

### v3.103 · หน้าเตรียมของ · โหลดตู้ตามดีไซน์ใหม่

- หน้าเตรียมของ · โหลดตู้ (ขั้น 4-5) ตามดีไซน์ที่อนุมัติ 22/12/2026: กล่อง Booking เปิดมาเป็นแถบ 5 ขั้น "ตอนนี้: ขั้น 4 / 5" แล้ว 2 การ์ด · 4 เตรียมของ: รายการ Pallet ให้ติ๊ก (Stack ทั้งคู่ · Pallet รุ่นเดียวกันติดกัน · Mix) แถบความคืบหน้า "x จาก y พร้อมแล้ว" ปุ่ม ของไม่พอ / เตรียมครบ · 5 โหลดตู้ · ปิดงาน: เลขตู้ (ตรวจ ISO 6346 ระหว่างพิมพ์) เลขซีล รถ เวลา รูปถ่าย ปุ่ม ปิดงาน · ส่งแล้ว · ขั้น 2-3 (Dimension, จองเรือ) และ Slide / Cancel พับไว้ เปิดเองเมื่อยังไม่เสร็จ / ยกเลิกแล้ว · ปุ่มเรียก savePrep / saveBooking ตัวเดิม ด่าน G5 / G6 สิทธิ์ และข้อมูลที่บันทึกเหมือนเดิม · การติ๊กรายการ Pallet จำไว้ในเครื่องนี้เท่านั้น (`localStorage clcPrepChk`) เพราะการเก็บลงฐานข้อมูลต้องมี migration · ไม่แตะการคำนวณ ไม่มี migration · `tests/booking3103.test.js`

### v3.101 · หน้าจองเรือ · ยืนยันวันส่งตามดีไซน์ใหม่

- หน้าจองเรือ · ยืนยันวันส่ง (ขั้น 3) ตามดีไซน์ที่อนุมัติ 22/12/2026: เปิด Plan Detail จากหน้า Logistics · Schedule (หรือปุ่ม "ยืนยันวันส่ง" ในงานของฉัน) จะเห็น ตัวเลขตู้ 4 ช่อง → กล่องขั้น 3: 1. ส่งคำขอจองถึง Forwarder (✉ สร้างข้อความจอง) · 2. ใส่ผลการจอง (ETD PTM Date/Time, Carrier, Booking No., Invoice No., Ref No.) → ปุ่ม ยืนยันวันส่ง ปุ่มเดียว · ใช้ draft และ fwdCommit ตัวเดียวกับตาราง (schedSave อ่านจากกล่องนี้แทนแถวในตาราง) ด่าน G4 จึงเหมือนเดิม · ผู้ไม่มีสิทธิ์เห็นแบบอ่านอย่างเดียว · เปิดจากหน้าอื่น Plan Detail เหมือนเดิม · ไม่แตะการคำนวณ ไม่มี migration · `tests/sched3101.test.js` (ปรับ `dimcheck398`, `mywork397`)

### v3.100 · หน้ารายการ Shipment ตามดีไซน์ใหม่

- หน้า Shipment (เมนู ทั้งหมด) ตามดีไซน์ที่อนุมัติ 22/12/2026: เปิดมาเป็นรายการ Shipment · แท็บตามขั้นพร้อมจำนวน (ทั้งหมดที่ยังไม่ส่ง · 2 รอตรวจ Dimension · 3 รอยืนยันวันส่ง · 4 รอเตรียมของ · 5 รอโหลดตู้ · ส่งแล้ว · ยกเลิก) · ช่องค้นหา Plan ID / ปลายทาง / เลขตู้ / Model · ตาราง Plan ID · ปลายทาง · ตู้ · วันส่ง · แถบ 5 ขั้น · ตอนนี้อยู่ที่ (ขั้น + ฝ่าย) · สถานะ (Andon แดง/เหลือง · ตรงเวลา/ส่งช้า · ยกเลิก) · กด Plan ID เปิด Plan Detail · Delivery Board เดิมอยู่ที่ปุ่ม "กระดานรายวัน" ครบทุกอย่าง เครื่องจำว่าเลือกมุมมองไหน · ไม่แตะการคำนวณ ด่านตรวจ และข้อมูล ไม่มี migration · `tests/shiplist399.test.js`

### v3.99 · Mix Pallet Tag 2 ใบต่อ A4 (+ ใน Print Slip & Sketch)

- ปุ่ม **🏷 Mix Pallet Tag** ในหน้า Shipment Order Record และ Plan Detail (แสดงเฉพาะแผนที่มี Mix Pallet) · ทำ Tag **เฉพาะ Mix Pallet** (ผู้ใช้กำหนด 22/12/2026) · ใบละ 210 × 148.5 mm (ครึ่ง A4) · 2 ใบต่อ A4 แนวตั้ง ตัดตามเส้นประ
- แบบทางการ: หัวโลโก้ Pioneer + เส้นแดง · แถบเหลือง **MIX PALLET n · จำนวน Model** · แต่ละ Model ตัวใหญ่ + คำอธิบายบรรทัดเล็ก + จำนวน (PCS) ตัวใหญ่ · ขนาดตัวอักษรปรับตามจำนวน Model และความยาวชื่อ · ไม่มีรายละเอียดแผน / น้ำหนัก / ช่องเซ็น
- **2 Tag ต่อ 1 Mix Pallet** (ผู้ใช้กำหนด 22/12/2026) = 1 A4 ต่อ Mix Pallet · **รวมอยู่ใน ▤ Print Slip & Sketch** ต่อท้าย Slip + Sketch เป็นหน้า A4 แนวตั้ง (หน้า Slip / Sketch เดิมไม่เปลี่ยน ตรวจกับแผนจริงแล้ว)
- แผนที่ไม่มี Mix Pallet: แจ้งว่าไม่มี · แผนที่ยังไม่บันทึกพิมพ์ติด DRAFT
- แผนจริง PTM-261210-X-001: 4 Mix Pallet = 8 Tag (4 หน้า) · Print Slip & Sketch 4 → 8 หน้า · ยอดทุก Model ในแผนตรงกับ Allocation
- ไม่มี migration · ผลคำนวณไม่เปลี่ยน · `tests/label395.test.js`

### v3.98 · หน้าตรวจ Dimension ตามดีไซน์ใหม่

- หน้าตรวจ Dimension ตามดีไซน์ที่อนุมัติ 22/12/2026: เปิด Plan Detail จากหน้า WH FG · Dimension (หรือปุ่ม "ตรวจ Dimension" ในงานของฉัน) จะเรียงเป็น ตัวเลขตู้ 4 ช่อง (ตู้ · Pallet · พื้นตู้ · น้ำหนักรวม) → Pallet Allocation Detail (ตารางเดิม Model · Skid No. · Qty) → รูปจำลองตู้ (เปิดมุมมองจากด้านบน) → ผลการตรวจ: ปุ่ม ตรงแผน · อนุมัติ / ไม่ตรง · ส่งกลับแก้ (ใช้ dimCommit ตัวเดียวกับช่องเลือกในตาราง NG ยังถามเหตุผลตามด่าน G3 เหมือนเดิม) · ผู้ที่ไม่มีสิทธิ์เห็นผลแต่ไม่มีปุ่ม · เปิดจากหน้าอื่น Plan Detail เหมือนเดิม · เอาหัวข้อเก่าซ้ำของหน้างานของฉันออก · ไม่แตะการคำนวณ ไม่เปลี่ยนกฎด่านตรวจ ไม่มี migration · `tests/dimcheck398.test.js`

### v3.97 · หน้างานของฉันตามดีไซน์ใหม่

- หน้าแรก "งานของฉัน" ตามดีไซน์ที่อนุมัติ 22/12/2026: หัวข้อ งานของคุณวันนี้ + จำนวนงานที่รอ · Andon วันนี้ย่อไว้มุมขวา · ปุ่มเลือกดูทีละขั้น (2 ตรวจ Dimension · 3 จองเรือ · ยืนยันวันส่ง · 4 เตรียมของ · 5 โหลดตู้ · ปิดงาน) พร้อมจำนวน · งานแบ่ง 2 ส่วน: ต้องทำก่อน (Andon แดง หรือถึงกำหนดวันนี้/เลยแล้ว) และงานถัดไป · แต่ละงานบอก Plan ID · ปลายทาง · ตู้ · จำนวน Pallet · ขั้น · กำหนดส่ง · แถบ 5 ขั้น และมีปุ่มหลักปุ่มเดียวตามขั้น (ตรวจ Dimension / ยืนยันวันส่ง → เปิดหน้านั้นกรองเฉพาะแผนนั้น · เตรียมของ / โหลดตู้ → เปิด Delivery Booking ของแผนนั้น) · รายการงานยังมาจาก myWorkLists เหมือนเดิม ไม่แตะการคำนวณ ด่านตรวจ และข้อมูล ไม่มี migration · `tests/mywork397.test.js` (ปรับ `mywork386` ตามหน้าใหม่)

### v3.96 · ธีมใหม่ + เมนูแถบซ้ายตาม 5 ขั้น ซ่อน/แสดงได้

- ขั้นแรกของโครงหน้าจอใหม่แบบทีละขั้น (Stefan อนุมัติ 22/12/2026): เมนูแถบซ้ายจัดตาม 5 ขั้นของ Shipment · งานของฉัน → Shipment (ทั้งหมด, 1 แผนจัดตู้, 2 ตรวจ Dimension, 3 จองเรือ · ยืนยันวันส่ง, 4-5 เตรียมของ · โหลดตู้, ส่งแล้ว) → จอคลัง · รายงาน → ข้อมูลหลัก · ชื่อหน้าเดิมอยู่ใต้แต่ละขั้น กดแล้วยังไปหน้าเดิมทุกหน้า · ตัวเลขข้างขั้น = งานที่รอ (รายการเดียวกับงานของฉัน) · วงแดง = ขั้นที่ผู้ใช้มีสิทธิ์ทำ · ปุ่ม ＋ Shipment ใหม่ เฉพาะผู้มีสิทธิ์สร้าง · ปุ่ม ☰ ซ่อน/แสดงเมนู จำค่าไว้ในเครื่อง · ธีมใหม่ (พื้นเทาอ่อน การ์ดขาว แดง Pioneer เฉพาะปุ่มหลักและเมนูที่เลือก) · ไม่แตะการคำนวณ ด่านตรวจ และข้อมูล ไม่มี migration · `tests/menu396.test.js` (ปรับ `nav320`, `sidebar344` ตามเมนูใหม่)

### v3.95 · แก้ยอด Net รวมใน Plan Detail ที่ขึ้น 0

- หน้า Plan Detail (WH FG · Dimension) แถว TOTAL ของ Pallet Allocation Detail แสดงยอด Net kg รวมเป็น 0 ทุกแผน เพราะไม่ได้ส่งยอด Net เข้าไป · แก้แล้ว ยอดเท่ากับผลรวม Net ทุกแถว (ตัวอย่างเทสต์: ก่อน 0 · หลัง 3,342 kg) · ไม่แตะการคำนวณ ไม่มี migration · `tests/pdnet395.test.js`

### v3.94 · เติมเศษ Stack ×2 เข้า Mix เล็กให้เต็ม (ลด Pallet)

- จาก Stefan 22/12/2026 (แผน PTM-261222-S-001): กล่องส่วนบนของเศษ Stack ×2 (2 ใบใน 1 ตำแหน่ง) ย้ายไปเติม Mix / Pallet เศษ ที่กล่องขนาดเดียวกันเมื่อช่วยลด Pallet ได้ เศษนั้นเหลือเป็น Pallet เต็ม 1 ใบ · ทำทั้งตอนพื้นตู้พอและไม่พอ · ใช้เฉพาะเมื่อลด Pallet จริง ไม่ใช้พื้นเพิ่ม ไม่เกินตู้ ทุก Mix ไม่เกิน 130 cm และ Mix นั้นต้องมีกล่องขนาดเดียวกันอยู่แล้ว (W × D ต่างไม่เกิน 1 cm) · สถานะพื้นตู้บอกว่าย้ายอะไร · `CLC_CALC_VERSION` 3.94.0 · วัดผล 20 Order จริง + 40 สุ่ม: แย่ลง 0 · ลด Pallet 2 Order (PTM-261222-S-001 39 → 38, PTM-261210-X-001 33 → 31) พื้นตู้เท่าเดิม · ไม่มี migration · `tests/fillmix394.test.js`

### v3.93 · ซ้อน Pallet ได้เกิน 2 ชั้น + วางซ้าย/ขวาเป็นคู่ทุกแถว

- กติกาการซ้อนจาก Stefan (22/12/2026): ไม่จำกัดแบบ Pallet · ห้ามสูงเกินเพดานตู้ · Pallet หนักอยู่ล่าง · ยังไม่จำกัดน้ำหนักที่วางทับ · ซ้อนได้เกิน 2 ชั้น (ส่วนใหญ่ 2 ชั้น) · วางซ้าย/ขวาเป็นคู่ทุกแถว (ไม่ต้องสูงเท่ากัน) · ชั้นที่ 3 ใช้เฉพาะเมื่อซ้อน 2 ชั้นแล้วพื้นตู้ยังไม่พอ โดยใช้กอง 3 ชั้นน้อยที่สุด · Pallet ที่มีของวางทับยังต้องผิวหน้าเรียบและสูง ≤ 130 cm · จำนวนตำแหน่งพื้นเป็นเลขคี่ → เอาชั้นบนลงพื้นถ้าพื้นยังว่าง ไม่งั้นซ้อน Pallet เดี่ยว 1 ใบ (Pallet เศษ / เบาสุดก่อน) ให้เป็นเลขคู่ ถ้าทำไม่ได้แถวท้ายยังเดี่ยวพร้อมคำเตือนเดิม · แสดงชั้นที่ 3 ใน 3D / Sketch / ตารางซ้อน / สถานะพื้นตู้ / Slip / Booking · `CLC_CALC_VERSION` 3.93.0 · วัดผล 19 Order จริง + 40 สุ่ม: แย่ลง 0 · เปลี่ยน 16 (พื้นตู้ลด 1 ตำแหน่งจากกติกาซ้าย/ขวา รวม Order จริง 1 ใบ PTM-261204-X-001 19 → 18) · ไม่มี migration · `tests/tier393.test.js`

### v3.92 · แยกส่วนเกินไปตู้ใหม่ (เลือก Model เอง)

- เมื่อ Pallet เกินพื้นตู้ มีปุ่ม "✂ แยกส่วนเกินไปตู้ใหม่" ใต้สถานะพื้นตู้ · ผู้ใช้ติ๊ก Model และใส่จำนวนที่จะย้ายเอง (ย้ายทุก Model ทั้งหมดไม่ได้ · จำนวนต้องเป็นจำนวนเต็ม 1 ถึง Qty ในแผน) · แผนนี้คำนวณ Pallet ใหม่ทันทีและแสดงพื้นตู้ก่อน → หลัง · "ยกเลิกการแยก" คืนค่าเดิม · บันทึกแผนนี้แล้วกด "▶ เปิดแผนส่วนที่แยก" ได้แผนใหม่ที่มี Model ที่ย้าย ชนิดตู้ / Request Date / ปลายทางเดิม และ Remark "แยกจาก …" · ไม่เปลี่ยนการคำนวณ ไม่มี migration · `tests/split392.test.js`

### v3.91 · Rule table: กฎความสูงและน้ำหนักจากฐานข้อมูล

- **กฎ 8 ค่า** (ความสูง Mix สูงสุด 130 · เป้า 125 · ฐาน 13 · ยื่นปกติ 6 · ยื่นกว้าง 12 cm · Pallet เปล่า 7 kg · กล่องใกล้กัน 3 cm / 8%) อ่านจากตาราง `rule_params` หลังเข้าสู่ระบบ (Roadmap 2.7 · PQ-05 · BL-12) · อ่านไม่ได้ใช้ค่าในโปรแกรมเหมือนเดิม · ค่าที่ผิดช่วงไม่ถูกใช้และแสดงเตือน
- **ค่าเริ่มต้นในตาราง = ค่าในโปรแกรมทุกตัว** ผลคำนวณไม่เปลี่ยน (`CLC_CALC_VERSION` คงเดิม) · ทุกแผนที่บันทึกเก็บ `ruleStamp` (ค่ากฎที่ใช้ตอนคำนวณ)
- **หน้า Users มีตาราง "⚙ กฎการคำนวณ"** แสดงค่า หน่วย version และที่มา · แก้ค่าในแอปไม่ได้ (ตารางอ่านอย่างเดียวผ่าน API) · เปลี่ยนค่าได้ด้วย migration หลังวัดก่อน / หลังกับ Order จริง + สุ่ม 40 ชุด (`clc-layout-measure`) เท่านั้น
- **migration `20261221_rule_params.sql`** (ใช้กับ production แล้ว 21/12/2026 หลังลอง rollback ผ่าน: 8 แถว ค่าตรงกับโปรแกรม · admin อ่านได้ · แก้ไม่ได้ · anon อ่านไม่ได้) · ย้อนกลับ: `20261221_rule_params_rollback.sql` · ผู้ใช้อนุญาตแก้ schema 21/12/2026 · `tests/rules391.test.js`

### v3.90 · ถังขยะ: ลบแผนแล้วกู้คืนได้ (Soft delete)

- **ลบแผน = ย้ายไปถังขยะ** (Roadmap 2.8 · DS-09): แผนและรูปถ่ายตู้ยังอยู่ในฐานข้อมูล แต่ซ่อนจากทุกหน้า · ปุ่ม "เลิกทำ" ขึ้นทันทีหลังลบ
- **Loading History → 🗑 ถังขยะ**: รายการแผนที่ลบ (ลบเมื่อ / โดยใคร / จำนวน Model / รูป) · "กู้คืน" ได้ทั้งคนที่มีสิทธิ์ `plans.delete` และเจ้าของแผนที่มี `plans.delete_own` · "ลบถาวร" เฉพาะ `plans.delete` (ลบรูปใน R2 แล้วลบแผนแบบเดิม กู้คืนไม่ได้)
- ประวัติใน `shipment_events`: เพิ่มชนิด `trash` และ `restore`
- **migration `20261221_plan_trash.sql`** (ใช้กับ production แล้ว 21/12/2026 หลังลอง rollback ผ่าน: ลบแล้วเหลือ 18 / 19 แผน · ถังขยะแสดง 1 · กู้คืนกลับเป็น 19 · สถานะแผนไม่เปลี่ยน · event `trash,restore`) · ย้อนกลับ: `20261221_plan_trash_rollback.sql` (กู้คืนหรือลบถาวรแผนในถังขยะให้หมดก่อน)
- ผู้ใช้อนุญาตแก้ schema 21/12/2026 · ไม่เปลี่ยนการคำนวณ · `tests/trash390.test.js` · ปรับ `tests/auth.test.js` (ลบ = `plan_trash` แทน DELETE)

### v3.89 · Banner แทน alert

- **ข้อความแจ้งเตือนทุกจุดของแอป (alert 55 จุดใน `index.html` + 19 จุดใน `supabase.js`) ขึ้นเป็น Banner ด้านบนจอ** แทนหน้าต่าง pop-up ที่หยุดหน้าเว็บ (Roadmap 2.10 · UX-01)
- Banner อยู่จนกว่าจะปิด (✕ หรือ Esc) เพื่ออ่านข้อความยาวได้ · ขึ้นบรรทัดตามข้อความเดิม · แสดงพร้อมกันได้ 3 อัน อันใหม่อยู่บน · ใช้ `role="alert"` ให้โปรแกรมอ่านหน้าจอ
- คำถามยืนยัน (confirm) เหมือนเดิม ยังต้องตอบก่อนไปต่อ · หน้าพิมพ์ใช้ alert ของตัวเองเหมือนเดิม
- ปุ่ม "แยกส่วนเกินไปตู้ใหม่" (2.9) ยังไม่ทำในเวอร์ชันนี้ เพราะต้องตัดสินว่าจะย้าย Model ไหนและต้องวัดก่อน/หลังกับ Order จริงตามกฎงาน Logic จัดวาง
- ไม่มี migration · ไม่เปลี่ยนการคำนวณ · `tests/banner389.test.js`

### v3.88 · ด่าน G6 Delivered Complete: เลขตู้ ISO 6346 + รูปถ่ายตู้ครบ

- **ด่าน G6 ตอนกด Save · Delivered Complete** (Roadmap 2.6) ใช้สวิตช์เดียวกับ G3-G5: เตือนและเก็บประวัติใน `gateLog` ถึง 03/01/2027 · บันทึกไม่ได้ตั้งแต่ 04/01/2027
- **ตู้เต็ม (20FT / 40HC / 45)**: Container No. ต้องเป็นรูปแบบ ISO 6346 (ตัวอักษร 3 ตัว + U / J / Z / R + ตัวเลข 7 ตัว) และหลักสุดท้ายต้องตรงเลขตรวจสอบ ถ้าพิมพ์ผิดระบบบอกเลขที่ควรเป็น เช่น CSQU3054384 → "ควรเป็น 3" · Air / DHL / LCL ไม่ตรวจเลขตู้ (เดิมทุกแผนขึ้นเตือนรูปแบบ 4+7 หลังบันทึก ซึ่งเตือนผิดกับ Air)
- **Customer ต้องการรูป**: ต้องมีรูปถ่ายตู้ครบ 5 รูปก่อน Delivered Complete (ตรวจเมื่อโหลดรายการรูปได้ ถ้าออฟไลน์ไม่ตรวจ)
- เลขตู้ซ้ำกับแผนอื่นยังเป็นข้อสังเกตหลังบันทึกเหมือนเดิม (แผน Combine ใช้ตู้เดียวกันได้)
- ข้อมูลจริง 21/12/2026: มีแผน Delivered Complete 1 แผน (Air) จึงไม่มีแผนเดิมที่ติดด่านนี้ · ไม่มี migration · ไม่เปลี่ยนการคำนวณ · `tests/gate388.test.js`

### v3.87 · หน้าสุขภาพข้อมูล Part Master + Import AS400 แสดงค่าที่ต่างจากระบบ

- **หน้า Part Master มีปุ่ม "🩺 สุขภาพข้อมูล"** (Roadmap 2.13 · ดูอย่างเดียว): ตรวจทุก Model 11 ข้อ ได้แก่ ไม่พร้อมคำนวณ · รหัสซ้ำที่ต่างแค่ `/` หรือเว้นวรรค · ค่า 99 แทนค่าจริง · ด้านต่ำกว่า 5 cm · ด้านเกิน 300 cm · Qty/Pallet ไม่ลงตัวกับ Qty/Carton · Net มากกว่า Gross · Net Weight/Pallet ไม่ตรงกับ Net/PC · Gross/Pallet ไม่ตรงกับจำนวนกล่อง × Gross/Carton · CBM ไม่ตรงกับขนาด · Pallet H ไม่ลงตัวกับชั้นกล่อง (คลาดเกิน 3 cm ทั้งแบบรวมและไม่รวมฐาน 13 cm) · Model ที่แผนใช้อยู่ขึ้นก่อนพร้อมป้าย "ใช้ในแผน" · กดปุ่มตามข้อเพื่อกรอง · ติ๊ก "เฉพาะที่แผนใช้" · Export CSV · ปุ่ม Edit เปิดหน้าแก้ Part ปกติ (ต้องมีสิทธิ์ `parts.edit`) ระบบไม่แก้ค่าให้เอง
- **ข้อมูลจริง 21/12/2026**: ตรวจ 4,492 Model · น่าสงสัย 891 Model · แผนใช้อยู่ 15 Model · Pallet H ไม่ลงตัวกับชั้นกล่อง 653 · ไม่พร้อมคำนวณ 128 · Net มากกว่า Gross 55 · ขนาด 1×1×1 cm 29 · Qty ไม่ลงตัว 28 · CBM ไม่ตรง 26 · Net Weight/Pallet ไม่ตรง 15 · รหัสซ้ำ 8 · ค่า 99 6 · Gross/Pallet ไม่ตรง 3
- **Import AS400**: Model ที่มีในระบบแล้วยังไม่ถูกแก้เหมือนเดิม แต่หน้า Preview มีกล่อง "ต่างจาก AS400 N Model" แสดงช่องที่ค่าในไฟล์ต่างจากระบบ (ระบบ → AS400) ให้คนตรวจแล้วแก้ทีละ Model · ช่องว่างหรือ 0 ในไฟล์ไม่นับว่าต่าง
- ไม่มี migration · ไม่เปลี่ยนการคำนวณ · เลื่อน Master Health (เดิมวางไว้ v3.88) ขึ้นมาก่อน Banner / ISO 6346 เพราะข้อมูล Part Master กระทบน้ำหนักบนเอกสาร · `tests/masterhealth387.test.js`

### v3.86 · หน้า "งานของฉัน" ตามสิทธิ์ขั้นตอน + Andon จอคลัง (Roadmap 2.2 / 2.3 / 2.11)

- **หน้าแรก = "งานของฉัน"**: แสดงงานที่รอผู้ใช้ตามสิทธิ์ขั้นตอนของ v3.85 · warehouse: รอยืนยัน Dimension · รอเตรียมของ (ส่งภายใน 3 วัน, "ของไม่พอ" ขึ้นก่อน) · รอ Delivered Complete · logistics: รอ Confirm Schedule ("ต้องยืนยันใหม่" ขึ้นก่อน) · admin เห็นทุกขั้น · viewer ดูอย่างเดียว · บนสุดมี Andon ย่อ + รายการ 🔴 ต้องจัดการด่วน · ปุ่ม "เปิด" ไปที่ Delivery Booking ของแผนนั้น
- **หน้า Andon (จอคลัง)** เปิดเป็นหน้าเดียวได้ (`?page=andon`) + ปุ่มเต็มจอ · เที่ยวส่งวันนี้ + งานค้างจากวันก่อน · ไฟ 4 สี: 🔴 Delay / ของไม่พอ / ต้องยืนยัน Schedule ใหม่ / Dimension ยังไม่ยืนยันเมื่อเหลือ ≤ 24 ชม. · 🟡 เหลือ ≤ 2 ชม. ยังไม่เตรียมครบ / Slide รอวันใหม่ · 🟢 ตามแผน · ⚫ สำเร็จ / Cancel · สีแดงขึ้นก่อน · อัปเดตเองทุก 1 นาทีเฉพาะตอนเปิดหน้านี้
- ข้อมูลจริง ณ 21/12/2026: Andon วันนี้ 0 เที่ยว (ยังไม่มีแผนที่ยืนยัน ETD วันนี้) · warehouse รอ Dimension 14 แผน · logistics รอ Confirm Schedule 18 แผน
- ไม่มี migration · ผลคำนวณ Load Plan ไม่เปลี่ยน · `tests/mywork386.test.js`

### v3.85 · สิทธิ์ตามขั้น + รหัสเหตุผล Slide / Cancel / NG / ของไม่พอ + Pareto (Roadmap 2.4 + 2.5)

- **ใครทำขั้นไหน** (ผู้ใช้ยืนยัน 21/12/2026): ขั้น 2 Dimension = warehouse (WH FG) · ขั้น 3 Confirm Schedule = logistics · ขั้น 4 เตรียมของ + ขั้น 5 Delivered = warehouse · Slide / Cancel = ทั้งสอง · admin ทุกขั้น · สิทธิ์ใหม่ `step.dim`, `step.sched`, `step.prep`, `step.deliver` ปรับรายคนได้ในหน้า Users (แถว "ขั้นตอน Shipment")
- **เปลี่ยนผ่าน:** ถึง 03/01/2027 ทำขั้นที่ไม่ใช่หน้าที่ → ถาม + เก็บใน `gateLog` (ด่าน "สิทธิ์ตามขั้น") · ตั้งแต่ 04/01/2027 แอปปิดปุ่ม และฐานข้อมูลปฏิเสธ (trigger `shipment_plans_step_guard`)
- **รหัสเหตุผล (2.5):** Slide / Cancel เลือกรหัสในหน้า Booking (+ รายละเอียด) · Dimension NG และ "ของไม่พอ" เลือกรหัสในหน้าต่างเหตุผล (เลือก "อื่น ๆ" ต้องพิมพ์รายละเอียด) · ช่วงเตือนกด "ข้ามไปก่อน" ได้ (เก็บประวัติ) · รายการรหัสแก้ได้ที่ Destination-Port & Options (หมวด Reason Slide / Cancel / NG / Short)
- **Pareto เหตุผล** ใน Management Overview: 4 กล่อง Slide · Cancel · Dimension NG · ของไม่พอ ตามปีที่เลือก + % สะสม · เหตุผลก่อน v3.85 นับเป็น "ไม่มีรหัส"
- **แก้ช่องโหว่ v3.84:** ผู้ใช้ที่มีแค่สิทธิ์ Slide / Cancel (logistics) บันทึก `gateLog` / `prepShort` ขึ้น Cloud ได้แล้ว (`plan_delivery_update`)
- migration `20261221_step_perms_reasons.sql` (+ rollback) · Edge Function `users` รับ 19 สิทธิ์ · `tests/steps385.test.js` · ผลคำนวณ Load Plan ไม่เปลี่ยน

### v3.84 · ด่าน G3-G5 ตอนเปลี่ยนขั้น (เตือน 2 สัปดาห์ แล้ว Block)

- **ช่วงเตือนถึง 03/01/2027** (`GATE_BLOCK_FROM = 2027-01-04`): ไม่ผ่านด่าน → ถามว่าบันทึกต่อไหม ถ้าบันทึกต่อจะเก็บประวัติไว้ใน `payload.gateLog` (ด่าน · ข้อความ · เวลา) · **ตั้งแต่ 04/01/2027 บันทึกไม่ได้** จนกว่าจะแก้ครบ
- **G3 Dimension:** เลือก NG ต้องพิมพ์เหตุผล (เก็บใน `dimApproval.reason` · ฐานข้อมูลบันทึกเป็นเหตุการณ์ `dim_ng` พร้อมเหตุผล) · OK ไม่ถาม
- **G4 Confirm Schedule** (ตรวจเมื่อรอบนั้นมี ETD PTM Date): ต้องยืนยัน Dimension แล้ว (OK หรือ NG → Approve) · ETD ที่กรอกใหม่/เปลี่ยนต้องไม่ใช่วันที่ผ่านมาแล้ว · ไม่ก่อน Request Date · ต้องมี Carrier Name และ Booking No. · รอบที่ยังรอ Forwarder (ไม่มีวันที่) ไม่ตรวจ
- **G5 Preparation:** "เตรียมครบ" ต้องผ่านขั้น 2 (Dimension) และ 3 (Schedule ยืนยัน) · "ของไม่พอ" ต้องพิมพ์เหตุผล (`prepShort.reason`) แล้ว Slide / Cancel ตามจริง · การเช็คครบทุก Pallet ด้วย QR อยู่ Phase 3
- บันทึกขึ้น Cloud ไม่สำเร็จ → ย้อนทั้งค่าและประวัติด่านกลับ
- ข้อมูลจริง ณ 21/12/2026: แผนที่ยังเปิด 18 แผน · ยังไม่ยืนยัน Dimension 14 แผน (จะเจอคำเตือน G4 / G5 เมื่อยืนยัน Schedule หรือเตรียมของ) · NG ที่ไม่มีเหตุผล 1 แผน (แผนเดิมไม่ถูกบังคับย้อนหลัง)
- ไม่มี migration · ผลคำนวณ Load Plan ไม่เปลี่ยน · `tests/gates384.test.js`

### v3.83 · สถานะ Shipment เดียว 5 ขั้น + ประวัติ `shipment_events` (Roadmap 2.11 + 2.1)

- **สถานะเดียวต่อแผน** (ผู้ใช้ยืนยัน 21/12/2026): 1 บันทึกแผนแล้ว → 2 Dimension อนุมัติ → 3 Schedule ยืนยัน → 4 เตรียมของครบ → 5 ส่งแล้ว / Cancel · คอลัมน์ `status` ที่ฐานข้อมูลคิดให้เองทุกครั้งที่บันทึก (`clc_plan_status`) จากข้อมูลที่แผนมีอยู่แล้ว (Dimension, ETD ยืนยัน, Prep, Booking 8 ช่อง, Cancel) · แอปคิดแบบเดียวกัน (`shipStatus()`) · ตรวจกับแผนจริง 19 แผนแล้วตรงกันทุกแผน
- **`shipment_events`** ประวัติแบบเพิ่มได้อย่างเดียว เขียนโดย trigger เท่านั้น: สร้าง / เปลี่ยนสถานะ / Cancel + เหตุผล / Re-open + เหตุผล / Slide + เหตุผล / Dimension NG / แก้ Load Plan / ลบแผน · ผู้ใช้อ่านได้ แก้ / ลบไม่ได้
- **Plan Detail:** แถบสถานะ 5 ขั้น + ประวัติ (admin เห็นอีเมลผู้ทำ)
- ยังไม่ Block ข้ามขั้น (ด่าน G3-G5 อยู่ใน v3.84)
- migration `20261221_shipment_status.sql` (+ rollback) · `tests/shipstatus383.test.js`
- ข้อมูล: แก้ขนาด 4 Model ลำโพงที่กรอกเป็น mm (`supabase/data/20261221_ts_dims_mm_to_cm.sql`)

### v3.81 · Phase 2 เริ่ม: คอลัมน์ ETD จริง + เวอร์ชันสูตรคำนวณในแผน (Roadmap 2.14, 2.15)

- เลขเวอร์ชันข้ามจาก 3.76 เป็น 3.81 ตามแผน `docs/audit/06_roadmap_setup_plan.md` (3.77-3.80 ของ Phase 1 รวมอยู่ใน 3.76 แล้ว)
- **คอลัมน์ `etd` / `delivery_time` เป็น ETD PTM จริง:** trigger `clc_plan_sync_etd` (migration `20261221_plan_etd_sync.sql`) เขียนจาก Forwarder รอบแรกที่ Logistics ยืนยันทุกครั้งที่บันทึก ไม่ว่าจะบันทึกทั้งแผนหรือผ่าน `plan_delivery_update` · กฎเดียวกับ `fwdBase()` (Slide ก่อนใช้ Forwarder = ไม่ใช้) · เติมแผนเดิมครั้งเดียวโดยไม่เปลี่ยน `updated_at`
- **`payload` ไม่เก็บข้อมูลซ้ำกับคอลัมน์แล้ว** (models, allocations, summary, ข้อมูล Shipment) · เก็บเฉพาะ Booking, Slide, Cancel, cancelLog, Prep, photoReq, Forwarder, Dimension, calcVersion และค่าตั้งของหน้าคำนวณ (manualStack, manualLayout, loadingType, cartonMaxLayers) · `fromPlan()` รวมกลับเหมือนเดิม · แผนเดิมไม่ต้องแก้
- **`calcVersion`:** ทุกแผนที่บันทึกเก็บเวอร์ชันเครื่องคำนวณ · เปิดแผนที่คำนวณด้วยเวอร์ชันเก่าจะมีข้อความให้กด ↻ Recalculate from Master แล้ว Save
- `tests/etdcalc381.test.js`

### v3.76 · Phase 1 ของ Audit Roadmap: Poka-Yoke และความถูกต้อง (`docs/audit/06_roadmap_setup_plan.md`)

- **Part Master gate:** Add Model / Paste import / Save Plan ไม่รับ Model ที่ข้อมูลใช้คำนวณไม่ได้ (Qty/Carton, Qty/Pallet, Carton W×D×H, Pallet H > 13 cm และ ≤ 269 cm, Gross Weight) · ข้อมูลที่ควรตรวจ (Qty/Pallet ไม่ลงตัวกับ Qty/Carton, Net/PC × Qty มากกว่า Gross) แสดงเป็นคำเตือนใต้ผังพื้น ไม่ Block · บันทึก Part Master ที่ยังไม่ครบต้องกดยืนยัน
- **Stack = Y 1 แถวที่มี 2 Pallet = 2 Skid:** Physical Pallet และ Tare นับ 2 (ความสูงนับฐาน 13 cm ให้ทั้ง 2 ใบอยู่แล้ว) · Gross บนเอกสารเพิ่มขึ้น 7 kg ต่อ Pallet ที่ซ้อนในแถวเดียวกัน
- **Block Save เพิ่มในโหมด Pallet:** Gross (สินค้า + Tare) เกิน payload ตู้ (40HC 28,600 kg) และตำแหน่งที่สูงเกินตู้
- **ช่องบังคับก่อน Save:** Log Request Container Date, Order Type, SHIP BY, Type Shipment, Destination, Port · แผนที่ไม่มีชิ้นงาน (Qty = 0) บันทึกไม่ได้ · Plan ID รหัส X จึงไม่เกิดกับแผนใหม่
- **วันที่:** พิมพ์ปี พ.ศ. (เช่น 2569) ระบบอ่านเป็น ค.ศ. · ปีที่ห่างเกิน (ย้อน 5 ปี / ล่วงหน้า 2 ปี) ไม่รับ · Revise Actual WH Qty ติดลบไม่รับ
- **แผนที่ปิดงาน (Delivered Complete / Cancel) แก้ใน Calculator ไม่ได้** ต้อง Re-open ก่อน · Cancel ต้องมีเหตุผล · Re-open ต้องมีเหตุผลและเก็บประวัติ Cancel ไว้ใน `cancelLog` (migration `20261221_cancel_log.sql` สำหรับผู้ใช้ Logistics)
- **ป้องกันบันทึกทับ:** ก่อน Save แผนเดิม อ่านแถวล่าสุดจากฐานข้อมูล · Booking / Slide / Cancel / Forwarder / Dimension / ETD ใช้ค่าจากฐานข้อมูลเสมอ · ถ้ามีผู้ใช้อื่นบันทึกหลังจากเปิดแผน ระบบถามก่อนบันทึก
- **พิมพ์ Slip / Sketch จากแผนที่ยังไม่บันทึกหรือเกินตู้:** มีลายน้ำ DRAFT
- **Management Overview Date basis ETD PTM:** ใช้ ETD ที่ Logistics ยืนยันจริง (เดิมใช้ Request Date แทนเพราะคอลัมน์ `etd` ว่าง)
- **ตู้ 45HC ถูกเอาออก** (หน้างานมีแค่ 20 และ 40)
- `supabase/schema/baseline_core_tables.sql`: schema ของ 4 ตารางหลัก (ส่งออกแบบอ่านอย่างเดียว ไม่ใช่ migration)
- วัดก่อน / หลัง: แผนจริง 19 แผน + Order สุ่ม 40 ชุด → ผังพื้น ความสูง ยอดทุก Model และ Net ไม่เปลี่ยน · ไม่มีแผนจริงที่ถูก Block ใหม่ · Physical Pallet / Gross เปลี่ยนเฉพาะแผนที่มี Stack = Y
- `tests/phase1v376.test.js` · ปรับเทสต์เดิมให้กรอกช่องบังคับ / เหตุผล Cancel และ 45HC: `planid`, `logistics`, `delivery`, `forwarder`, `layout34`

### v3.75 · Shipment Model Input: ลบ Description · เพิ่ม Pack STD / Pallet STD / Bl diff · Invoice โชว์เมื่อติ๊ก Combine

- ตาราง Shipment Model Input: ลบคอลัมน์ Description · เพิ่ม **Pack STD** (Qty/Carton), **Pallet STD** (Qty/Pallet) จาก Part Master และ **Bl diff (เศษ Pallet)** = WH Calculate Qty หาร Pallet STD แล้วเหลือ (pcs + จำนวนกล่อง, สีส้มเมื่อมีเศษ) เช่น AVH-0529ZS03 600 / 48 → 24 (8 ctn)
- Combine: เพิ่มช่องติ๊ก **"Combine หลาย Invoice"** ในแถบเพิ่ม Model · ไม่ติ๊ก = ไม่มีช่อง/คอลัมน์ Invoice · ติ๊กแล้วจึงใส่ Invoice ได้ · แผนที่มี Invoice อยู่แล้วโชว์คอลัมน์เสมอ · ยกเลิกติ๊ก = ถามยืนยันแล้วล้าง Invoice ทุกบรรทัดและคำนวณใหม่ (ถ้ามี Model เดียวกันหลาย Invoice ต้องรวมบรรทัดก่อน) · New Plan = ไม่ติ๊ก
- `tests/modeltable375.test.js`

### v3.74 · ตู้ล้น: ยอมให้ 1 ชั้นยื่นเกิน Pallet ≤ 12 cm + จับคู่ Stack ได้ครบขึ้น

- ปัญหา (Order 17/12/2026, 11 Model, 40HC): หน้างานจัดได้ 20 ตำแหน่งตาม Excel (40 Pallet ซ้อน 2 ชั้นทุกตำแหน่ง) แต่ CLC ได้ 21 — 1) AVH-0149ZS95 (72.7 × 48.4 × 33.7) หน้างานวาง 3 กล่องในชั้นเดียว ยื่นเกิน Pallet 11 cm เกณฑ์เดิมยอม 6 cm → ต้องวาง 2 ชั้น Pallet สูงเกิน 130 cm ต้องเพิ่ม Pallet 1 ใบ (41) 2) การจับคู่ Stack แบบเดิมจับตัวหนักคู่กันก่อน (AVH-SZ600ZS + SDV-7098ZS) แล้ว Mix Pallet 2 ใบไม่มีตัวล่างเหลือ
- **ขั้นที่ 4 เมื่อตู้ล้น** (ต่อจาก Stack = Y และย้ายกล่องเศษ): Pallet เศษ / Mix ยอมให้ **1 ชั้น** ยื่นเกิน Pallet ได้ถึง 12 cm — ใช้เฉพาะเมื่อทำให้ใช้พื้นน้อยลงจริง · ชั้นที่ยื่นวางบนชั้นเต็มเสมอ (ชั้นไม่เต็มย้ายไปไว้บนสุด) · Pallet นั้นซ้อนเป็นตัวบนเท่านั้น · ตู้ไม่ล้น = 6 cm เหมือนเดิมทุกอย่าง
- แจ้งให้ตรวจหน้างาน: แถบสถานะพื้นตู้ ("ยอมให้ 1 ชั้นยื่นเกิน Pallet ≤ 12 cm … ตรวจหน้างาน"), การ์ด Mix Pallet, ชั้นที่ยื่น ("ยื่นเกิน Pallet 11.1 cm · ตรวจหน้างาน") และ Remark ใน Slip (บรรทัดแยกสีแดง "⚠ ยื่น 11.1 cm" ไม่ถูกตัด · Slip ยัง 1 หน้า) · บันทึกไปกับแผน (`mixOver` / `mixOverCm` ในแถว Pallet เศษ ไม่แก้ฐานข้อมูล)
- **จับคู่ Stack:** ถ้าวิธีเดิมได้คู่ไม่พอ วางแผนคู่ใหม่โดยเริ่มจาก Pallet ที่มีตัวเลือกน้อยที่สุดก่อน ใช้เฉพาะเมื่อได้คู่มากกว่า · คู่ที่จับเองไม่เปลี่ยน
- ผล Order 17/12: 21 → **20 ตำแหน่ง / 40 Pallet** ยอดทุก Model ครบ สูงสุด 129.5 cm · ตรวจ: Order สุ่ม 86 ชุดเทียบ v3.73 — ตู้ไม่ล้น 67 ชุดผลเหมือนเดิมทุกค่า · ตู้ล้น 19 ชุด: ใช้พื้นน้อยลง 4 ชุด (+ Order 17/12) ไม่มีชุดที่แย่ลง · ยอดครบทุกชุด · คู่ Stack ผิดเกณฑ์ 0 · Pallet ที่ยื่นไม่เป็นตัวล่าง · Pallet > 130 cm: v3.73 มี 1 ชุด, v3.74 มี 3 ชุด — 2 ชุดที่เพิ่มเป็นตัวบนแบบ "Layer 2 ไม่ต้องปรับเรียบ" ที่มีอยู่เดิม (relaxTopMixGroups) สูงรวมคู่ 250 / 266.5 cm ≤ 269 และเป็น Order ที่ยังล้นตู้อยู่ดี · `tests/overhang374.test.js`

### v3.73 · Pallet ที่ Stack ซ้อนกันอยู่บรรทัดติดกันเสมอ

- ปัญหา (PTM-261207-S-003): Stack 1-22 และ 21-23 ไม่อยู่ติดกัน (Stack 19-20 ถูก) — 1) Pallet เศษ ที่น้ำหนักเท่ากัน ระบบจับคู่ตามลำดับในรายการ พอย้ายให้ติดกันคู่ก็เปลี่ยน จึงยกเลิกการจัดเรียง 2) ทุกครั้งที่แสดงผล Mix Pallet ถูกย้ายไปท้ายรายการ ทำให้คู่ที่มี Mix แยกกันอีก
- **แก้:** น้ำหนักเท่ากันตัดสินด้วยตัว Pallet เอง (Model · จำนวน · ความสูง) ไม่ใช่ตำแหน่ง · หลังเรียง (Invoice / Mix ท้าย) ดึง Pallet ที่ซ้อนกันมาไว้บรรทัดถัดกัน → Skid No. ต่อกัน (เช่น Stack 21-22) · Combine: ดึงเฉพาะคู่ใน Invoice เดียวกัน
- Slip / ใบส่งงาน / Sketch / Plan Detail ของแผนที่บันทึกไว้ก่อน พิมพ์ตามลำดับใหม่ทันที (เฉพาะลำดับ ค่าอื่นตามที่บันทึก) · หน้าคำนวณเรียงใหม่เมื่อเปิดแผน
- ตรวจ: Order สุ่มแบบเดียวกับแผนนี้ 40 ชุด — เดิมคู่ไม่ติดกัน 5 ชุด → 0 ชุด · จำนวน Pallet / พื้นที่ใช้ / จำนวนคู่ Stack เท่าเดิมทุกชุด · Order สุ่ม 40 ชุดทั่วไป: ข้อมูลทุก Pallet เหมือน v3.72 (ต่างแค่ลำดับ / เลข) · Combine 40 ชุดผ่าน · `tests/stackorder373.test.js`

### v3.72 · Slip: กล่องลายเซ็นไม่ทับตาราง

- ปัญหา (PTM-261216-X-001): ช่อง Container `40HC · Floor 20/20 · Stack 1 คู่` ขึ้น 2 บรรทัด + แถวที่มีคู่ Stack ห่างกัน (Stack 1-21) สูงกว่าแถวปกติ → ตารางยาวเกินจนแถว TOTAL ทับกล่องข้อควรระวัง / ลายเซ็น
- **ตารางคงขนาดเดิม** (20 แถว × 5.6 mm) · กล่องล่างเตี้ยลง 25 → 19 mm และชิดล่างของแผ่น · กล่องลายเซ็นเหลือแค่ **Prepared by / Checked by / Approved by** + เส้นเซ็น (ลบ Warehouse / Logistics / Supervisor / Date — ใช้ทั้งฟอร์ม 1 หน้าและแบบไหลหน้า)
- ทุกแถวสูงเท่ากันเสมอ: คู่ Stack ที่อยู่คนละบรรทัด = ชิป Stack + `431 kg · H 219` 2 บรรทัดสั้นในแถวเดียว · Remark บรรทัดเดียว (`Pallet เศษ ▲บน`)
- D × W × H กว้างขึ้น (เส้นสีฟ้าของ Stack เคยกิน `110 × 110 × 122`) · Remark กว้างขึ้น
- ตรวจ Chrome PDF กรณีเดียวกับภาพ (21 Pallet / 20 ตำแหน่ง / Stack 1 คู่ ห่างกัน): 1 หน้า ตารางจบ 178.5 mm กล่องล่างเริ่ม 182.8 mm ไม่ทับ ไม่ตัดข้อความ · `tests/slipsign372.test.js`

### v3.71 · Combine หลาย Invoice — Carton loading (เดิม PR #92 v3.66)

- Carton (no pallet) แยกตาม Invoice: 1 แถวต่อ 1 บรรทัด Order (Model + Invoice) เรียงตาม Invoice · คิดจำนวนกล่องแยกต่อ Invoice (กล่องเศษไม่รวมข้าม Invoice) · Carton Auto ไม่ซ้อนกล่องของต่างบรรทัดในแถวเดียวกัน (Model เดียวกันคนละ Invoice ก็แยกแถวซ้อน)
- Carton Allocation (หน้าคำนวณ + Plan Detail) มีคอลัมน์ **Invoice** · Loading order และป้าย 3D แสดง `INV A · N ctn`
- Slip ของ Carton: Model Detail และ Carton Allocation Detail มีคอลัมน์ **Inv.** + `Combine N Invoice · A = <Invoice No.> …` · แก้บั๊ก: Model Detail / ใบส่งงานของ Model ที่อยู่ 2 Invoice เคยแสดงจำนวนกล่องของบรรทัดแรกซ้ำ
- ตรวจ: Order Carton สุ่ม 40 ชุดไม่ใส่ Invoice ได้ผลเหมือน v3.65 ทุกชุด · 40 ชุดแบบ Combine: ยอด/จำนวนกล่องครบทุกบรรทัด แต่ละแถวซ้อนเป็นของบรรทัดเดียว · ใช้กล่องเพิ่ม 52 กล่อง (24,498 → 24,550) และความยาวตู้เพิ่ม 1.3% (25,555 → 25,897 cm รวม 40 ชุด) จากการแยกกล่องเศษ/แถวซ้อนตาม Invoice · `tests/combine366.test.js`

### v3.70 · Import Part Master จาก AS400 (เพิ่มเฉพาะ Part ใหม่)

- หน้า **Part & Packing Master** มีปุ่ม **⬆ Import AS400 (Excel)** (เฉพาะผู้มีสิทธิ์แก้ Part Master)
- วิธีใช้: 1) Export Part Master (T21) จาก AS400 เป็น Excel 2) กดปุ่มแล้วเลือกไฟล์ (.xlsx หรือ .csv) 3) ตรวจรายการในหน้าต่าง แล้วกด **เพิ่ม N Part ใหม่เข้าระบบ**
- **เพิ่มเฉพาะ Model ที่ยังไม่มีในระบบ** — Model ที่มีแล้ว (เทียบรหัส ไม่สนตัวพิมพ์เล็ก/ใหญ่ ตัดช่องว่างหน้า/หลัง) ถูกข้ามและ **ไม่แก้ค่าใด ๆ** · ฝั่งฐานข้อมูลใช้ INSERT … ON CONFLICT DO NOTHING จึงไม่ทับข้อมูลเดิมแม้รายการในหน้าจอไม่อัปเดต · Model ซ้ำในไฟล์ใช้แถวแรก
- จับคอลัมน์ตามชื่อ AS400: Q41MODL → Model Code, Q41DESC, Q41OEMN, Q41REVC, Q41CTN → Qty/Carton, Q41CTNP → Qty/Pallet, Q41DIMW/H/D → Carton W/H/D, Q41DIMWP/HP/DP → Pallet W/H/D, Q41M3(P) → CBM, Q41GSWT(P) → Gross, Q41NTWT → Net/PC, Q41NTWTP → Net/Pallet (หรือชื่อคอลัมน์แบบหน้า Part Master) · **ค่าตามไฟล์ทุกช่อง รวมน้ำหนัก** (ผู้ใช้เลือก)
- หน้าต่างตรวจ: จำนวนที่มีแล้ว (ข้าม) / ซ้ำในไฟล์ / Part ใหม่ · ติ๊กเลือกทีละรายการ · Part ใหม่ที่ไม่มีข้อมูลเลยไม่ติ๊กให้ · บอกช่องที่ไม่มีข้อมูล
- อ่าน .xlsx ในเบราว์เซอร์เอง (ไม่ใช้ library เพิ่ม) · .xls ให้ Save As เป็น .xlsx
- ตรวจกับไฟล์จริง T21_15-12-26.xlsx: อ่าน 4,492 แถว ตรงกับ Excel ทุกช่อง · เทียบ Part Master ปัจจุบัน (4,486): มีแล้ว 4,486 · **Part ใหม่ 6** (AVH-0039ZS99/XNJP, AVH-0149ZS95/XNJP, AVH-2569ZYS1/XNME, CPP4233-/XN, CPP4250-/XN, NVF-0749ZS08/XNJP) · `tests/masterimport370.test.js`

### v3.69 · แก้ Net kg ของ Pallet ไม่เต็ม / Mix = 0

- **บั๊กจาก v3.60:** Net kg ของ Pallet ไม่เต็มและแถว Mix คิดเป็น Net Weight/Pallet ÷ Qty/Pallet × Qty แต่ใน Part Master ช่อง Net Weight/Pallet เก็บน้ำหนัก **ต่อชิ้น** (เท่ากับ Net Weight/PC ใน 4,374 จาก 4,486 รายการ) จึงได้ค่าเกือบ 0 — เช่น CD-1927ZH/XNWL 1,920 pcs: 0.07 ÷ 5,760 × 1,920 = 0.02 → แสดง 0 (PTM-261215-X-002)
- **ตอนนี้:** Net kg = **Qty × Net Weight/Pallet ใน Master** (ตามที่ขอใน v3.60) · ไม่มีค่า → Qty × Net Weight/PC · CD-1927ZH/XNWL 1,920 pcs = 134.4 kg · Pallet เต็มยังใช้ Gross Weight/Pallet (v3.58)
- แผนที่บันทึกไว้แล้วแสดงค่าเดิมจนกว่าจะกด Recalculate · `tests/weight358.test.js`

### v3.68 · Combine: เรียง Pallet ทีละ Invoice + เว้น 1 แถว

- แผน Combine: Pallet เรียงและนับ Skid No. ทีละ Invoice — Invoice A ทั้งหมดก่อน (Pallet เดี่ยว แล้ว Mix Pallet ของ A) แล้วจึง B · กลุ่มเรียง A, B, C (ไม่ระบุ = ท้ายสุด) แม้พิมพ์บรรทัด B ก่อน
- Slip: Model Detail และ Pallet / Carton Allocation Detail **เว้น 1 แถวว่าง** ระหว่าง Invoice · No. ไม่นับแถวว่าง · คู่ Stack ข้าม Invoice ไม่รวมช่อง Stack ข้ามแถวว่าง · Model Detail 16 บรรทัด + แถวว่าง ยังอยู่ในฟอร์ม 1 หน้า (แถวเตี้ยลงเล็กน้อย)
- แผนที่บันทึกก่อน v3.68 (เช่น PTM-261215-X-002 ที่ B แทรกกลาง A): Slip / ใบส่งงาน / Sketch / Plan Detail พิมพ์ตามลำดับ Invoice ทันที (บันทึกใหม่หรือ Recalculate เพื่อให้หน้าคำนวณเรียงด้วย)
- ปรับคอลัมน์ Total Qty ให้ `28,800 (5×)` ไม่ถูกตัด (7.5 → 9%) · Model Code 16–19 ตัวอักษรใช้ 9.5px
- ไม่มีกลุ่ม Invoice = ลำดับเดิมทุกอย่าง (Order สุ่ม 40 ชุดเหมือน v3.67 ทุกชุด) · Combine สุ่ม 40 ชุด: ยอดครบ ไม่มี Mix ข้าม Invoice ไม่เกิน 130 cm / 20 ตำแหน่ง · `tests/invorder368.test.js`

### v3.67 · Slip ของ Carton ใช้ฟอร์มเดียวกับ Pallet

- Shipment Detail Slip ของแผน Carton (no pallet) เป็นฟอร์ม A4 แนวนอน 1 หน้าแบบเดียวกับ Pallet: Shipment Information + Summary (**CARTONS** แทน PALLETS) · Model Detail 16 แถว · **Carton Allocation Detail** 20 แถว (No. · Model No. · Qty · Qty/CTN · CTN · D × W × H · Net · Gross · CBM · Zone from head) + **Confirm Check = Carton · Pack STD** · ข้อควรระวัง (ข้อ 3 = ตรวจนับจำนวนกล่อง CTN) + Remark · ลายเซ็น 3 ช่องพร้อมวันที่
- Container ในหัวเอกสาร = `40HC · Carton` (ความยาวที่ใช้แสดงในแถว TOTAL ของตาราง) · Combine: คอลัมน์ Inv. + บรรทัด Invoice No. (ใช้กับ v3.66)
- เกิน 16 Model → ใช้แบบไหลหน้าเดิม
- แก้: กฎตัวอักษรเล็กของ Description ในตาราง Model เคยผูกกับ "คอลัมน์ที่ 3" ทำให้ Plan Qty (ฟอร์ม 1 หน้า) / Model Code (Combine) ตัวเล็กลง → ผูกกับ class `td.dsc` แทน
- ตรวจ Chrome PDF: 6 Model → 1 หน้า A4 แนวนอน ไม่ทับกล่องล่าง ไม่ตัดข้อความ · `tests/slipcarton367.test.js`

### v3.65 · Combine หลาย Invoice ใน 1 ตู้

- **Shipment Model Input**: ทุกบรรทัดมีช่อง **Invoice** (กลุ่ม A / B / C …) · วางจาก Excel ได้ 3 คอลัมน์ `Model [Tab] Qty [Tab] Invoice` · Model เดียวกันอยู่ได้หลาย Invoice (คนละบรรทัด) · เว้นว่างทุกบรรทัด = ทำงานเหมือนเดิมทุกอย่าง
- **จัด Pallet แยกตาม Invoice**: ยอดของแต่ละบรรทัดจัด Pallet ของตัวเอง · Pallet เศษ / Mix Pallet รวมได้เฉพาะใน Invoice เดียวกัน (Add Manual Pallet ข้าม Invoice ได้แค่แบบแยก Pallet) · Skid No. นับต่อ Model + Invoice
- **Stack ซ้อนข้าม Invoice ได้**: การซ้อน 2 ชั้น (อัตโนมัติ / Manual Stack) ไม่ดูกลุ่ม Invoice · 3D / พื้น 20 ตำแหน่งคิดทั้งตู้รวมกัน
- **Slip ใบเดียวทั้งตู้**: Model Detail และ Pallet Allocation มีคอลัมน์ **Inv.** · เรียงตาม Invoice · หัวตารางบอก `Combine 2 Invoice · A = <Invoice No.> · B = …` · ใบส่งงานแสดง Invoice No. หลัง Model · ปรับความกว้างคอลัมน์ให้ Model Code ยาว (เช่น DMH-Z5350BT02/XNCS) และ D × W × H ไม่ถูกตัด (Confirm Check 7.5 → 6.5%)
- **Delivery Booking**: แผน Combine มีช่อง Invoice No. แยกต่อกลุ่ม (ต้องครบทุกกลุ่มจึง Delivered Complete) · เก็บ `booking.invoices` + `invoiceNo` รวม (`INV-1, INV-2`) · ไม่เปลี่ยน DB schema
- ตรวจ: Order สุ่ม 40 ชุดไม่ใส่ Invoice ได้ผลเหมือน v3.64 ทุกชุด (40/40) · Order สุ่ม 40 ชุดแบบ Combine 2–3 Invoice: ยอดครบทุกบรรทัด ไม่มี Mix ข้าม Invoice ไม่มี Pallet เกิน 130 cm ไม่มีชุดเกิน 20 ตำแหน่ง (มีคู่ Stack ข้าม Invoice 54 คู่ใน 28 ชุด) · `tests/combine365.test.js`
- ข้อจำกัด: Loading type แบบ Carton ยังไม่แยกตาม Invoice (ทำใน v3.66)

### v3.64 · Slip: ตัด Description / Count, ขยายตาราง Pallet Allocation

- Shipment Model Detail (ฟอร์ม 1 หน้า): เหลือ No. · Model Code · Plan Qty · Ship Qty (ตัด Description); Confirm Check เหลือ **Carton · Pack STD · Pallet** (ตัด Count — ทั้งฟอร์ม 1 หน้าและแบบไหลหน้า)
- ตารางซ้ายแคบลง (23%) ตาราง Pallet Allocation กว้างขึ้น (77%) และตัวอักษรใหญ่ขึ้น (8.5 → 10.5 px; หัวตาราง 7.5 → 8.5 px)

### v3.63 · Shipment Detail Slip: ฟอร์ม A4 แนวนอน 1 หน้าเป๊ะ (Layout ใหม่ตามสเปก)

- `@page slipfx { size: A4 landscape; margin: 0 }` แผ่น 297×210 mm, `overflow:hidden`, `print-color-adjust: exact`, ตัวเลข `tabular-nums`
- **Row 1:** Shipment Information 8 ช่อง (ซ้าย ~62%) + KPI 6 ช่อง (ขวา ~38%) · **Row 2:** Shipment Model Detail 16 แถว + TOTAL (ซ้าย ~30%) | Pallet Allocation Detail 20 แถว + TOTAL (ขวา ~70%, Mix Pallet ยัง rowspan, คอลัมน์ขวาเป็น **Confirm Check = Count · Carton · Pack STD · Pallet** เท่านั้น); แถวว่างเติมจนครบ และตารางซ้าย–ขวาขอบล่างเสมอกัน
- **ล่าง:** ซ้าย ~40% = ข้อควรระวังในการจัดเตรียม 4 ข้อ + Shipment Remark / Note; ขวา ~60% = ลายเซ็น Prepared / Checked / Approved by + วันที่; ตัด Final QC / Leader Check / Q'ty TTL ออก
- **ถ้าเกิน 16 Model หรือ 20 แถว** (และ Carton plan) ใช้ Layout แบบไหลหน้าเดิม (v3.61–3.62) เพื่อไม่ให้ข้อมูลถูกตัดทิ้ง; Logic คำนวณ/3D/ฐานข้อมูลไม่แตะ
- เทสต์ `tests/slip361.test.js` (เขียนใหม่); เทสต์ของ Layout แบบไหลใช้ `SLIP_FX.on=false`

### v3.62 · Slip ตามแบบฟอร์มใหม่ (ref ภาพ): Confirm Check + 20 แถวใน 1 หน้า

- ตาราง Pallet Allocation: เปลี่ยนช่องเช็คเป็นกลุ่ม **Confirm Check = Count · Carton · Pack STD · Pallet** (ช่องว่างให้เขียนมือต่อแถว); เอา Prep ✓ / Check ✓ / Note ออก
- ตาราง Shipment Model Detail กลับเป็น No. · Model Code · Description · Plan Qty · Shipment Qty; เอากล่องข้อควรระวัง / Q'ty TTL ออก (ไม่มีในแบบใหม่); ยังมี Shipment Remark และ Prepared / Checked / Approved by
- **20 แถวพอดี 1 หน้า A4 แนวนอน** (วัดใน Chrome: 7 Model/20 แถว = 10 px, 12 Model/20 แถว = 9 px); ลดความสูงหัวกระดาษ/ลายเซ็น; `SLIP_FIT` ปรับใหม่ (mFree 6); เกิน 20 แถวจึงไหลหน้าถัดไป (11 px แถวสูง)
- เทสต์ `tests/slip361.test.js`, `tests/slip319.test.js`, `tests/ui328.test.js`

### v3.61 · Shipment Detail Slip เป็น A4 แนวนอน (Landscape)

- ใบ Shipment Detail Slip พิมพ์ **A4 แนวนอน** (named page `slipl`, ขอบ 7 mm; ใบส่งงานยังแนวตั้งเหมือนเดิม): ซ้าย = Shipment Information + KPI, ขวา = Shipment Model Detail, ล่าง = ตาราง Pallet Allocation เต็มความกว้าง
- ขนาดตัวอักษรเลือกให้พอดี 1 หน้า (13 → 9 px; วัดจริงใน Chrome: 7 Model/20 แถว = 9 px 1 หน้า); ถ้ายาวเกินจะพิมพ์ 11 px และไหลไปหน้าถัดไป (หัวตารางซ้ำทุกหน้า, TOTAL/ลายเซ็นอยู่หน้าสุดท้าย)
- **ช่อง Check / Note สำหรับเขียนมือ** (ตามใบที่คลังใช้อยู่): ตาราง Pallet เพิ่ม Prep ✓ · Check ✓ · นับ / Count · Note; ตาราง Model เพิ่ม Actual · ✓ · Short; ล่างเพิ่ม "ข้อควรระวังในการจัดเตรียม" 4 ข้อ, ช่อง Shipment Remark / Note, กล่อง Q'ty TTL · Q'ty Short · TTL Box · Leader Check และลายเซ็น Prepared / Checked / Approved by (Plan Detail บนจอไม่มีช่องเหล่านี้; Carton plan ยังไม่เพิ่มช่อง Check ในตาราง Carton)
- ค่าคงที่ `SLIP_FIT` ใหม่ (page 210 mm, Model ซ้อนข้างตารางจึงนับเฉพาะ Model ที่เกิน 5); plan ที่ไม่พอ 1 หน้า (ตัวอักษร ≥ 9 px) จะพิมพ์ 11 px แถวสูงขึ้นให้เขียนมือและไหลหน้าถัดไป; เทสต์ `tests/slip319.test.js`, `tests/slip361.test.js`

### v3.60 · Net kg ของ Pallet เศษ / Mix = Net Weight/Pallet ใน Master × สัดส่วน Qty

- Pallet ไม่เต็ม และแถวของ Mix Pallet: **Net kg = Net Weight/Pallet (kg) ใน Master ÷ Qty/Pallet × Qty บนแถว** (เดิม Net Weight/PC × Qty); ถ้า Master ไม่มี Net Weight/Pallet จะใช้ Net Weight/PC × Qty เหมือนเดิม
- Pallet เต็ม (v3.58) และ Gross kg ไม่เปลี่ยน

### v3.59 · BL Diff แก้ที่ช่อง Qty/Pallet ตรง ๆ (เอากล่องสถานะออก)

- เอากล่อง "BL diff" ที่เพิ่มใน v3.57 ออก; ใช้คอลัมน์ **BL Diff** เดิมในตาราง Pallet Allocation แทน: แก้ Qty/Pallet แล้วค่าเปลี่ยนทันที และถ้ายอดเกิน Shipment Order จะแสดงเป็น **ติดลบสีแดง** (เดิมถูกตัดเป็น 0)
- Qty Before ยังไม่ติดลบ; เทสต์ `tests/bl359.test.js` แทน bl357

### v3.58 · น้ำหนัก Full Pallet: Net kg = Gross Weight/Pallet ใน Master

- Pallet เต็ม (Model เดียว, Qty = Qty/Pallet ใน Master; Stack = Y = ×2) → ช่อง **Net kg** ใช้ Gross Weight/Pallet จาก Part Master; ช่อง **Gross kg** = ค่านั้น + น้ำหนัก Pallet 7 kg (สูตร Gross เดิมบวก Pallet อยู่แล้ว ไม่เปลี่ยน)
- Pallet เศษ / Mix ยังใช้ Net Weight/PC × Qty เหมือนเดิม; แผนที่บันทึกไว้ค่าเดิมจนกว่าจะกด Recalculate
- เทสต์ `tests/weight358.test.js` (v3.57 อยู่ใน PR #82 ที่ยังไม่ merge)
### v3.57 · BL diff: แก้ยอดมือใน "3 Pallet Allocation" แล้วเห็นส่วนต่างทันที

- เมื่อแก้ Qty/Pallet เอง (หรือเพิ่ม Manual Pallet) ระบบเทียบยอด Pallet รวมต่อ Model กับ Shipment Order ทันที: แสดงตาราง Model · Shipment Order · Allocated · **BL diff** (+ เกิน / − ขาด) และผลรวม; ครบทุก Model แสดงแถบเขียว (เฉพาะเมื่อมี Manual); ไม่มี Manual และยอดครบ = ไม่แสดงอะไร
- แสดงอย่างเดียว ไม่เปลี่ยนการคำนวณ/จัด Pallet; เทสต์ `tests/bl357.test.js`

### v3.56 · แก้ Bug: ตาราง Pallet Allocation Detail (Plan Detail) แสดงเป็นกล่องแดงเมื่อมี Mix / Stack

- สาเหตุ: v3.55 ตั้ง class `top` ให้แถวแรกของ Mix / Stack ซึ่งชนกับ `.top` (แถบหัวแอป: พื้นแดงเข้ม, flex) ในหน้าแอป → แถวพังเป็นกล่องแดงตั้ง (Slip ที่พิมพ์ไม่โดนเพราะเป็นเอกสารแยก)
- แก้: เปลี่ยนเป็น class `grpt` + เทสต์กันซ้ำ `tests/slip356.test.js`

### v3.55 · เลข Skid No. ใหม่ (Stack ชิดกัน) + Slip / Plan Detail แบบ Excel

- **Skid No. เรียงใหม่ที่ต้นทาง**: หลัง Generate / Recalculate ระบบจัด Pallet ที่ Stack คู่กัน (คนละ Model / Mix / เศษ) ให้เลขติดกัน (Stack 22-23 แทนที่จะเป็น 3-20) โดยจัดลำดับแถวเท่านั้น — จำนวน Pallet, Physical Pallet, พื้นตู้, Gross/ความสูงของคู่ Stack และ Qty ทุก Model เท่าเดิม (`groupStackPairs`) ถ้าจัดแล้วค่าเปลี่ยน จะย้อนกลับ
- เปิดแผนที่บันทึกไว้ **ไม่เปลี่ยนเลข** จนกว่าจะกด "↻ Recalculate from Master"
- **ตาราง Pallet Allocation Detail (Slip + Plan Detail)**: คอลัมน์ Skid No. 1st/End, Total Qty, Net/Gross kg ต่อ Pallet, D×W×H, **Stack รวม** (Gross รวมและ D×W×H ของคู่ที่ Stack, ▲บน/▼ล่าง) และ Remark; Pallet เหมือนกันที่เลขต่อเนื่องรวมเป็นแถวเดียว "(n×)"; Mix Pallet รวม Gross ครั้งเดียว; ตัดคอลัมน์ Plan Ship Qty ออกจากตารางนี้; ยอด TOTAL เท่าเดิม
- เทสต์ใหม่ `tests/skid355.test.js` (40 Order สุ่ม: ตัวเลขทุกอย่างคงเดิม ลำดับกระโดดของคู่ Stack 195 → 12)

### v3.54 · Fit: ตาราง Pallet Dimension Calculation พอดีการ์ด
- หัวตารางและคอลัมน์ Model & Orientation ตัดบรรทัดได้ ไม่ต้องเลื่อนซ้าย-ขวา/ข้อความไม่ถูกตัด · chip (Pinwheel / Mirrored · interlock / จำนวนคู่) ตัดบรรทัดในช่อง · ไม่แตะการคำนวณ · เทสต์ `tests/fit354.test.js`

### v3.53 · Fit: ปรับขนาดหน้าจอ/ตัวอักษรให้พอดีหน้าต่าง
- หน้าจอออกแบบไว้ที่ความกว้าง ~1500 px — ถ้าหน้าต่างแคบกว่า (เช่น โน้ตบุ๊กที่ตั้ง Windows Scale 125–150%) ระบบย่อทั้งหน้าให้พอดีอัตโนมัติ (ต่ำสุด 70%) · ตารางไม่ต้องเลื่อนซ้าย-ขวามากเหมือนเดิม
- ปุ่ม **A− / Fit / A+** ที่แถบบนขวา: ปรับเองทีละ 5% (50–150%) · กด Fit เพื่อกลับเป็นอัตโนมัติ · จำค่าไว้ต่อเบราว์เซอร์
- ไม่แตะกฎคำนวณ/ข้อมูล · เทสต์ใหม่ `tests/fit353.test.js`

### v3.52 · ย้อนกลับเป็นโค้ดของ v3.50
- เอาแถบ Order Overview (v3.51) บนหน้า Shipment Order Record ออก ตามที่ผู้ใช้สั่ง (ใช้งานไม่ได้) · โค้ดแอปเท่ากับ v3.50 · ขึ้นเลขเวอร์ชันใหม่เพื่อให้ Service Worker โหลดแคชใหม่

### v3.50 · Delivery Board: Stage แบบ Pill + ลบคอลัมน์ Status
- Stage เป็น Pill 4 อัน (Dim · Booking · Prepare · Delivered — เสร็จ=เขียว ✓, ยังไม่เสร็จ=เทา, Cancel=ป้ายแดง)
- ลบคอลัมน์ สถานะ (Status) · ตาราง 9 คอลัมน์ · สถานะเดิมดูได้จากแถบสีซ้ายของแถว + tooltip
- (ส่วนนี้เคยอยู่ใน PR #74 แต่ถูก merge ก่อน commit สุดท้ายเข้า จึงส่งเป็นเวอร์ชันใหม่)

### v3.49 · Delivery Board: Stage tracker + Total Qty (Figma v10)
- **Stage แบบ Pill อ่านง่าย** (Dim · Booking · Prepare · Delivered — เสร็จแล้วเป็นสีเขียว ✓, ยังไม่เสร็จเป็นสีเทา, Cancel เป็นป้ายแดง) และ **ลบคอลัมน์ สถานะ (Status) ออก** (ตาราง 9 คอลัมน์; สีแถบซ้ายของแถว + tooltip บอกสถานะเดิม)
- Stage 4 ขั้นต่อแถว: Firm Dimension (WH Approve OK/NG) → Firm Booking (Logistics ยืนยัน ETD PTM) → Status Prepare (WH ตั้ง "จัดเตรียมชิ้นงานแล้ว") → Delivered Complete · ใช้ข้อมูลเดิม ไม่เพิ่มฟิลด์
- คอลัมน์ Total Qty (pcs) และแถบรวมท้ายตาราง (Trips · Pallet · Total Qty · ตู้แยกขนาด · Order Type) **ไม่นับแผน Cancel**
- เอา chip Forwarder / Dimension ออกจากช่อง Status (Dimension ไปอยู่ที่ขั้น 1 ของ Stage) · ตารางเป็น 9 คอลัมน์
- แก้เทสต์เดิม `delivery` / `flow39` ให้ตรงคอลัมน์ใหม่ · เทสต์ใหม่ `tests/board349.test.js`

### v3.47 · Delivery Booking + หน้าที่เหลือตามแบบ Figma
- Delivery Booking: กล่องสรุป 5 ช่อง (Firm รอส่ง / Delivered Complete / Slide / Cancelled / รูปยังไม่ครบ) กดเพื่อกรอง
- ทุกหน้า: แถบ Filter เป็นการ์ดขาว, หัวข้อมีเส้นคั่น, ตารางมีเงาและ highlight แถวเมื่อชี้ (Booking / History / Part Master / Destination-Port / Users)
- ไม่เปลี่ยนฟังก์ชัน · เทสต์ใหม่ `tests/redesign347.test.js`

### v3.46 · WH FG Dimension แบบใหม่ (Figma v4)
- กล่องสรุป 3 ช่อง (ยังไม่ยืนยัน / OK · Approve / NG · Re-calculate) กดเพื่อกรอง · แถวมีแถบสีสถานะด้านซ้าย
- การเลือก Confirm Dimension ในแถวเหมือนเดิม · เทสต์ใหม่ `tests/dim346.test.js`

### v3.45 · Logistics Schedule แบบใหม่ (Figma v5)
- กล่องสรุป 4 ช่อง (ยังไม่ยืนยัน / รอ Forwarder / ยืนยันแล้ว / ต้องยืนยันใหม่) กดเพื่อกรอง กดซ้ำเพื่อล้าง
- แถวในตารางมีแถบสีสถานะด้านซ้าย · การกรอก ETD PTM / Carrier / Booking No. และปุ่ม Confirm เหมือนเดิม
- เทสต์ใหม่ `tests/sched345.test.js`

### v3.44 · เมนูซ้าย (Sidebar) จัดกลุ่ม — เริ่ม Redesign ตามแบบ Figma
- จอกว้าง ≥ 1000 px: เมนูย้ายไปด้านซ้าย จัด 3 กลุ่ม ปฏิบัติงาน / รายงาน / ข้อมูลหลัก · หน้าที่เลือกเป็นพื้นขาว
- จอแคบ / มือถือ: ยังเป็นแถบเมนูด้านบนแบบเดิม
- กลุ่มที่ผู้ใช้ไม่มีสิทธิ์เข้าหน้าใดเลย ซ่อนหัวข้อกลุ่มอัตโนมัติ · เมนู "▦ Dashboard" เปลี่ยนชื่อเป็น "▦ Delivery Board"
- ฟังก์ชันและสิทธิ์เดิมทั้งหมด · เทสต์ใหม่: `tests/sidebar342.test.js`

### v3.43 · Shipment Order Record แบบใหม่ (Figma v5)
- แถบสถานะ 5 ขั้น (Shipment Info → Models → Pallet Allocation → Container Summary → Simulate) เขียว = ครบ, แดง = ขั้นปัจจุบัน, กดเพื่อเลื่อนไปที่การ์ดนั้น
- Shipment Information เป็นแถบ 4 คอลัมน์กะทัดรัด; จอกว้าง ≥ 1100 px วาง Container Summary คู่กับ Simulate Layout
- ไม่เปลี่ยน id / ฟังก์ชัน / การคำนวณ Pallet · เทสต์ใหม่ `tests/sor343.test.js`

### v3.41 · ลบระบบภาษา English / 日本語 (เหลือ Standard อย่างเดียว)
- ลบตัวเลือกภาษามุมขวาบน, พจนานุกรมแปล (I18N) และตัวแปลหน้าจอ (MutationObserver) · index.html เล็กลง ~106 KB (572 → 466 KB)
- ข้อความใหม่บนหน้าจอไม่ต้องเพิ่มแถวแปลอีก · ลบ `tests/lang.test.js` และส่วนตรวจ EN / JA ในเทสต์อื่น

### v3.40 · พับการ์ด Full Pallet (Model เดียว เต็ม Pallet) ไว้เป็นค่าเริ่มต้น
- แผง Pallet Dimension Calculation แสดงเฉพาะ Mix / Pallet เศษ ก่อน · ปุ่ม `Show Full Pallet cards (n)` กางดูตาราง Layer + ภาพ 3D ของ Pallet เต็ม
- ลดงานวาดหน้าคำนวณ: ตัวอย่าง 21 Pallet การ์ดจาก 40 → 1 ใบ, HTML 156 KB → 4 KB, เวลา renderCalc ใน jsdom ~399 → ~304 ms
- เทสต์: `tests/ui328.test.js` (พับเป็นค่าเริ่มต้น + ปุ่มกางดู)

### v3.39 · แก้หน้าจอกระพริบ (คล้าย refresh)
- สาเหตุ: ทุกครั้งที่กลับมาที่หน้าต่างหลังออกไปเกิน 30 วินาที หรือมีการบันทึก/เปลี่ยนสถานะแผน ระบบโหลดข้อมูลใหม่แล้ววาดทุกหน้าใหม่ รวมภาพ 3D ตู้
- ตอนนี้: ถ้าข้อมูลที่โหลดมาเหมือนเดิม ไม่วาดอะไรใหม่ · แผน / Options / Destination เปลี่ยน → วาดเฉพาะหน้าตาราง ไม่แตะหน้าคำนวณและภาพ 3D · Part Master เปลี่ยน → คำนวณใหม่ตามเดิม
- `supabase.js?v=21` · เทสต์ใหม่: `tests/flicker339.test.js`

### v3.38 · เศษที่เล็กสุดอยู่นอกตู้
- เมื่อต้องซ้อน Pallet เศษ/Mix กับ Pallet เต็ม ระบบเลือกเศษที่หนักกว่าไปซ้อน ส่วนเศษที่เบาสุด (เช่น เศษ 1 กล่อง) ถูกทิ้งไว้นอกตู้
- เทสต์ใหม่: `tests/smallrem338.test.js`

### v3.37 · พื้นตู้ไม่พอ → Pallet เต็มอยู่ในตู้ ส่วน Pallet เศษ / Mix อยู่นอกตู้
- เมื่อ Pallet เกินตำแหน่งพื้นตู้ ระบบจับคู่ซ้อน 2 ชั้นโดยใช้ **Pallet เต็ม** ก่อน (Pallet เศษ / Mix ถูกจับคู่ก็ต่อเมื่อ Pallet เต็มไม่พอ)
- ตำแหน่งที่เหลือ (นอกตู้) เป็น Pallet เศษ / Mix ก่อนเสมอ ส่วน Pallet เต็มได้ตำแหน่งในตู้
- เทสต์ใหม่: `tests/outside337.test.js`

### v3.36 · Print Slip & Sketch ใน Plan Detail + ปรับ Add Manual Pallet
- WH FG · Dimension › Plan Detail: ปุ่ม "Print Sketch" เปลี่ยนเป็น **"Print Slip & Sketch"** — พิมพ์ Shipment Slip (A4 แนวตั้ง) และ Sketch (A4 แนวนอน) ในหน้าต่างพิมพ์เดียว
- ＋ Add Manual Pallet: เอาคอลัมน์ Description ออก เพิ่ม **Carton D×W×H**, **Pack STD**, **Pallet STD** ของแต่ละ Model (ไม่มีข้อมูลใน Part Master แสดง "-")
- ทดสอบ: `tests/slipsketch336.test.js`; `tests/sketch.test.js` ใช้หน่วยความจำน้อยลงมาก (1–3.7 GB → ~50 MB)

### v3.35 · กล่องขนาดเดียวกันจัดชั้นร่วมกัน (อัตโนมัติ)
- กล่องที่ขนาดเท่ากันทุกมิติ (เช่น 64×44.6×27.6 ซม. ของ 6 Model) จัดชั้นเป็นกล่องชนิดเดียว ชั้น Pinwheel 4 ใบจึงมีได้หลาย Model — ใช้ **เฉพาะเมื่อได้ชั้นน้อยลง** ถ้าไม่ประหยัด แต่ละชั้นยังเป็น Model เดียวเหมือนเดิม; การ์ด Mix Pallet ขึ้นข้อความ "ผสม Model ในชั้นเพื่อลดชั้น / Pallet"
- Pallet เศษที่ยังไม่เต็มและกล่องสูงเท่ากัน รวมเป็นกลุ่มเดียวเมื่อใช้ Pallet น้อยลง (Order 9 ธ.ค. Plan Qty: 42 → 41 Pallet เท่ากับ Manual Slip ของคลัง)
- ต้องการแยก Model ชัดเจน: ใช้ Manual Pallet
- แก้บั๊ก: รวมแถวเศษที่ถูกแบ่งกลับเป็นแถวเดียว ไม่รวมจำนวนลัง ทำให้ Mix Pallet สูงเกิน 130 ซม. (151 ซม.)
- ทดสอบ: `tests/classpack335.test.js`

### v3.34 · กล่องเล็กวางในช่องกลาง Pinwheel
- กล่องเล็กที่ต้องใช้ชั้นของตัวเอง (เช่น AVH-SZ600ZS 27×22 ซม.) จะถูกวางในช่องว่างกลางชั้น Pinwheel ของกล่อง 68.8×40.2 ซม. (ช่องกลางกว้าง 28.6 ซม.) ถ้าพอดีและไม่สูงกว่าชั้นนั้น — ประหยัด 1 ชั้น (27 ซม.) ต่อ Pallet
- กล่องที่ใหญ่เกินช่อง (เช่น 57×48 ซม.) หรือสูงกว่าชั้น ยังใช้ชั้นของตัวเองเหมือนเดิม
- ทดสอบ: `tests/hole334.test.js`

### v3.33 · Pallet เศษ จัดให้เต็มขึ้น
- เมื่อ Mix Stack สูงเกิน 130 cm ต้องแบ่งเป็นหลาย Pallet — เดิมระบบ "ถัวเฉลี่ย" ความสูง (เช่น 4+4+4+3+3+3+4 ชั้น) ตอนนี้ **เติม Pallet แรก ๆ ให้เต็ม แล้วเหลือ Pallet สั้นใบเดียวท้ายสุด** (จำนวน Pallet เท่าเดิมหรือน้อยกว่า)
- กลุ่ม Mix สองกลุ่มที่ใช้ Pallet รวมกัน **ไม่มากกว่า** ตอนแยก จะถูกรวมกัน ถ้าแล้วได้ Pallet ที่เต็มขึ้น (เช่น เศษ 30 pcs ของ AVH-0529ZS03 + 36 pcs ของ NVF-0029ZS05 รวมเป็น Pallet เดียว)
- ทดสอบ: `tests/fill333.test.js`

v3.32 – Overflow: the Pallet เศษ fill tries the cuts in combinations (the warehouse's Excel plan: 20 positions)

Reported on the Excel request sheet of DEC-26: NVF-0239ZS09 (380 pcs) ends with a pallet of **124 pcs = 64 + 60**, and the **4 pcs of AVH-0259ZS02 can go on it** (60 + 4 = 64 = a full pallet). The warehouse's own plan is 20 skids = 20 positions of the 40HC (40 pallets); the app still said 21.

- Cause: v3.31 cut the "doubled" remainder rows one at a time and kept a cut only when it helped on its own. Here neither cut helps alone: with ZS09 cut, the 36 pcs of NVF-0029ZS05 that shared a Mix Pallet with the 4 pcs now stand alone; only together with the second cut (AVH-0529ZS03: 60 = 48 + 12, and its 12 pcs + the 36 pcs of NVF-0029ZS05 = one full pallet of 48) does the floor use go down.
- Now the cuts are tried **in combinations** (smallest set first; with more than 5 such rows, one more row each time). The best result is kept only when it is better than before (positions over capacity, positions used, pallets); otherwise everything is undone. A time budget of 1.5 s stops a very big plan early. Still only while the floor is over capacity; a plan that fits, Manual pallets and the switch "ล้นตู้ → ตั้ง Stack = Y ให้อัตโนมัติ" (off) are as in v3.31.
- Result on the Excel order (Actual WH Qty 60 and 1,056): **20 / 20 positions, 40 pallets, nothing outside the container**, the same skids as the sheet: ZS09 60 + ZS02 4 on one pallet, AVH-0529ZS03 12 + NVF-0029ZS05 36 on one pallet. The order of the earlier screenshot (42 pallets) stays at 21, its minimum.
- Part Master to check (not changed): NVF-0239ZS09/XNJP has **Pallet H 92.7 cm** for 64 pcs (16 cartons of 26.9 cm = 4 layers, so about 120 cm; NVF-0239ZS0A says 122 and the Excel pair is 239 cm). The app takes 92.7 cm for the pallet.
- Tests: `tests/fillcombo332.test.js` (new: the Excel order, the earlier order, a plan that fits, the switch off).

No database change in v3.32.

## v3.31 – Overflow: the cartons left alone on a Stack = Y top pallet go into the Pallet เศษ

Seen on the order of 9 Dec 2026 (12 Models, 40HC = 20 floor positions): after Stack = Y and the 2-high pairing the plan still needed **22 positions** and two pallets stood outside the container (#15 and #20 in the 3D view).

- Cause: a Stack = Y Model whose quantity is not a whole number of pairs ends with a last pallet carrying the rest **on top of a full pallet**. NVF-0239ZS0A (324 pcs) had a top pallet with **one carton (4 pcs), 39.9 cm high**. That row is "doubled", so it could never join a Mix Pallet, and the nearly empty pallet took a floor position of its own while the Mix Pallet of the same-size Model NVF-0239ZS09 had room.
- Now, **only while the floor is still over capacity** (after Stack = Y and the 2-high pairing were tried), such a row is cut into a full pallet and a remainder. The remainder goes through the same Mix grouping as every other Pallet เศษ (same / similar carton size first, up to 130 cm). One row at a time, smallest remainder first; a cut is **kept only when the floor use goes down** (positions, then pallets), otherwise it is undone. The green note on the floor status says what was moved.
- Result on that order: **22 → 21 positions / 20**, the 4 pcs ride in Mix Pallet 1, and only ONE position (a pair of two Pallet เศษ, #23 ▲ #25) is still outside. **21 is the lowest possible** for this order: it needs 42 pallets (36 full + 6 remainder pallets, the 49 + 15 + 16 cartons of the remainders cannot be packed into fewer), and 42 pallets stacked 2-high need 21 positions. The rest has to go in a second container or by Slide.
- A plan that fits the floor is never touched; Manual pallets are never cut; the switch "ล้นตู้ → ตั้ง Stack = Y ให้อัตโนมัติ" (off) switches this off as well. Quantities per Model are unchanged.
- Tests: `tests/fillrem331.test.js` (new: the real order, a plan that fits, the switch off).

No database change in v3.31. Depends on v3.30 (PR #53).

## v3.30 – Mix Pallet: a Pinwheel of 4 also when several Models wait for the pallet

Seen on the order of 9 Dec 2026 (12 Models): NVF-0139ZS07/XNEU (carton 64 × 44.6 cm) was laid **3 per layer (Split, 70.77%)** although **4 fit as a Pinwheel (94.36%)**, the same as the Part Master (48 pcs = 16 cartons = 4 layers × 4). The Mix Pallets came out at 151 / 179 / 317 cm.

- Cause: the Pinwheel of ONE Model was only offered when the layer held a single Model. When other Models waited for the same pallet, only Column / Split / Zones were tried.
- Now a layer of several Models also tries each Model's Pinwheel (4 cartons turned around the centre). It is taken **only when it carries more cartons** than every other pattern, so every layout that was already best stays the same; the other Models go to the next layer.
- On that order every full layer of the 64 × 44.6 cm cartons is now a Pinwheel of 4 and every Mix pallet is at most 123 cm.
- Tests: `tests/pinwheel330.test.js` (new: the layer packer and the real order). `tests/sketch.test.js` now clicks Stack one pallet at a time and lets the page settle between clicks, as in the browser. About 45 clicks in one synchronous loop piled up the page's DOM-change records (~60 MB per click) and ran out of memory in the test runner. The app itself is not affected.

No database change in v3.30.

## v3.29 – the site address moves to the GitHub Organization `ptm-warehouse`

The address contained the personal GitHub account name (`nattapongfc11-max.github.io/…`). GitHub Pages addresses are always `<owner>.github.io/<repository>`, so the name can only change by moving the repository to a new owner: the Organization **ptm-warehouse** → `https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/`.

- **The code now works on both addresses** (no address is hard-coded any more): the link in the sign-up confirmation e-mail returns to the page the app is running on (`clcSiteUrl()` in `supabase.js`), and the Edge Functions `users` and `photos` accept both origins (`https://nattapongfc11-max.github.io` and `https://ptm-warehouse.github.io`). Manifest and Service Worker use relative paths and need no change.
- **Not done by code (owner steps):** create the Organization, transfer the repository, Supabase URL Configuration, Cloudflare R2 CORS, redeploy the two Edge Functions (or set their `ALLOWED_ORIGINS` secret) — the ordered checklist is in `docs/OFFICIAL_URL.md`.
- Tests: `signup` (the e-mail link returns to the current address, old and new), `photos` / `createuser` (new origin allowed, foreign origin refused).

No database change in v3.29.

## v3.28 – Pallet Allocation: Pallet Dimension Calculation + 3D for every pallet · one "Print Slip & Sketch" button · column / box sizes · Mix gross once · Net kg on the Slip · full-width page

Requested on WH Calculate (Shipment Order Record) · 3 Pallet Allocation.

- **"Mix Pallet Dimension Calculation" → "Pallet Dimension Calculation".** It now has a card (Layer table + 3D picture, drag to rotate) for EVERY physical pallet in Pallet Seq order, not only Mix pallets / Pallet เศษ: a full pallet or a part pallet of ONE Model is laid out layer by layer with the same layer packer, using the same cartons-per-layer figure as its height and its Sketch (`soloPalletGroups()`); a Stack = Y position of one Model gives 2 cards (bottom, top). Hide / Show Pallet Dimensions hides / shows all cards. When a Part Master record does not add up (e.g. DMH-Z5350BT02/XNCS: 142 cm vs 13 + 3 layers x 35.5) the card says so; the pallet H in the allocation row is not changed.
- **One button "Print Slip & Sketch"** (replaces "Print Shipment Slip" and "Print Sketch"): one click opens ONE print window / one PDF with the Shipment Detail Slip (A4 portrait) followed by the Loading Sketch (A4 landscape, 1 or more pages; named page `@page sk`). A Carton load has no sketch and still prints the slip only (its own button). `printShipmentSlip()` / `printSketch()` still exist; the Print Sketch button inside Plan Detail and the Booking dialog is unchanged.
- **Column "Separate Type Model" → "Model"**; the Model box is wider (200 px) and the Pallet D × W × H boxes are wider (60 px) so a whole code / number shows.
- **Gross Weight of a Mix pallet** is shown once: the total of the pallet on its FIRST row, blank on the next rows of that pallet (screen and Slip; Net stays per row; every total is unchanged).
- **Shipment Detail Slip:** new **Net kg** column (before Gross kg) and the total Net kg in the TOTAL row.
- **Full screen:** the page content is no longer limited to 1360 px; it uses the whole screen width.
- Test: `tests/ui328.test.js`; older tests follow the new header / column / button names (calc, slip319, sketch, nav320).

No database change in v3.28.

## v3.27 – PTM-261203-S-006: one "cartons per layer" figure for the height and the drawing

Reported on PTM-261203-S-006: the system calculated 4 cartons per layer (a 206.5 cm pallet) but 6 really fit on one layer.

- **Cause.** For a one-Model pallet the app took the cartons per layer from the Part Master only: (Qty/Pallet ÷ pcs per carton) ÷ layers. DMH-Z5350BT02/XNCS says 72 pcs = 18 cartons on a height of 142 cm = 4 layers of 35.5 cm, i.e. 4.5 cartons per layer. The height used 4.5 (23 cartons → 6 layers = 13 + 6 x 35.5 = 206.5 cm), the drawing rounded it to 5 (Layer 1–4 x 5, Layer 5 x 3), while the packer on the 110 x 110 pallet puts 6 of that 53.7 x 34.4 cm carton on a layer (2 x 3, no overhang): 6 + 6 + 6 + 5 = 4 layers = 155 cm.
- **Now one figure for both** (`pmPerLayer()`): the Part Master figure when it is a whole number (every consistent record is unchanged); when it is not (4.5), what the carton allows on the pallet, never below the Part Master average. S-006 = 92 pcs on one pallet → H 155 cm, "Layer 1–3 · 6 ctn", "Layer 4 · 5 ctn".
- **`pmBaseMissing()`** (v3.26 "load only" rule) now also requires the record to hang together; 142 = 4 x 35.5 with 4.5 cartons per layer is not treated as a load-only height, so no 13 cm is added to it.
- **Part Master is not changed.** DMH-Z5350BT02/XNCS (and DMH-Z5350BT02/XNRC, also 72 pcs on 142 cm) should be checked by the warehouse: 72 pcs = 18 cartons vs 96 pcs = 24 cartons (4 layers x 6, the same carton on sibling records) and the pallet height. A full standard pallet of such a record still uses the Part Master height until it is corrected.
- Saved plans keep their stored heights until their rows are recalculated (open the plan, change / re-enter a Qty/Pallet, Save).
- Test: `tests/perlayer327.test.js`.

No database change in v3.27.

## v3.26 – PTM-261203-S-005: Layer 3 laid as a Pinwheel · the 13 cm pallet added to a "load only" Part Master height

Reported on PTM-261203-S-005 (Manual Mix of 4 Models, 24 cartons, plus Full pallet 1 of DEH-S4250BT/XNGS).

- **Layer 3 = Pinwheel (like the FH-S725BT x 8 photo).** The incomplete TOP layer of that pallet (S5250 x 5 + S4250 x 1 + FH x 2) was drawn as "Zones" (blocks side by side). It is now four arms turned around the centre: arm 1 = S4250 + S5250, arm 2 = S5250 x 2, arm 3 = S5250 x 2, arm 4 = FH x 2. Same height (133.9 cm), every carton placed, nothing hangs over the pallet, and the layer is smaller (107.2 x 104.4 cm instead of 112.8 x 104.4).
  - New `mixClassPinwheels()`: the arms of one pinwheel may be different carton sizes; Models with the same carton size share arms. It is only tried for the layer that takes ALL the cartons left (the top layer), for 4 to 16 cartons, and only when the play between two arms is at most 5 cm (`MIX_PIN_GAP`); otherwise the old patterns apply. Full layers are not changed (Layer 1 stays a Column of X7850 x 8, Layer 2 the FH Pinwheel).
  - The area comparison of two layouts now ignores float noise (0.5 cm²) so that the next rules (symmetry, void, overhang) decide.
- **13 cm pallet added to a "load only" height.** A Part Master pallet height normally includes the 13 cm pallet (13 + layers x carton height). DEH-S4250BT/XNGS holds 129.9 = 3 x 43.3 (the cartons alone), so Full pallet 1 showed 130 cm. `pmBaseMissing()` recognises such a record (height = whole layers within 0.5 cm and NOT 13 cm + whole layers, a real pallet size >= 60 cm) and the calculation adds the 13 cm: **129.9 -> 142.9 cm**. A partial pallet of that Model is now 13 + n x 43.3 (before: 13 + n x 38.97).
  - **Part Master is not changed.** Records where the 13 cm is already inside (about 1,400 of them), loose-carton records (pallet = the carton) and heights that match neither pattern (about 2,100) are used exactly as before.
  - Saved plans keep their stored heights until their rows are recalculated (open the plan in Shipment Order Record and change / re-enter a Qty/Pallet, then Save).
- Test: `tests/s005v326.test.js` (the real S-005 cartons, the rule, the app flow); the shared test fixtures with a 125 cm pallet now use 28 cm cartons (13 + 4 x 28 = 125) so they stay "13 cm included".

No database change in v3.26.

## v3.25 – Weights and dimensions are shown as whole numbers

Weights (kg) and dimensions (cm) no longer show decimals in the plan screens and print documents: 61.9 × 42.8 cm is shown as 62 × 43, 133.9 cm as 134, 788.4 kg as 788.

- **Display only.** Part Master values, allocations and saved plans keep their exact decimals, so every calculation (layers, heights, fit checks, container length, payload) is unchanged. A Pallet D / W / H box shows the rounded number, and what you type in it is stored exactly as typed.
- **Where.** WH Calculate (Pallet Allocation, Summary, Mix Pallet panel, Carton Allocation / Carton Auto, 3D labels), Plan Detail, Shipment Slip, Print Sketch, Delivery Note, Delivery Booking and the Stack table. One helper `fmtI()` (and `rdI()` for input boxes) does it.
- **Kept with decimals on purpose.** CBM (m³), percentages, quantities, the Net kg/PC unit weight and the Part Master list (master data, so a wrong 0.1 cm is still visible there).
- Test: `tests/round325.test.js` (helpers, the allocation table and its input boxes, Summary, Slip, Print Sketch, Plan Detail, Mix panel, Part Master list unchanged); `tests/sketch.test.js` now expects the footprint as 62×43.

No database change in v3.25.

## v3.24 – Mix Pallet: the incomplete layers on top are merged into one layer (height gap > 8 cm allowed)

Reported case (PTM-261203-S-005, a Manual Mix Pallet of 4 Models, 24 cartons): Layer 3 held 6 cartons of 43.3 cm and Layer 4 only 2 cartons of 34.3 cm, so the pallet was 168.2 cm high, although all 8 cartons fit on ONE layer (placing them by hand works). The 8 cm rule ("cartons of one layer differ in height by 8 cm at most") kept them apart because 43.3 − 34.3 = 9 cm.

- **Top layer exception.** The incomplete layers always end up on TOP of the pallet and nothing stands on them, so a shorter carton there only leaves air above it. When **all** the incomplete layers fit together into **one** layer, they are merged into that one layer even if the carton heights differ by more than 8 cm (the layer is as high as its tallest carton).
- Only ONE resulting layer is accepted. If they would need two layers, nothing changes (the lower one would carry a layer again, so the 8 cm rule still applies there). Full layers and layers within 8 cm are packed exactly as before.
- Such a pallet is marked "ชั้นบนสุดสูงไม่เท่ากัน · ซ้อนเป็นตัวบนเท่านั้น" (top layer uneven · can only be the top of a stack): no Pallet is stacked on it. The layer row shows the "สูงต่าง N cm" chip with an explanation.
- The reported pallet: 4 layers / 168.2 cm → 3 layers / **133.9 cm** (X7850 × 8 · FH × 8 · S5250 × 5 + S4250 × 1 + FH × 2 on top). Still above 130 cm, so an automatic group would still be split into two pallets; a Manual "1 Physical Pallet" stays one pallet with the warning.
- Test: `tests/toplayer324.test.js` (the real cartons, the cases that must not change, the Mix card in Standard / English / 日本語).

No database change in v3.24.

## v3.23 – Mix Pallet: same / similar carton size first

Before, every remainder pallet (Pallet เศษ) of the plan was put into ONE Mix group and then cut by height, so cartons of different sizes were mixed even when a same-size partner existed.

- **Same / similar size first.** Remainders whose cartons have the same or a similar size share a Mix Pallet. Similar = every side within **3 cm or 8 %** (D and W may be swapped, a carton turned 90° is the same size).
- Inside a same-size group whole Models are kept together on a pallet (no Model cut into pieces) when that needs no more pallets than cutting the group by height; otherwise the group is cut by height as before.
- **Then other sizes.** A remainder with no same / similar size is mixed with the **nearest** other size, as long as the Mix Pallet stays within 130 cm; if nothing fits it stays alone (Pallet เศษ).
- Applies when the plan is calculated (Recalculate, Actual WH Qty, adding / pasting Models) and when a Stack setting changes. Manual pallets and a Manual Mix Pallet are never regrouped.
- Example: S4250 + S5250 + X7850 (28.2 × 46.4 × 43.3) form one Mix Pallet; FH (29 × 50.8 × 34.3) stays on its own because together they would be 168 cm.
- The rule is shown in the Mix Pallet Dimension Calculation panel. Test: `tests/mixsize323.test.js`.

## v3.22 – a Manual Mix Pallet stays ONE pallet

When several Models were put on one pallet with **＋ Add Manual Pallet Row → รวมเป็น Mix Pallet เดียว (1 Physical Pallet)**, the 130 cm rule for automatic Mix groups split it again into Mix Pallet 1, 2 … (e.g. 4 Models, 24 cartons ≈ 168 cm became two pallets).

- A Manual Mix Pallet is now locked as **one** Physical Pallet (`mixLock`); it is never split automatically, also after Recalculate, Actual WH Qty or a typed Qty/Pallet.
- If it is taller than 130 cm the page keeps it as one pallet and warns: a toast when it is added, and the Mix Pallet card says "Manual · 1 Physical Pallet not split automatically · above 130 cm (check the container height / stacking)". The pallet is still checked against the container height; Save stays allowed when it fits.
- Automatic Mix groups (remainder pallets) are split above 130 cm exactly as before. **Clear Manual Pallets** returns to the automatic arrangement.
- "Separate pallet per Model" mode is unchanged. Test: `tests/manualmix322.test.js`.

## v3.21 – Manual Pallet keeps its quantity when the plan is recalculated

A pallet set by hand is now **locked**. Before, any recalculation (Recalculate, typing an Actual WH Qty, adding a Model, pasting from Excel, changing a Stack) rebuilt every pallet from the Part Master and the quantity typed into a Manual pallet was lost.

- **Manual pallets** = rows made with **＋ Add Manual Pallet Row**, or any row whose *Qty/Pallet* is typed in the table (the cell is marked orange). Old saved rows with the remark "Manual" count too.
- On every recalculation the Manual pallets are kept exactly as set; the automatic pallets only take the **remaining quantity** of each Model (Shipment Qty − Manual qty), so each Model total still equals its Shipment Qty. Net / Gross / cartons / height follow the Manual quantity.
- A Manual pallet on a **Stack = Y** Model above one pallet's capacity is now a stacked pair (Stack = Y, taller), as the automatic pallets are.
- A Manual **Mix Pallet** keeps its group; the automatic remainder group never takes the same name.
- If the Manual quantity of a Model is more than its Shipment Qty, nothing is dropped; the automatic pallets get 0 and a warning is shown.
- New button **↺ Clear Manual Pallets** (shown only while a Manual pallet exists): removes all Manual pallets and arranges the plan again from the Part Master.
- Test: `tests/manual321.test.js`.

## v3.20 – menu order · "WH Calculate" is now "Shipment Order Record" · Net / Gross weight per Pallet

- **Menu order:** ▦ Dashboard · ▤ Shipment Order Record · ◫ WH FG · Dimension · ☑ Logistics · Schedule · ⛟ Delivery Booking · ◷ Loading History · ◈ Management Overview · ▣ Part & Packing Master · ⌖ Destination-Port · 👥 Users (admin). Only the order of the buttons changed – page ids, permissions and links are the same.
- **Renamed ▤ WH Calculate → ▤ Shipment Order Record** (menu, page heading, the Plan Detail button *เปิดใน Shipment Order Record*, Loading History subtitle, EN / 日本語). The *WH Calculate Qty* column of Shipment Model Input is a different thing and keeps its name. Older README sections below still say "WH Calculate" for this page.
- **Pallet Allocation weights (Shipment Order Record, Pallet loading):** **Net Weight kg/Pallet** (น้ำหนักชิ้นงาน = product weight) and **Gross Weight kg/Pallet** (น้ำหนักชิ้นงาน+Pallet). The third weight column **Gross incl. Tare is removed**: the Gross column now shows what that column showed – the Part Master Gross Weight/Pallet pro-rated to the row's qty **plus the 7 kg Pallet** (one Pallet per physical pallet; a Mix Pallet carries it on its first row only). Nothing in the calculation changed, so Container Summary (Net / Gross / Tare Applied), the Slip, Plan Detail, payload and stacking checks give the same numbers; the column now adds up to Total Gross Weight.

No database change in v3.20. Tests: `tests/nav320.test.js` (new). Service-worker cache `clc-shell-3.20.0` – hard-refresh (Ctrl+Shift+R) once after the deploy.

## v3.19 – Plan Detail shows the Slip's Pallet Allocation Detail · Shipment Detail Slip on ONE A4 page

**WH FG · ยืนยัน Dimension → Plan Detail → Pallet Allocation Detail.** The table is now the one printed on the Shipment Detail Slip: *No. · Model No. · Stack (Y · Stack ×2) · Qty/Pallet · Pallet Seq · Pallet No. · D × W × H · Gross kg · Remark* (**Pallet เศษ** / **Mix Pallet N** badges + the remark typed on the Model), colour-banded per Model, with a **TOTAL** row (qty · pallets · CBM · gross). Slip and Plan Detail call the same builder (`allocDetailHtml`) and the same style text (`ALLOC_CSS`), so they cannot drift apart. The old Plan Detail columns (Packing Model, Net, Gross / Pallet) are not shown any more. Carton plans keep the Carton Allocation table.

**Shipment Detail Slip fits one A4 page.**
- Compact page: smaller logo/heading, **Shipment Information in 2 rows of 9 tiles** (Plan ID tile dropped – it is the big code in the header; label is now *Delivery Time (UTC+7)*), tighter Shipment Model Detail, Remark and signature block.
- **Type size follows the rows.** `slipFitTier(models, pallet rows)` picks the biggest of 6 steps whose page height fits 277 mm: row type 13 / 12 / 11 / 10 / 9 / 8 px (Model Detail 10.5 → 8 px). Examples: 8 Models / 15 rows = 13 px · 7 Models / 20 rows = 12 px · 8 / 25 = 10 px · 12 / 30 = 9 px · 8 / 45 = 8 px. The heights (`SLIP_FIT`) were measured in Chrome's print layout and follow a straight line exactly (height = base + Models × m + rows × a).
- The print window re-measures the real page when it opens (`SLIP_FIT_JS`) and steps further down if a long Remark or Description wrapped – so a slip never spills a few lines onto page 2. Beyond ≈ 50 pallet rows even the smallest step is too tall and the table continues on page 2 with its header repeated.
- Carton plans use the same table style and steps.
- If you change the Slip CSS, re-measure `SLIP_FIT` (print 3 sizes of plan to PDF in Chrome and fit the page height); the print-window check keeps the output safe in the meantime.

No database change in v3.19. Tests: `tests/slip319.test.js` (new), `slip318` / `plandetail` / `loadingtype` updated. Service-worker cache `clc-shell-3.19.0` – hard-refresh (Ctrl+Shift+R) once after the deploy.

## v3.18 – Shipment Detail Slip: Remark column, larger Pallet Allocation, no Stack Pallet · delivery date from Logistics Firm

**Pallet Allocation Detail (Slip)**
- **Remark column** per pallet row: a coloured badge **Pallet เศษ** (remainder pallet) or **Mix Pallet N** (every row of the same Mix Pallet carries the same number), plus any Remark typed on the Model. The badges come from the same `palletInfoOf()` that draws the "Pallet เศษ / Mix Pallet N" chips in WH Calculate, so the Slip and the screen cannot disagree. EN / 日本語 print the badge in English (`Remainder pallet`, `Mix Pallet N`); typed remarks are printed as typed.
- **Larger type** for readers over 40: the section title is 17 px and the table is 12.5 px (was ~10 px), with taller rows; Model No. never wraps. Plans with more than 14 / 20 rows step the size down (`sm1` / `sm2`) so the table still fits A4 and the header repeats on page 2.
- **Shipment Information is compact** (smaller tiles and the KPI strip) to give the room to the allocation table.
- **Stack Pallet section is no longer printed** on the Slip. The **Stack** column of the allocation table (`Y · Stack ×2`, ▼ / ▲ tags) is kept, so the stacking is still visible row by row.

**Delivery date ("วันที่ส่ง")**
- The date shown as delivery / ETD PTM is the **Logistics Confirm Schedule (Firm)** = the first Forwarder round's ETD PTM Date + time. The *Log Request Container Date* (`#reqDate`) is **no longer used as a delivery date** – it stays on the Slip only as "Request date".
- If Logistics has not confirmed, the plan shows the status **Wait Log Confirm Schedule** (Slip ETD cell, Print Sketch, Booking list, Plan Detail, history) and Delivery Time prints `-`.
- **Delivery Board:** plans without a confirmed date are not placed on any day; they appear in a new **Wait Log Confirm Schedule** group (new legend status, counter and upcoming chip). Saving a plan with no confirmed date shows a toast explaining it.
- Kept on purpose: plans saved before v3.10 that only have the old `etd` field keep using it as a fallback; Delivered / Cancelled plans without a date are not listed as waiting; the **Plan ID** date code (`planIdDay`) and the "Requested ETD PTM" text in the Forwarder Booking Request e-mail are unchanged.

No database change in v3.18. Tests: `tests/slip318.test.js` (new), `tests/delivery.test.js`, `tests/planid.test.js`, `tests/layout35.test.js` updated for the new rules. Service-worker cache `clc-shell-3.18.0` – hard-refresh (Ctrl+Shift+R) once after the deploy.

## v3.17 – app icon with the Pioneer logo

The CLC app icon (desktop / home-screen shortcut, install dialog, notifications, browser tab PNG) now carries the **Pioneer wordmark** in white above the container panel; the container panel and the letters **CLC** are unchanged in colour (brand red `#A90533`, yellow strip).

- Files: `icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (full bleed, artwork inside the 80 % safe zone), `apple-touch-icon.png` (180 px, iOS rounds the corners itself) and `icon-32.png`. File names and `manifest.webmanifest` are unchanged.
- Source: `icons/icon-source.svg` (vector, text already converted to paths). To rebuild every PNG from the design: `python3 icons/build-icons.py` from the repo root (needs Pillow, fontTools and `rsvg-convert`); the wordmark is read from `PIONEER_LOGO` in `index.html`.
- Installed apps: the new version (3.17.0) re-downloads the icons. Chrome / Edge refresh the icon of an installed app by themselves after the next start (it can take a day); if the desktop shortcut still shows the old icon, uninstall the app (⋮ → *Uninstall CLC*) and install it again. Android / iOS: remove the icon from the home screen and add it again.
- The small inline SVG favicon of the browser tab (letters CLC only) is unchanged: the wordmark is not readable at 16 px.

Tests: `tests/pwa.test.js` reads the pixels of the icons (white wordmark above the container panel on every icon, transparent / full-bleed corners, safe zone).

## v3.16 – Carton: Auto only (Basic v3.13 and the Loading Standard removed) · payload blocks Save

**Carton is now calculated by Auto and nothing else.** The *Carton calculation rule* selector and the whole **Loading Standard (CLC-STD-1.0)** panel (inputs, ten validations V1–V10, result card) and **Basic (v3.13)** were removed from WH Calculate → Carton. What stays:

- the Carton Allocation table, the **Carton Auto layout** result (length used / free, floor filled %, holes %, loading order from the head, 3D blocks) – unchanged from v3.15;
- the *Max carton layers* field and the collapsed **Optional limits per Model** (carton may be turned, max layers, BCT, safety factor) – they only lower the layers Auto uses; empty = not used;
- the door check and the container payload, now read from a small built-in table per container type (`CARTON_CONT`: 20 GP 28,180 kg · 40 GP 28,750 kg · 40 HC 28,600 kg payload; 45 HC / Other have no record → no door / payload check).

**Save is blocked in two cases** (the *Save Loading Plan* button is disabled and the message says why):

1. the cartons do not fit the **container length** (as before – the message says how many CTN have no room);
2. the **gross weight is above the container payload** (new in v3.16; in v3.15 it was only a red note). The status line and the Auto result card show *Gross weight above the container payload · Save is blocked* with both figures.

**Plans already saved.** Nothing in the database changes. A plan saved with Basic, with the Loading Standard (v3.14) or before v3.15 **opens with Auto** and is recalculated – its layout and length can differ from what it showed before. Its stored `summary` (CTN, weight, CBM, length used) stays as it was until the plan is saved again. From a Loading-Standard plan only the per-Model limits (carton may be turned, max layers, BCT, SF) are kept (read from `p.loadStd.skus`); every other Standard input (clearances, reserves, equipment, securing, position, container plate …) and `p.summary.std` are ignored. New and re-saved Carton plans store the limits in `p.cartonLimits` (only when something was typed) and the result in `p.summary.auto`; `p.cartonRule`, `p.loadStd` and `p.summary.std` are no longer written.

Tests: `tests/cartonauto.test.js` (engine + Auto-only WH Calculate, payload blocks Save, old plans, languages) and the Carton part of `tests/loadingtype.test.js`; `tests/loadstd.test.js` and `tests/loadstd-ui.test.js` were removed with the Standard.

## v3.13 – Calculated Loading Type: Pallet / Carton

> **v3.16:** the *Carton* rules below (rows laid one Model after another = "Basic") were replaced by Carton Auto. The Pallet / Carton selector, the carton data, the weights / CBM rules and the Save block over the container length are still valid.

Section 3 of **WH Calculate** has a new selector **Calculated Loading Type**:

- **Pallet** (default) – the existing logic, unchanged (pallet allocation, Mix Pallet, Stack, 7 kg tare per physical pallet, floor positions, pallet 3D). Plans saved before v3.13 are Pallet plans.
- **Carton** – the cartons are loaded loose on the container floor, **without pallets**.

Carton rules (all figures come from Part Master carton data):

| Item | Rule |
|---|---|
| CTN | qty ÷ Qty/CTN, rounded up (a part-filled last carton counts as a carton) |
| Net weight | Net kg/PC × qty |
| Gross weight | Net + packing weight of every carton (Gross kg/CTN − Net kg/CTN); **no Pallet Tare** |
| CBM | CTN × carton D × W × H |
| Fit in the container | cartons stand upright (carton H vertical), the base may be turned; rows run across the width, Models follow one another from the head of the container; per Model the orientation that uses the least length wins; layers = container height ÷ carton H (or the optional **Max carton layers**) |
| Over the length | the Save button is blocked and the message says how many CTN have no room (same idea as the pallet floor check) |
| Not used | pallet size, Stack, Mix Pallet, pallet stacking, the pallet auto-stack |

A Model without carton data in Part Master is flagged and left out of the length check (Save stays allowed). The last row of a Model counts as a whole row, so the length is a safe estimate. Switching Pallet ⇄ Carton never loses pallet data: the Carton view is calculated from the Models.

What changes with the type: the Allocation block (Carton Allocation table), Container Summary (Physical Pallet 0, Tare 0 kg), Simulate Layout (3D block per Model, red blocks outside the container for what does not fit), saved plan (`loadingType`, `cartonMaxLayers`; `summary.pallets = 0`, `tare = 0`, `ctn`, `lenUsed`, `lenCap`), **Plan Detail** (Carton Allocation), **Shipment Slip** (Carton Allocation Detail), **Delivery Note** (Carton column), Booking Request text and the plan lists (Pallet column reads "Carton"). **Print Sketch** is Pallet only. No database change (the type travels inside the plan payload / summary JSON); `supabase.js` is unchanged. Test: `tests/loadingtype.test.js`.

## v3.15 – Carton Auto · standard Pallet patterns

> **v3.16:** Auto is now the only Carton rule (the *Basic* and *Loading Standard* options mentioned in part 1 were removed) and a gross weight above the payload blocks Save. Part 2 (Pallet patterns) is unchanged.

**1 · Carton: "Auto" (the new default, nothing to enter).** *Carton calculation rule* now offers **Auto · Basic · Loading Standard**; a **new** Carton plan starts with Auto. Auto uses only the Part Master data (carton D × W × H, Qty/CTN, gross kg) and simulates the loading:

- the **biggest carton (volume) goes first, innermost against the head of the container**, then the next biggest – whatever the order of the Models in the shipment;
- every Model stands **upright, all its cartons facing the same way**, in as many layers as the container height and the door allow (the *Max carton layers* field, a declared layer cap or BCT ÷ SF only lower this – they sit in a collapsed **Optional limits per Model** block);
- cartons are placed as **stacks**; each stack goes to the free corner nearest the head, so the strip beside a wall, the end of a half-built wall and every pocket is **filled before the load grows towards the doors**. The direction of each Model and the way of starting it (into the pockets / behind the last block) are tried; the **shortest load with the fewest holes** is kept. Same data = same layout (no clock, no random);
- result: length used / free, **floor filled %, holes inside the load %**, volume, gross weight against the container payload (type default), centre of the load, the loading order with the zone of every Model measured from the head, and a 3D picture of straight blocks (labels show Model, CTN and zone). Cartons that do not fit are shown outside the container; **over the container length blocks Save** (as before). A gross weight above the payload is a red note, Save stays possible.
- Auto is never longer than loading the Models one after the other (Basic, v3.13): about 15 % shorter on 200 random shipments.

Engine: `/*CARTONAUTO-BEGIN*/ … /*CARTONAUTO-END*/` in `index.html` (pure, mm). **Basic** (v3.13) and **Loading Standard** (v3.14) are unchanged and still selectable. The rule is stored in the plan (`p.cartonRule`); plans saved **before v3.15 open with Basic**, so their numbers do not change. The result is in `p.summary.auto`. No database change.

**2 · Pallet: standard patterns.** A Pallet layer is now built from straight blocks of identical cartons in a standard pattern – **Column** (one block), **Split** (2–3 blocks, one turned 90°), **Pinwheel** (4 blocks around the centre) or **Zones** (one block per Model when Models are mixed) – never staggered or free-form. Every second full layer is **turned 90° (Pinwheel: mirrored)** so the cartons cross the joints of the layer below; an incomplete layer is one compact block in the middle; the Mix Pallet card shows the pattern and interlock chips. Counts per layer, the 116 cm envelope, heights and the even-layer rule are as in v3.6–v3.12. Tests that encoded the old donut / free-gap behaviour were updated on purpose.

Limits: Auto places cartons upright only (no lying cartons) and never stacks one Model on top of another; the open height above a short stack is not used. Use the Loading Standard rule for clearances, weight reserve, centre-of-gravity and securing checks.

Tests: `tests/cartonauto.test.js` (hand-calculated engine cases, 200 random plans, WH Calculate, save / reopen, old plans, languages) and `tests/palletpattern.test.js`.

## v3.14 – Carton Container Loading Standard (rule set CLC-STD-1.0) — *removed in v3.16 (history only)*

> **Removed in v3.16.** The Loading Standard, the *Carton calculation rule* selector and the files `tests/loadstd*.test.js` no longer exist; Carton is calculated by Auto only. The text below is kept as a record of what v3.14 did.

Implements the engineering document *CLC World-Class Carton Container Loading Standard* in **WH Calculate → Carton**. A new selector **Carton calculation rule** chooses:

- **Basic** (default) – the v3.13 length check, exactly as before.
- **Loading Standard** – layers and orientations follow the standard and the plan is checked by ten validations (V1–V10), each PASS / WARNING / FAIL with a reason code `V<nn>-<P|W|F>-<nnn>`.

What the Standard does (all in `index.html`, between `/*LOADSTD-BEGIN*/` and `/*LOADSTD-END*/`: one pure engine, mm and kg, no DOM):

| Area | Rule |
|---|---|
| Orientation (Section 6) | per Model: *upright, no turn* · *upright, base may turn* · *any* (six orientations) · *not set* = the recorded orientation only. A carton must pass the **door** (width × height), not only the interior. |
| Layers (F5) | `min(floor(height ÷ carton height), declared max layers, n_BCT)`, `n_BCT = floor(BCT ÷ (SF × m × g)) + 1`, g = 9.80665. **No BCT or SF = top of stack only (1 layer)**; a turned carton is top of stack only (BCT is for the upright carton). |
| Quantity levels (F1–F6, F10) | theoretical (report only) · geometric (P1 one orientation, P2 column-mixed) · weight-limited `floor((P − dunnage − securing − reserve) ÷ m)` · strength-limited · **final = the smallest** |
| Validations | V1 dimension fit · V2 door · V3 payload · V4 max gross · V5 stacking (load path from the real layout) · V6 floor load / forklift axle · V7 mass split (60 %) · V8 centre of gravity (5 % / 10 %, CG height) · V9 securing · V10 loading sequence. Overall = the worst result. |
| Missing data | a field left empty is **not set**: the check says so and can never return PASS. **No default** exists for clearance, payload reserve, BCT, safety factor, road / terminal / vessel limit, equipment or securing. An entered 0 is a value. |
| Container record | type default (20 GP / 40 GP / 40 HC: tare, rating, door) until the unit's own plate is entered and ticked. 45 HC and *Other* have no master data → payload unknown → V3 / V4 FAIL until the plate is entered. |
| Position | *from the closed end* (as the standard's examples) or *centred in the length*: position alone can change a FAIL into a WARNING (Section 14, Example C). |

Pallet mode, the 7 kg pallet tare and plans saved before v3.14 are untouched. The inputs are stored in the plan (`p.loadStd`); the result (rule set, overall, ten checks, reason codes, the inputs used, CG / floor load / gross, a timestamp) in `p.summary.std`. **No database change** – the future Container / Carton / Rules masters (Phase 0–1 of the roadmap) are still to come, which is why the BCT, SF and clearances are typed per plan for now.

Known limits of this version: the plan layout uses one orientation per layer (P1) with Models in blocks; column-mixed / zone-mixed placement (P2 / P3) and stacking one Model on another appear only in the quantity levels and in the engine tests (Example C), not in the drawn plan. Multi-drop sequences, road axle loads, securing balances (sliding / tipping) and the actual-loading record (Module 12) are not computed. The Standard result is a calculation, not an approval: a FAIL is shown on the plan but does not block *Save* (only cartons with no room do).

Tests: `tests/loadstd.test.js` (engine; the expected values are the numbers printed in Section 14 – Examples A, B, C1–C3, D1 and the BCT sensitivity table – plus every "missing input never gives PASS" rule) and `tests/loadstd-ui.test.js` (rule switch, inputs, layout, panel, save / reopen, 3D, read-only user, languages).

## v3.12 – Plan Detail: click a plan row to see the whole shipment

On **WH FG · Dimension** and **Logistics · Schedule**, click a row (or the blue Plan ID) to open a **read-only Plan Detail** window with the same four blocks the warehouse sees in WH Calculate:

1. **Shipment Order** – models, description, Plan Qty / Actual WH Qty / Ship Qty.
2. **Pallet Allocation** – pallet no., skid, models, stack flag, qty, net / gross weight, pallet size (Pallet เศษ and Mix Pallet marked).
3. **Container Summary** – total model, CTN, physical pallet, qty, net / gross weight, CBM, tare, container size and Layer 1 usage.
4. **Simulate Layout** – the 3D container drawing with view presets (isometric, top, side, from door) and the Kraft toggle.

Rules: the numbers come from the saved plan and are calculated with the same engine as WH Calculate (`withPlanCtx` loads the plan, calculates, then restores the form), so the window never edits the plan and never disturbs what is on the Calculate page. Clicking an input, select, button or link inside a row keeps doing its own job and does **not** open the window. The window has **Print Sketch** and **เปิดใน WH Calculate** (only for users who may open plans there). 3D view only – the 2D layer sheet stays in WH Calculate / Print Sketch. No database change; `supabase.js` is unchanged. Test: `tests/plandetail.test.js`.

## v3.11 – install as an app (mobile + laptop), status notifications

**1. Install as an app (PWA).** The site is now installable and opens in its own window / full screen with the CLC icon.

| Device | How |
|---|---|
| Android (Chrome / Edge / Samsung Internet) | press **⬇ ติดตั้งแอป** in the header (or browser menu → *Install app*) |
| Windows / macOS / Linux (Chrome, Edge) | press **⬇ ติดตั้งแอป**, or the install icon in the address bar |
| iPhone / iPad (Safari) | **Share** → **Add to Home Screen** – the button opens a short guide. iOS 16.4 or later is needed for notifications, and only the installed app can receive them |
| Safari on macOS 14+ | File → *Add to Dock* (no button – Safari offers no install event) |

* Files: `manifest.webmanifest`, `sw.js` (service worker), `icons/` (192 / 512 / maskable 512 / Apple 180 / 32 px – a generic container + "CLC" mark, not the Pioneer logo). Everything uses relative paths because GitHub Pages serves the site under `/CLC-WH-Loading-Calculator/`. CSP: `worker-src 'self'`.
* **Offline:** the page shell opens without a connection (network first with a 4 s fall-back to the stored copy). Data is **not** cached: Supabase and R2 are other origins that the service worker never touches or stores, so a stolen / shared device holds no plan data in a browser cache. While offline a yellow bar says the data may be old and nothing can be saved.
* **Updates:** a new `sw.js` waits until the user presses **⟳ อัปเดตเวอร์ชัน** (or the toast *โหลดใหม่*) – an open session is never swapped underneath someone filling in a form. The app checks for a new version every hour and whenever it comes to the front.
* **Release rule:** bump `VERSION` in `sw.js` (= `package.json` version) and keep the `supabase.js?v=N` in `SHELL` equal to the one in `index.html` – `tests/pwa.test.js` fails if they drift.
* Shortcuts (long-press the icon): Delivery Board, Delivery Booking, Logistics · Schedule. `?page=booking` style links open that page after sign-in (only if the user may see it).

**2. Status notifications (🔔 in the header).** Every plan update that arrives from the cloud (realtime, reload, or coming back online / back to the app after > 30 s) is compared with what the page had before:

| Event | Raised when | Default for |
|---|---|---|
| แผนจัดส่งใหม่ | a plan that did not exist before | admin, warehouse |
| เลื่อนวันส่ง (Slide) | new Slide, or a pending Slide gets its date | all |
| ยกเลิกแผนจัดส่ง | Cancel | all |
| ส่งสำเร็จ | booking complete (shows *ส่งช้า* when late) | admin, logistics, viewer |
| สถานะจัดเตรียมชิ้นงาน | WH sets ready / short | admin, logistics |
| ยืนยัน Dimension แล้ว | WH FG saves OK / NG | admin, logistics |
| Forwarder ยืนยัน Schedule | a Logistics Confirm Schedule round is saved / changed | admin, warehouse |
| ต้องยืนยัน Schedule ใหม่ | a Slide after the Schedule was confirmed | admin, logistics |
| ใกล้ถึงเวลาส่ง | within 30 / 60 / **120** / 240 min of the (Slide-adjusted) delivery time – plans with a date but no time are skipped | admin, logistics, warehouse |
| เลยกำหนดส่ง | past the delivery time (≤ 24 h ago), not closed, not cancelled, not waiting for a date | all |

* Each event has its own switch (bell → ⚙); the role only decides the starting set. Settings, list (latest 60) and "already alerted" markers are stored **per user on this device** (`localStorage` key `clc.notify.v1.<user id>`) – not synced between devices.
* **Your own changes never notify you** (`shipment_plans.updated_by` = you, which also covers the realtime echo). The first load after sign-in is a baseline: nothing pops up, only what is due right now is listed. More than 3 events at once → one summary pop-up instead of a burst. Clock events fire once per plan + schedule (a Slide gives a new schedule, so a new alert).
* Where it shows: bell list with unread badge (also in the tab title and the app-icon badge where supported), a toast while the app is in front, and – if switched on under *แจ้งเตือนบนอุปกรณ์* – a system notification while the window is in the background. Tapping it focuses the app on the related page. System notification text follows the selected language.
* **Limit (no server push yet):** notifications are produced by the page itself, so they work while the app is open – including minimised / in the background, subject to the OS (phones may suspend a background tab). When the app is fully closed nothing can be shown; on the next start the list shows what is due. True push while closed needs Web Push (VAPID keys, a `push_subscriptions` table and a sender such as an Edge Function / database webhook) – a production change that is deliberately not part of this release.

**3. Migration.** `supabase/migrations/20261201_forwarder_booking.sql` (v3.10: `plan_delivery_update` accepts `fwd` and `dimApproval`) was applied to the production project on 2026-12-01 and verified (function body, `SECURITY DEFINER`, `search_path`, grants). v3.11 itself has **no database change**.

Tests: `tests/pwa.test.js` (manifest + icons, head tags, CSP, the real `sw.js` run in a sandbox: install / activate / cache strategies / other origins untouched / update / notification click; install button, iOS guide, offline bar, update flow, deep links, languages) and `tests/notify.test.js` (every event kind, own changes, baseline, flood control, role defaults, switches + persistence + per-user isolation, clock events, system notifications, panel, hostile data, languages, and the `supabase.js` wiring with a fake cloud).

## v3.10 – two working pages, Shipment Information without ETD / time, Admin "สร้าง ID", sortable tables

1. **Shipment Information** no longer asks for *FG Ship Container Date (ETD PTM)* or *Delivery Time*: the schedule is the ETD PTM of the **Logistics Confirm Schedule** (v3.9 derivation). Plans saved by older versions keep their stored `etd` / `delivery_time`; a plan without a confirmed schedule is shown on the Delivery Board by its *Log Request Container Date*, and the Plan ID date part of a new plan follows that date.
2. **Page `WH FG · ยืนยัน Dimension (Simulate Container)`** – Plan ID · Request Date · Destination-Port · Port · Type · Models · Pallet · Last updated · Status (Preparation) · Status (Confirm Dimension). The result is chosen in the row (same value as the Delivery Booking dialog), with symbols and a legend; Delivered / Cancel plans are hidden unless ticked; needs plans.slide / plans.edit to change (view only otherwise).
3. **"Forwarder Booking Request" block removed** from the Delivery Booking dialog (Forwarder Name (optional), Booking Request date). A round no longer stores a Forwarder name (`forwarder:''`; Booking Request date = the day the round was confirmed); names already stored are kept as they are. *Forwarder Performance* groups by the stored Forwarder name, else by **Carrier Name**. The ✉ e-mail text helper is still available (button *✉ สร้างข้อความ Booking Request*, now in a small window).
4. **Page `Logistics · ยืนยัน Schedule Delivery (Logistics Confirm Schedule)`** – Plan ID · Request Date · Destination-Port · Port · Type · ETD PTM Date · ETD PTM Time · Carrier Name · Booking No. · Invoice No. · Ref No. · Last updated · Status (Confirm Dimension) · Status (Confirm Schedule). Type in the row, press **Confirm** (needs *ETD PTM Date*): it saves the same round as the Delivery Booking dialog (a pending Slide takes its new date from it), and the Delivery Board follows. What is typed is kept while the table refreshes. The Logistics Confirm Schedule fields also stay in the Delivery Booking dialog as a second entry point.
5. **Admin สร้าง ID (Create ID)** – Users page → **＋ สร้าง ID**: e-mail + temporary password (type one or press *Random*) + role. The account is created already confirmed (no confirmation e-mail) with the role's default permissions, so the person can sign in at once; adjust the permissions afterwards with *สิทธิ์*. Only an admin can do it, the password is never logged or shown again, and an account whose role cannot be saved is removed again. The app has no "change password" screen yet, so the temporary password stays until an admin resets it in Supabase.
6. **Sortable table headers** – click a header to sort, click again to reverse (▲ / ▼); default = **Plan ID high → low**. Applies to Delivery Booking, Loading History, WH FG · Dimension and Logistics · Schedule (numbers are compared as numbers). Other tables keep their order. *Last updated* is shown in Bangkok time.

### Admin สร้าง ID – one-time setup (Edge Function `users`)
Creating an auth user needs the Supabase *service-role* key, which must never be in the browser. The function `supabase/functions/users` keeps it on the server: it first checks that the caller is an **admin** (their own JWT), creates the account with `auth.admin.createUser(... email_confirm: true)` and writes `user_roles` **as the caller** (so the database guards stay in force). `SUPABASE_SERVICE_ROLE_KEY` is provided by Supabase automatically – **no secret has to be created**.
```
supabase functions deploy users --no-verify-jwt --project-ref <project-ref>
```
(`--no-verify-jwt`, same as `photos`: the function verifies the caller itself.) Optional secret `ALLOWED_ORIGINS`. Until it is deployed the button shows “ยังไม่ได้ deploy Edge Function "users"” and nothing else is affected. Tests: `tests/createuser.test.js` (handler with in-memory fakes, the page, the client call, languages).

No database migration in v3.10. Tests: `tests/pages310.test.js` (new: both pages, sorting, Shipment Information), `tests/createuser.test.js` (new); `planid`, `logistics`, `dates`, `delivery`, `smoke`, `forwarder`, `flow39` updated for the removed inputs / fields.

## v3.9 – the confirmed ETD PTM is the schedule, Slide without double entry, Booking Request helper

Closes the three gaps between the shop-floor flow and CLC (still no Forwarder login, no API, no company name):

1. **Confirmed ETD PTM = the Delivery Truck schedule and the KPI baseline.** The *ETD PTM Date / Time* that Logistics types into **Logistics Confirm Schedule** of the **first** Forwarder round becomes the Firm schedule of the trip: Delivery Board day / time, Booking list, "Status vs Plan", On-plan KPI, Management Overview months, printed Shipment Slip / Sketch. It is *derived* in code (`fwdBase()`), so the plan's own `etd` / `deliveryTime` are never rewritten, and a round that is only *requested* (not confirmed yet) changes nothing. Plans without Forwarder data, and plans that were slid before the Forwarder step was used, keep their schedule exactly as before. The Booking dialog shows both the confirmed schedule and the original Key Data date.
2. **Slide takes its new date from the next round — typed once.** For a plan that has Forwarder rounds, *Slide* needs only a reason; the date / time may stay empty. The Slide is saved as **pending** (*รอวันใหม่จาก Forwarder*): the trip stays on its previous day, counts as a Slide, and is not asked to be "Judged" again. Send the new **Forwarder Booking Request** (round N+1) and, when the Forwarder replies, type the **ETD PTM** into its Logistics Confirm Schedule — the Slide's new date / time are filled in from it (and follow later corrections of that round). A date typed by hand still works and also closes a waiting Slide. The KPI baseline stays the first confirmed schedule, so a Slide still counts against the plan. Plans without any Forwarder round: Slide asks for the date exactly as before.
3. **Booking Request helper + status.** *✉ สร้างข้อความ Booking Request* builds an English e-mail text (Shipment · Dimension · Order · Container Assignment, remark, the fields to reply with; a re-booking paragraph after a Slide) that Logistics edits, copies and pastes into their own mail program, or prints as an A4 PDF to attach. CLC sends nothing. The Booking list has a **Forwarder / Dimension** column and a filter (not sent / waiting / confirmed / new request needed / Dimension not confirmed; search also finds the Forwarder's Booking No.); the Delivery Board shows the same chips under the trip status (columns and status symbols unchanged).

Also fixed: saving a plan again from *New Shipment* no longer drops its Forwarder rounds and WH FG Dimension result.

No new database change (v3.8's `20261201_forwarder_booking.sql` is still the only migration for Forwarder data). Tests: `tests/flow39.test.js` (new).

## v3.8 – Forwarder booking (generic Forwarder), Slide = new Forwarder Booking Request, Cancel = performance record

The real on-site route (from `Flow_Program.drawio`, confirmed with the shop floor):
1. **Logistics Key Data** → Shipment Information, Shipment Model Order, Pallet Allocation from the Master.
2. **WH FG confirms the Dimension** (Simulate Container): **OK → Approve**, or **NG → Re-calculate → Approve** — there is *no* second check after a re-calculation (recorded only, never a loop).
3. **Forwarder Booking Request** (by e-mail) → **Forwarder Confirm Schedule** (the Forwarder's e-mail reply) → **Logistics Confirm Schedule**: Logistics types the confirmed information into CLC by hand.
4. **Warehouse**: Prepare part → Delivered Complete.
5. **Slide → back to step 3** (a new *round* of Forwarder Booking Request). **Cancel → the process ends**, but the record is kept for Forwarder Performance.

**The Forwarder is an external service provider, not a CLC user.** It talks to Logistics by e-mail only — there is no Forwarder login / role and no Forwarder API. No company name is hardcoded, prefilled or required anywhere: *Forwarder Name* is optional free text; its suggestion list is built from the names already typed in saved plans.

Delivery Booking dialog (plan payload only — no table change):
- **WH FG · Dimension**: OK / NG · Re-calculate → Approve (`dimApproval`).
- **Forwarder Booking Request · round N** (`fwd[]`): Forwarder Name (optional), Booking Request (date).
- **Logistics Confirm Schedule**: ETD PTM Date, ETD PTM Time, Carrier Name, Booking No., Invoice No., Ref No., Remark. These are stored on the round only — they never overwrite the plan's ETD / delivery time (from v3.9 the first round's ETD PTM is *used* as the schedule and KPI baseline, see above). The Invoice No. is offered in the delivery section while that field is still empty.
- **Forwarder Booking History**: every round, as typed. After a **Slide** the dialog opens a blank round N+1 (nothing carried over) and the Booking list / Delivery Board show *ต้องส่ง Forwarder Booking Request ใหม่*. Plans without Forwarder data behave exactly as before.
- **Slide / Cancel records keep the Forwarder** (round, name, Carrier, Booking No.).
- **Management Overview › Forwarder Performance**: Trips / Delivered / On time / Delay / Slide (times) / Re-booking / Cancel / Outstanding / On plan % per Forwarder name (case-insensitive; plans without a name share one row), plus a **Slide / Cancel Log**. Trips, Delivered, On time and Delay count by the Forwarder of the latest round; Slide by the Forwarder of the round that was slid; Cancel by the Forwarder on the Cancel record.
- Existing Forwarder records are never rewritten or renamed by the app; saved rounds without *Invoice No.* (v3.7 data) keep working.

**Database (run once, by the project owner — Logistics users write plans only through `plan_delivery_update()`, which refuses unknown keys):**
`supabase/migrations/20261201_forwarder_booking.sql` (rollback: `…_rollback.sql`) adds `fwd` and `dimApproval` to the keys that function accepts. The app can be deployed before or after it: Slide / Cancel / Booking never depend on it (the app only sends the new keys when a plan has them); until it is run, a *Logistics* user saving Forwarder data gets a clear message. Admin / Warehouse (`plans.edit`) save the whole plan and are not affected.

## v3.6.1 – Create account / e-mail confirmation

What was wrong (found from the Supabase Auth logs):
- **Confirmation does work on the server** — the e-mail is sent and clicking the link confirms the account. But the link then redirects to Supabase's **Site URL, which is still the default `http://localhost:3000`**, so on a phone/PC the user lands on a dead page and thinks it failed. A second click on the same link gives "Email link is invalid or has expired / One-time token not found" (the token is single-use; mail scanners can also pre-click it).
- Sign-up with an **already registered e-mail** returns a fake "success" (no e-mail is sent), and the app said "Please check your email…".
- An address whose domain has **no MX / A record** is rejected by Supabase with `400 Email address "…" is invalid` (nothing is created, nothing is sent), and the raw English error was shown.
- After confirming, a new account has **no role** until an admin approves it (Users page) — it looked like "can't log in".

App changes (`supabase.js`): clear Thai/English/日本語 messages for new account (e-mail sent · admin approval still needed), e-mail already registered, invalid e-mail, rate limit (~1 min), "not authorized" (default SMTP), weak password; the page now understands the return from the e-mail link (expired / already used → what to do; confirmed → "E-mail confirmed ✓" next to the pending-approval message) and removes the error from the address bar. Tests: `tests/signup.test.js`.

**Dashboard settings (cannot be changed from the app — Supabase → Authentication):**
1. *URL Configuration → Site URL* = `https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/` (after the move; before it, the old `https://nattapongfc11-max.github.io/CLC-WH-Loading-Calculator/`)
2. *URL Configuration → Redirect URLs* → add `https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/` and `https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/**` (keep the old two entries while both addresses are in use)
3. *SMTP Settings* → use the company SMTP (the built-in sender is rate-limited and meant for testing only).
4. A company address such as `…@pioneer-global.com` is accepted only if the domain publishes an MX (or A) record — ask IT; until then create those accounts as admin (Supabase → Authentication → Users → Add user) and approve them on the Users page.

## v3.6 – overhang 6 cm, full layers + 8 cm height gap, donut layouts, tallest stack innermost
- **Overhang cut to 6 cm in total (3 cm each side).** `MIX_OVER = 6` → 116 × 116 cm envelope, centred on the 110 × 110 pallet. *Snug* = both sides 104–116 cm. Two overhanging pallets side by side need 2 × 116 = 232 cm (container 235), 5 rows of a 20FT need 5 × 116 = 580 cm (590): the standard containers always fit; the Floor status still warns for a custom container. (This replaces the 10 cm of v3.5.)
- **Mix: full layers first, height gap ±8 cm.** `MIX_H_GAP = 8`. Cartons of exactly the same height are packed first (full layers, no gap). The incomplete layer left over by each height is then merged with the leftovers of the heights within 8 cm of it, when that gives fewer layers, fewer incomplete layers or less height. A merged layer is as high as its tallest carton (shorter cartons leave a gap of at most 8 cm above them); the Mix card shows a *สูงต่าง n cm* chip and the 3D picture draws every carton at its own height. On 250 random 2–4 carton mixes (heights 20–35 cm): layers 2,852 → 2,728, incomplete layers 550 → 266, total height 71,300 → 68,640 cm, never more layers than before.
- **Donut layouts (gaps in the middle, not at the edges).** (1) *Donut blocks*: four identical blocks of i × j cartons are turned 90° around an empty centre (29.6 × 50.5 cm: 4 blocks of 2 = 8 cartons, 109.7 cm square, no overhang) — the 4 cartons pinwheel is the 1 × 1 case. (2) *Perimeter first* (mode 5): cartons go to the corners / edges of the pallet face, so a partial layer of 4 cartons sits one in each corner with an empty middle. (3) The ranking is count → area → snug → **edge gap** (empty 2 cm cells in the 12 cm band along the pallet edge) → overhang → pallet face covered → centred load → hole → height gap. The *โดนัท* chip marks an empty centre with all four corners carried. Against the real Part Master, the packer matches the per-layer count of 72.7% of the parts (v3.5: 65.6%) and 99.4% of its full layers are even.
- **Tallest stack innermost.** Stacked positions still take the first rows at the container head, now ordered by their total height, tallest first (row 1 = innermost). A hand-made layout still overrides.
- **Print Slip (Shipment Detail Slip): *Pallet No.* = Skid Pallet No. (no./total).** Every row of *Pallet Allocation Detail* now prints the same `n/total` as the *Skid Pallet No. (No./Total)* column in WH Calculate — Mix Pallet and *Pallet เศษ* rows included (they used to print the Mix name / "Pallet เศษ" instead). Worked out from the plan's rows (`skidLabelsOf`), so plans saved before v3.6 print it too. Rows on one pallet are still recognised by the repeated *Pallet Seq*.
- No database change. Tests: `tests/layout36.test.js` (new: envelope, donut, partial layers, height merge, 3D heights, chips, tallest stack first); `layout34/35` and `calc` adapted to the 6 cm envelope.

## v3.5 – even layers, 10 cm overhang, stacks at the head, manual layout, Stack on the slip
- **Layers land on an even count (4, 6, 8 …).** Measured on the real Part Master: 98% of its full layers are even (3,367 of 4,111 parts with a whole number of cartons per layer). The old packer produced an even layer for only about half of the cartons. When the best layout is odd and an even layout with one carton fewer still spans the pallet (no side shorter than 90 cm), the even one is taken. A *partial* layer always keeps every remaining carton (nothing is dropped to make it even).
- **A layer may overhang the pallet by 10 cm** (`MIX_OVER = 10`: 120 × 120 cm envelope, centred on the 110 × 110 pallet = 5 cm each side). *Snug* = both sides of the layer are 100–120 cm (gap or overhang of at most 10 cm). The layer is turned so its longer side runs along the container length. The Mix card shows a *ล้นขอบ n cm* chip and an *even* chip per layer.
  *Container check:* two pallets side by side must fit the container width (235 cm) and the rows one behind the other need 110 cm each plus their overhang; the Floor status warns when they do not (it never blocks Save).
- **Better Mix layers.** Besides the six greedy priorities and the pinwheel, eight seeded variants are tried and the snuggest layout is kept (count → area → snug → least overhang → pallet face covered → centred → smallest hole). On 300 random 2–3 carton mixes the average number of layers fell from 10.98 to 9.80 and the area fill of full layers rose from 84% to 94%. Identical layer requests are cached (`MIX_CACHE`).
- **Stacks against the container head.** Stacked positions (a pair, or a *Stack = Y* pallet) take the first rows; single pallets follow. The 3D label numbers are the *Pallet No.* (identity), not a loading sequence.
- **Manual Layout.** *จัดตำแหน่ง Pallet เอง* in the stacking plan: slot *k* = row *k/2* counted from the head, left / right (seen from the door). Pick a pallet for a slot and it swaps with the one that was there. Kept in the plan (`manualLayout`, in `payload`, no migration), used by 3D, Sketch and the slip. With an odd number of positions the panel warns that the last row holds one pallet that can slide, and lets the person choose which one stands alone.
- **Print Slip: Stack Pallet.** The *Stack* column names the pair (`Stack 5-14 ▲/▼` = top / bottom, `Stack ×2` for *Stack = Y*) and a *Stack Pallet* section lists every stacked position (row · L/R, bottom, top, stacked height, gross kg).
- **3D draw order** is now exact for every pair of boxes that is not part of a genuine cycle (strongly connected components); only boxes inside one cycle are ordered best-effort.

## v3.4 – layers, pallet data, containers, stacking
- **Pinwheel layers.** When a layer holds the same number of cartons in several arrangements, the layout that carries the whole pallet face is chosen: four cartons *a × b* (a + b ≤ 110 cm) are turned 90° one after another around an empty centre, so no corner of the base is left bare and the load is centred (the old 3 + 1 block left an empty corner). The carton count and the filled area never go down (checked on 250 random carton sizes in `tests/layout34.test.js`).
- **Pallet data: 13 cm high, 7 kg.** `MIX_BASE_H = 13`, `PALLET_TARE_KG = 7`. The Part Master *Pallet H* already includes the skid (2,184 of 4,389 parts fit `13 + n × Carton H`, only 148 fit `7 + n × Carton H`), so partial-pallet and Mix heights are now right. Plans saved earlier keep their stored non-Mix heights until their Qty is edited.
- **Container by Type Shipment.** *Type Shipment* decides the container: `20FT` 590 × 235 × 239 cm · 10 floor positions, `40FT/GP` 1203 × 235 × 239 · 20, `40HC` 1203 × 235 × 269 · 20, `45HC` 1355 × 235 × 269 · 24. The Floor capacity / height fields, the 3D view, the Sketch and the stacking limit follow it; Air / LCL keep the container as it is, *Other (กำหนดเอง)* keeps the sizes typed in. A saved plan is drawn with the container of its own Type Shipment (so old plans saved as 40HC but shipped as 20FT are drawn correctly).
- **Manual Stack.** In the stacking plan (*Simulate Layout*) choose a *bottom* and a *top* pallet and press *จับคู่*. Hand-made pairs are always used (even when automatic stacking is off) and kept in the plan (`manualStack`); the planner only adds the pairs still needed. A pair higher than the container is refused, a heavier top / non-flat bottom asks first.
- **Overflow → Stack = Y.** When the pallets need more floor positions than the container has, the system sets *Stack = Y* by itself (Models with the most pallets first, only as many as needed, only when two pallets are not higher than the container; otherwise the 2-high pairing is switched on). Switch: *ล้นตู้ → ตั้ง Stack = Y ให้อัตโนมัติ*. It runs when the quantities are calculated or the container changes, never when a saved plan is opened.
- **3D draw order.** When boxes interlock in a genuine cycle no whole-box order exists; the painter's algorithm now breaks the cycle where the fewest pairs end up wrong.

## v3.3 – security hardening
Nothing changes in how the program is used; this release closes the findings of the security review (see `docs/SECURITY.md`).
- **supabase-js is pinned and hosted here.** `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2` (a moving target on someone else's server that runs inside the login page) is replaced by `vendor/supabase-js-2.119.2.umd.js` with an SRI `integrity` hash. The Noto Sans Thai font used by the page and the print windows is hosted in `vendor/fonts/` instead of Google Fonts. **The site now loads nothing from a third party.** How to upgrade: `vendor/README.md`.
- **Content-Security-Policy** (meta tag): `default-src 'none'`; scripts / styles / fonts only from this site; `connect-src` only our Supabase project + R2; no frames, no plug-ins, `base-uri`/`form-action` = self. Even if a script ever got injected it could not send the session token to another server. (`'unsafe-inline'` is still needed for the inline handlers of the single-file app — the next step would be to move them to `addEventListener`.) Verified in headless Chrome: zero violations on every page and print window, while a probe `fetch()` / `<script>` to a foreign host is blocked.
- **Inline-handler injection fixed.** Buttons such as *Open / Delete / Booking* put the Plan ID / Model into `onclick="…('id')"` with `esc()`; the browser decodes `&#39;` back to `'` before running the handler, so a crafted Plan ID could run code in an admin's browser. All 22 places now use `jsq()` (JSON string + HTML escape). Photo links are accepted only as plain `https://` URLs.
- **Two-factor authentication (TOTP).** Header button **2FA** → scan the QR code with Google/Microsoft Authenticator, enter the code. From then on login = password + code; with a verified authenticator **no data is loaded** before the code is accepted (and if the 2FA status cannot be read, the app stays locked).
  *Server-side enforcement* is the migration `20261128_mfa_enforce_aal2.sql` (+ rollback + `supabase/tests/mfa_enforce_test.sql`): a user with a verified authenticator gets a role only on an aal2 session, so the REST API / Edge Function cannot be used with a stolen password alone. Users without 2FA are unaffected. **Order: merge + deploy v3.3 → admin turns on 2FA and checks login → then run the migration.**
- **Self sign-up switch.** `window.CLC_SIGNUP_ENABLED=false` (set before `supabase.js` is loaded) hides *Create account*; also switch off *Allow new users to sign up* in Supabase → Authentication so the API refuses it too. New accounts without a role already see no data.
- Tests: `tests/security.test.js` (48 checks) — SRI hash = file, no external hosts, no secrets in the client, no `esc()` inside handler strings, CSP content, a payload with `"`, `'`, `<script>` and a JS-string break-out put into **every** text field of parts / plans / booking / users / destinations and rendered on every page, dialog and print document (Sketch, Shipment Slip, Delivery Note) — nothing may become an element, attribute or handler; 2FA screens (locked before the code, wrong code, fail-closed, enrol, turn off, hostile QR value); sign-up switch.

Database: **`20261127_plans_slide_permission.sql` is already applied on production** (checked with `supabase/tests/plans_slide_permission_test.sql`: all checks passed). `20261128_mfa_enforce_aal2.sql` is NOT applied yet (see the order above).
