# 01 · รายงาน Audit ระบบ CLC – Container Loading Calculator

| รายการ | ค่า |
|---|---|
| ระบบ | Delivery Monitoring และ CLC Container Loading (Pioneer Manufacturing) |
| เวอร์ชันที่ตรวจ | `package.json` = **3.75.0** · branch `main` · commit `a5ff282` |
| วันที่ตรวจ | 21/12/2026 |
| วิธีตรวจ | อ่านโค้ดทุกไฟล์ใน repo แบบอ่านอย่างเดียว · รันเครื่องคำนวณจริง (`index.html`) ด้วย jsdom และข้อมูล Mock · อ่านสถิติข้อมูลจริงจาก Supabase แบบนับจำนวนอย่างเดียว · อ่าน Supabase Advisors |
| บทบาทผู้ตรวจ | Senior Software & Systems Architect · Warehouse & Logistics Process Analyst · Lean/Toyota UI/UX Designer · Technical Writer |
| ไฟล์ที่ไม่ได้แก้ | ทุกไฟล์ต้นฉบับ (ผลลัพธ์อยู่ใน `docs/audit/` เท่านั้น) |
| ฉบับ | **ฉบับรวม (Merged)** · เพิ่ม 11 ข้อจากการเทียบกับ Claude Duet ที่ตรวจซ้ำกับโค้ด / ข้อมูลจริงแล้ว ข้อเหล่านี้ระบุ "ที่มา: Duet" · รายละเอียดการเทียบอยู่ที่ `05_compare_duet_merge.md` |

**วิธีอ้างหลักฐาน:** `ไฟล์:บรรทัด` อ้างตาม commit `a5ff282` · `index.html` หลายบรรทัดยาวมาก (บรรทัด 283 รวม HTML ของหน้า Login, Header, Sidebar และ Modal บางตัว · บรรทัด 334 คือ Booking dialog ทั้งก้อน) จึงอ้างชื่อฟังก์ชันหรือ id ประกอบ · หลักฐานที่ไม่ได้มาจาก repo จะติดป้าย **[ข้อมูลจริง Supabase]** หรือ **[รันเครื่องคำนวณ]** เสมอ

---

## 1. Executive Summary

### 1.1 สุขภาพระบบโดยรวม

| มิติ | สถานะ | Critical | High | Medium | Low | สรุปหนึ่งบรรทัด |
|---|---|---|---|---|---|---|
| 1. Business Logic & Calculation | 🟡 เฝ้าระวัง | 0 | 5 | 7 | 5 | เครื่องคำนวณ Mix / Stack แข็งแรงมาก แต่ไม่มีด่านกันข้อมูล Part Master ไม่ครบ และไม่ตรวจน้ำหนักตู้ในโหมด Pallet |
| 2. Functional & Workflow | 🟠 ต้องแก้ | 0 | 5 | 7 | 3 | Flow มีครบแต่ไม่มีสถานะ Shipment เดียว งานกระจาย 5 หน้า, Save ได้โดยไม่มีช่องจำเป็น, ปิดงานแล้วยังแก้ได้ และ Re-open ลบประวัติ Cancel |
| 3. Data Integrity, Security & Error Handling | 🟡 เฝ้าระวัง | 0 | 4 | 7 | 3 | สิทธิ์ (RLS + 2FA) ดีมาก แต่ไม่มี Audit Log, Part Master ไม่สอดคล้องจำนวนมาก และ token Cloudflare ที่หลุดยังรอเพิกถอน |
| 4. Performance, Code Quality & Maintainability | 🟡 เฝ้าระวัง | 0 | 0 | 4 | 6 | เทสต์ 70 ไฟล์ + CI ดี แต่ไฟล์เดียว 572 KB และกฎธุรกิจฝังในโค้ด |
| 5. UX/UI & Shop-Floor Usability | 🟡 เฝ้าระวัง | 0 | 0 | 5 | 5 | ข้อมูลครบ แต่ยังไม่ใช่หน้าจอแบบ Andon ใช้ alert() และไม่มี Barcode |
| **รวม** | | **0** | **14** | **30** | **22** | **66 ข้อ** |

> ไม่พบระดับ Critical **ณ ปริมาณใช้งานปัจจุบัน** (19 แผน · ผู้ใช้ 2 คน · Booking 1 แผน [ข้อมูลจริง Supabase]) แต่ High 14 ข้อจะกลายเป็นความเสี่ยงหน้างานทันทีเมื่อเปิดใช้ Logistics / Warehouse เต็มรูปแบบ จึงควรแก้ก่อนขยายผู้ใช้

### 1.2 Tech Stack จริง (จากโค้ด)

| ชั้น | เทคโนโลยี | หลักฐาน |
|---|---|---|
| หน้าเว็บ | HTML + CSS + Vanilla JavaScript ไฟล์เดียว 4,187 บรรทัด / 572 KB · 520 ฟังก์ชัน · ไม่มี build step | `index.html` |
| Hosting | GitHub Pages (static) | `docs/OFFICIAL_URL.md`, `CLAUDE.md` |
| PWA | Service Worker cache หน้าเว็บ + ไอคอน + ฟอนต์ (network-first สำหรับหน้า, timeout 4 วินาที) | `sw.js:6-59`, `manifest.webmanifest` |
| ชั้นข้อมูล | `supabase-js` 2.119.2 (vendored + SRI) ผ่าน `supabase.js` | `index.html:4188`, `vendor/supabase-js-2.119.2.umd.js`, `supabase.js:13` |
| ฐานข้อมูล | Supabase Postgres + RLS · ฟังก์ชัน `clc_role`, `clc_can`, `clc_role_perms`, `plan_delivery_update`, `admin_list_users` | `supabase/migrations/*.sql` |
| Login | Supabase Auth (email/password) + 2FA TOTP (aal2) | `supabase.js:41-62`, `supabase/migrations/20261128_mfa_enforce_aal2.sql` |
| Realtime | channel `clc-live-sync` รีเฟรชเฉพาะตารางที่เปลี่ยน | `supabase.js:93-104`, `supabase.js:174` |
| รูปถ่ายตู้ | Edge Function `photos` ออก presigned URL ไป Cloudflare R2 (private) | `supabase/functions/photos/handler.mjs`, `index.ts` |
| สร้างผู้ใช้ | Edge Function `users` (ใช้ service-role ฝั่ง server เท่านั้น) | `supabase/functions/users/handler.mjs:1-86` |
| เทสต์ | jsdom 70 ไฟล์ + SQL test 3 ไฟล์ · CI รันทุก PR | `package.json` script `test`, `.github/workflows/test.yml`, `supabase/tests/` |

### 1.3 จุดแข็งที่ควรรักษาไว้

1. **สิทธิ์บังคับที่ฐานข้อมูล ไม่ใช่แค่ซ่อนปุ่ม:** RLS ทุกตารางใช้ `clc_can()` (`supabase/migrations/20261126_user_permissions.sql:40-49, 113-156`) · Logistics แก้แผนได้เฉพาะช่อง Delivery ผ่าน `plan_delivery_update()` (`20261201_forwarder_booking.sql:9-35`) · 2FA บังคับระดับ server (`20261128_mfa_enforce_aal2.sql:11-37`)
2. **ไม่มี secret ในโค้ดฝั่ง client:** มีแค่ publishable key ในตัวแปร `CLC_KEY` (`supabase.js:10`) ซึ่งออกแบบให้เปิดเผยได้ · `tests/security.test.js` ตรวจซ้ำทุกครั้ง · service-role อยู่ใน Edge Function เท่านั้น
3. **ป้องกัน XSS หลายชั้น:** `esc()`, `jsq()`, `safeUrl()` (`index.html:344-348`) · CSP `default-src 'none'` (`index.html:1`) · เทสต์ยิง payload ใส่ทุกหน้าและเอกสารพิมพ์
4. **Poka-Yoke ที่มีอยู่แล้ว:** ปุ่ม Save ถูก Block เมื่อพื้นตู้เกิน (`floorOver()` `index.html:3237`, `renderFloorStatus()` `index.html:3259`) · โหมด Carton Block เมื่อน้ำหนักเกิน payload (`cartonOver()` `index.html:3889-3894`) · Model ซ้ำใน Invoice เดียวกันถูกปฏิเสธ (`addModel()` `index.html:389`) · Plan ID ซ้ำจะลองเลขถัดไปอัตโนมัติ 10 ครั้ง (`supabase.js:128-133`)
5. **เครื่องคำนวณจัดวางระดับสูง:** Mix ตามขนาดกล่อง (`mixSizeGroups()` `index.html:429`), แตก Mix สูงเกิน 130 cm อัตโนมัติ (`autoSplitMixGroups()` `index.html:625`), ซ้อน 2 ชั้นแบบมีเงื่อนไข (`planStacking()` `index.html:3177`), ลำดับแก้ตู้ล้น 4 ขั้น (`autoStackOnOverflow()` `index.html:3335-3367`) และพิสูจน์กับ Order จริงแล้ว เช่น Order 17 ธ.ค. จาก 21 → 20 ตำแหน่ง (README หัวข้อ v3.74)
6. **ทดสอบอัตโนมัติจริงจัง:** 70 ไฟล์ครอบคลุม Mix, Stack, Slip, สิทธิ์, 2FA, PWA, Notification และ CI รันทุก Pull Request (`.github/workflows/test.yml`)

### 1.4 Top 5 ความเสี่ยงเร่งด่วน (ฉบับรวมกับ Duet)

| ลำดับ | ID | ความเสี่ยง | ทำไมต้องรีบ | พบโดย |
|---|---|---|---|---|
| 1 | BL-03, BL-04, DS-02, DS-10 | Part Master ไม่ครบ / ไม่สอดคล้อง แต่ระบบใช้คำนวณเงียบ ๆ | 96 แถวว่างทั้งแถว · Pallet H ไม่ลงตัวกับชั้นกล่อง 1,566 / 4,364 แถว · ค่า 155 cm ซ้ำ 341 แถว [ข้อมูลจริง Supabase] · Model ข้อมูล 0 ได้ Pallet สูง 0 cm หนัก 7 kg และ Save ได้ [รันเครื่องคำนวณ] | ทั้งสอง |
| 2 | WF-15, WF-14 | ไม่มีสถานะ Shipment เดียว และ Save ได้โดยไม่มีช่องจำเป็น | งานกระจาย 5 หน้า ไม่รู้ว่ารอใคร: 19 แผน Confirm Schedule 1, Delivered 1 · 3 แผนไม่มี Destination / Ship By [ข้อมูลจริง Supabase] | Duet |
| 3 | BL-01, BL-02 | น้ำหนักบนเอกสารผิด / ไม่ถูกตรวจ | โหมด Pallet ไม่ตรวจ payload ตู้ · Tare นับ Stack = Y เป็น 1 Skid: สินค้าชุดเดียวกันได้ Gross 9,313.3 หรือ 9,390.3 kg [รันเครื่องคำนวณ] | Audit นี้ |
| 4 | WF-02, WF-13, WF-01, DS-01 | ข้อมูลแผนหาย / ถูกแก้ย้อนหลังโดยไม่มีร่องรอย | บันทึกทับทั้งแถว · ปิดงานแล้วยังแก้ได้ · Re-open ลบ Cancel · ไม่มี Audit Log | ทั้งสอง |
| 5 | DS-13, DS-03 | บัญชีและ token ภายนอก | token Cloudflare ที่หลุดยังอยู่ในรายการรอเพิกถอน (`STATUS.md:27`) · Leaked password protection ปิด · สมัครเองได้ · 2FA 1 จาก 3 บัญชี | Duet + ทั้งสอง |

ถัดจาก Top 5: BL-05 การซ้อนอัตโนมัติโดยไม่รู้ว่าสินค้าซ้อนได้หรือไม่ (High)

### 1.5 ข้อเท็จจริงการใช้งานจริง [ข้อมูลจริง Supabase · อ่านอย่างเดียว · 21/12/2026]

| ข้อมูล | ค่า | ความหมายต่อการ Audit |
|---|---|---|
| `part_master` | 4,492 แถว | ข้อมูลหลักของทุกการคำนวณ |
| แถวที่ Qty/Pallet, Qty/Carton, ขนาด, น้ำหนัก = 0 ทั้งหมด | 96 แถว | ใช้คำนวณไม่ได้ แต่ระบบไม่กันไว้ (BL-03) |
| Qty/Pallet ไม่ลงตัวกับ Qty/Carton | 28 แถว | ความสูง / จำนวนชั้นอาจเพี้ยน (DS-02) |
| Net/PC × Qty/Pallet มากกว่า Gross/Pallet | 57 แถว ที่เกินเกิน 0.01 kg (เกิน 1 kg 16 แถว) · ถ้าเทียบตรง ๆ ได้ 397 แถว แต่ 340 แถวเกินไม่ถึง 0.01 kg ซึ่งเป็นเศษจากการปัดทศนิยม (`net_pc` เก็บ 4 ตำแหน่ง, `gross_pallet` 2 ตำแหน่ง) | น้ำหนักสุทธิมากกว่าน้ำหนักรวม เป็นไปไม่ได้ทางกายภาพ (DS-02) · กฎตรวจต้องมีค่าเผื่อ 0.01 kg |
| Net/PC × Qty/Carton มากกว่า Gross/Carton | 14 แถว ที่เกินเกิน 0.01 kg (เกิน 0.1 kg 9 แถว) · ถ้าเทียบตรง ๆ ได้ 394 แถว ตรงกับตัวเลขของ Duet แต่ 380 แถวเป็นเศษปัดทศนิยม | ระดับกล่อง (DS-02 · ที่มา: Duet ตรวจซ้ำแล้ว) |
| Net Weight/Pallet ≠ Net Weight/PC | 21 แถว | ความหมายคอลัมน์ไม่ชัด (BL-04) |
| Pallet H ≤ 13 cm (แต่มากกว่า 0) | 32 แถว | สูงไม่เกินฐาน Pallet น่าจะเป็นกล่องเปล่า หรือข้อมูลผิด |
| Pallet H: P50 / P75 / P90 | 122 / 150 / 187 cm | Pallet เต็มจำนวนมากสูงเกิน 130 cm จึงเป็นตัวล่างของการซ้อนไม่ได้ |
| Pallet H > 134.5 cm | 1,635 แถว | ถ้าผู้ใช้ตั้ง Stack = Y เอง จะสูงเกิน 269 cm (BL-07) |
| `shipment_plans` | 19 แผน · Gross สูงสุด 5,679.8 kg · มัธยฐาน 4,431.8 kg | ยังห่าง payload มาก ความเสี่ยง BL-01 จึงเป็น "ยังไม่เกิด" ไม่ใช่ "เป็นไปไม่ได้" |
| แผนที่มี Booking / Slide / Cancel | 1 / 0 / 0 | ส่วน Delivery ยังแทบไม่ถูกใช้จริง ยังมีโอกาสปรับ Flow ก่อนขยายใช้ |
| `user_roles` | 2 คน (admin 1, warehouse 1) · บัญชีทั้งหมด 3 (รออนุมัติ 1) · เปิด 2FA 1 คน | Role logistics / viewer ยังไม่มีผู้ใช้จริง |
| แผนที่ไม่มี Destination / Ship By / Request Date | 3 / 3 / 2 แผน · Plan ID แบบ X 4 แผน (1 แผนกรอก Ship By ทีหลัง แต่รหัสไม่เปลี่ยนเพราะ `savePlan()` `index.html:1952` ตั้ง Plan ID ครั้งเดียว) | Save ได้โดยไม่มีช่องจำเป็น (WF-14 · ที่มา: Duet) |
| คอลัมน์ `etd` ของแผน | ว่าง 19 / 19 แผน | ETD จริงอยู่ใน `payload.fwd` (DS-12, BL-16) |
| Dimension ที่ตัดสินแล้ว | 5 แผน (OK 4 · NG 1) | ใช้งานขั้นนี้มากกว่าขั้นอื่น |
| (Pallet H − 13) ÷ Carton H ไม่ลงตัว ±0.1 ชั้น | 1,566 / 4,364 แถว (860 ลงตัวถ้าไม่หักฐาน) · ค่า 155 cm 341 แถว · เกิน 600 cm 5 แถว · Pallet 1×1 cm 23 แถว | DS-10 (ที่มา: Duet · ตรวจซ้ำด้วยสูตรนี้) |
| GitHub Actions | 100 รันล่าสุดไม่มี failure · main ผ่านล่าสุด 17/12/2026 | CI ปกติ |
| Supabase Security Advisor | Leaked password protection ปิดอยู่ (WARN) · SECURITY DEFINER 4 ฟังก์ชัน (ตั้งใจไว้ตาม `docs/SECURITY.md`) · ตารางสำรอง 2 ตารางเปิด RLS แต่ไม่มี policy (INFO) | DS-03, DS-07 |

---

## 2. Architecture & Data Flow Map

### 2.1 แผนภาพสถาปัตยกรรม

```mermaid
flowchart LR
  subgraph Client["เบราว์เซอร์ / PWA · GitHub Pages"]
    UI["index.html<br/>10 หน้า · 11 Modal<br/>UI + เครื่องคำนวณ"]
    SJ["supabase.js<br/>Auth · CRUD · Realtime"]
    SW["sw.js<br/>Service Worker"]
    LS[("localStorage<br/>ตั้งค่าแจ้งเตือน · ขนาดจอ · โลโก้")]
  end
  subgraph SB["Supabase · takwoycaniiaesepbmss"]
    AUTH["Auth + 2FA TOTP"]
    PG[("Postgres + RLS<br/>part_master · shipment_plans<br/>destination_ports · shipment_options<br/>user_roles · delivery_photos")]
    RPC["RPC<br/>plan_delivery_update<br/>admin_list_users"]
    RT["Realtime<br/>clc-live-sync"]
    EF1["Edge Function<br/>photos"]
    EF2["Edge Function<br/>users"]
  end
  R2[("Cloudflare R2<br/>bucket รูปตู้ (private)")]
  UI --> SJ
  UI --> LS
  SW -.-> UI
  SJ -->|"signIn / MFA"| AUTH
  SJ -->|"select / upsert / delete"| PG
  SJ -->|"rpc"| RPC
  RPC --> PG
  RT -->|"change event"| SJ
  SJ -->|"Bearer token"| EF1
  EF1 -->|"presigned URL"| R2
  UI -->|"PUT / GET ผ่าน URL ชั่วคราว"| R2
  SJ -->|"Bearer token admin"| EF2
  EF2 --> AUTH
  EF2 --> PG
```

### 2.2 ชั้นของระบบและหน้าที่

| ชั้น | ส่วนประกอบหลัก | หลักฐาน |
|---|---|---|
| App shell | หน้า Login + 2FA, Sidebar 10 เมนู, Header (A− Fit A+, 🔔, อัปเดตเวอร์ชัน, ติดตั้งแอป, 2FA, Logout) | `index.html:283` |
| หน้าจอ (section) | `dashboard`, `mgmt`, `calculate`, `parts`, `dest`, `dimension`, `schedule`, `booking`, `history`, `users` | `index.html:290-311` |
| Modal | `iosModal`, `planModal`, `newUserModal`, `userModal`, `manualModal`, `masterImpModal`, `partModal`, `bookModal`, `reqModal`, `mfaModal`, `destModal` | `index.html:283-337` |
| State กลาง | ตัวแปร global `parts`, `options`, `destinations`, `plans`, `models`, `allocations`, `manualStack`, `manualLayout`, `autoStackInfo` | `index.html:340-341` |
| Routing | `showPage(p)` สลับ class `active` · สิทธิ์เปิดหน้าใช้ `PAGE_NEED` | `index.html:350`, `index.html:2685-2696` |
| เครื่องคำนวณ Pallet | `generateAllocations` → `regroupAutoMix` → `recalcDerived` → `autoStackOnOverflow` → `groupStackPairs` | `index.html:481-494` |
| เครื่องคำนวณ Carton | `cartonCalc` → `cartonCalcAuto` (CartonAuto.pack) | `index.html:4010-4052` |
| ชั้นข้อมูล | `toPart/fromPart/toPlan/fromPlan`, `fetchAllRows`, `savePlan`, `savePlanRecord`, `saveDeliveryFields` | `supabase.js:87-139` |
| เอกสารพิมพ์ | Shipment Slip, Sketch เตรียมงาน, ใบส่งงาน (Delivery Note), Forwarder Booking Request | `index.html:1507-1871`, `index.html:2412-2464` |

### 2.3 เส้นทางข้อมูลหลัก

| # | เส้นทาง | ลำดับจริงในโค้ด |
|---|---|---|
| D1 | สร้างแผนใหม่ | ปุ่ม `Save Loading Plan` → `window.savePlan()` (`supabase.js:126`) → ตรวจ `floorOver()` → `makePlan()` (`index.html:1950`) → อ่านเลข Plan ID ล่าสุดจาก DB → `insert` (ซ้ำ = ลองเลขถัดไป) → `clcAfterPlanSaved()` (`index.html:2171`) |
| D2 | แก้แผนที่บันทึกแล้ว | `loadPlan(id)` (`index.html:1953`) → แก้ใน Calculate → `savePlan()` → `upsert(toPlan(p))` **ทั้งแถว** (`supabase.js:137`) |
| D3 | งาน Delivery (Prep / Dimension / Forwarder / Delivered / Slide / Cancel) | ฟังก์ชันในหน้า Booking → `persistPlan()` (`index.html:2150`) → `savePlanRecord()` (`supabase.js:125`) → ถ้ามีแค่ `plans.slide` ใช้ RPC `plan_delivery_update` แก้ 7 key ใน `payload` (`supabase.js:116-124`) · ถ้ามี `plans.edit` จะ `upsert` ทั้งแถว |
| D4 | ผู้อื่นแก้ข้อมูล | Realtime event → `scheduleTableRefresh(table)` → `fetchAllRows` ทั้งตาราง → เทียบ signature → `renderAll` (`supabase.js:99-104`) → `clcNotifyDiff` ส่งแจ้งเตือน (`index.html:2897`) |
| D5 | รูปถ่ายตู้ | `phUpload()` (`index.html:2607`) ย่อรูปในเครื่อง → Edge `photos` action upload → PUT ตรงไป R2 → action commit ตรวจขนาด ≤ 3 MB และชนิด JPEG (`photos/handler.mjs:99-117`) |
| D6 | สร้างผู้ใช้ | `nuSave()` (`index.html:3091`) → `clcAdmin.createUser` → Edge `users` (admin เท่านั้น) → สร้างบัญชี + `user_roles` ถ้าบันทึก role ไม่สำเร็จจะลบบัญชีคืน (`users/handler.mjs:49-86`) |

### 2.4 โครงสร้างข้อมูล

DDL ของ `user_roles` และ `delivery_photos` อยู่ใน repo (`20261125_rbac_rls.sql:5`, `20261126_delivery_photos.sql:5`) ส่วนอีก 4 ตาราง **ไม่พบ DDL ใน repo** คอลัมน์ด้านล่างจึงมาจาก `information_schema` [ข้อมูลจริง Supabase] ประกอบกับ mapping ใน `supabase.js:87-90`

| ตาราง | คอลัมน์ (ชนิด) | หมายเหตุ |
|---|---|---|
| `part_master` | `model` text, `description`, `oem`, `rev`, `qty_carton` numeric, `carton_w/h/d`, `carton_cbm`, `gross_carton`, `qty_pallet`, `pallet_w/h/d`, `pallet_cbm`, `gross_pallet`, `net_pc`, `net_pallet`, `created_at`, `updated_at` | **ไม่มี** `updated_by` และ **ไม่มี** `pallet_stack` (ทั้งที่โค้ดอ่าน `p.palletStack` ที่ `index.html:487`) |
| `shipment_plans` | `plan_id` text, `request_date` date, `etd` date, `delivery_time`, `order_type`, `ship_by`, `shipment_type`, `destination`, `port`, `remark`, `models` jsonb, `allocations` jsonb, `mix_pallet_calculation` jsonb, `summary` jsonb, `payload` jsonb, `created_by`, `updated_by`, `created_at`, `updated_at` | สถานะ Delivery ทั้งหมด (`booking`, `slides`, `cancel`, `prep`, `photoReq`, `fwd`, `dimApproval`) อยู่ใน `payload` jsonb · ไม่มีคอลัมน์ version |
| `destination_ports` | `id`, `destination`, `port`, `created_at` | upsert ด้วยคู่ destination + port (`supabase.js:147`) |
| `shipment_options` | `id`, `category`, `value`, `created_at` | category = Order Type / SHIP BY / Type Shipment (`index.html:352`) |
| `user_roles` | `user_id`, `email`, `role`, `perms` text[], `created_at`, `updated_at`, `updated_by` | trigger กัน admin คนสุดท้ายถูกลบ (`20261126_user_permissions.sql:56-87`) |
| `delivery_photos` | `id`, `plan_id`, `slot` (1-5), `object_key`, `content_type`, `bytes`, `uploaded_by`, `uploaded_at` | ไฟล์จริงอยู่ R2 |

### 2.5 สิทธิ์และจุดบังคับ

| Permission key | ความหมาย (จากโค้ด) | บังคับที่ |
|---|---|---|
| `plans.view` / `plans.view_own` | ดูแผนทั้งหมด / ดูเฉพาะที่ตนสร้าง | RLS `shipment_plans read` (`20261126_user_permissions.sql:136-137`) |
| `plans.create` | บันทึกแผนใหม่ | RLS insert (`20261127_plans_slide_permission.sql:40`) + `supabase.js:126` |
| `plans.edit` | แก้แผนใดก็ได้ (รวม create + slide) | RLS update (`20261126_user_permissions.sql:139-140`) |
| `plans.slide` | Slide / Cancel / Delivered / Prep / Photo req / Forwarder / Dimension ผ่าน RPC เท่านั้น | `plan_delivery_update` (`20261201_forwarder_booking.sql:18-22`) |
| `plans.delete` / `plans.delete_own` | ลบแผนทั้งหมด / ลบแผนของตน | RLS delete (`20261126_user_permissions.sql:141-142`) + `supabase.js:31` |
| `parts.view/edit/delete` | Part & Packing Master | RLS `part_master` (`20261126_user_permissions.sql:113-116`) |
| `masters.view/edit/delete` | Destination-Port + Dropdown | RLS (`20261126_user_permissions.sql:120-130`) |
| `photos.view/edit` | ดู / อัปโหลด / ลบรูป | RLS `delivery_photos` + Edge `photos` (`photos/handler.mjs:73-77`) |
| role `admin` | ได้ทุกสิทธิ์ + หน้า Users | `clc_can()` คืน true เสมอ (`20261128_mfa_enforce_aal2.sql:25-37`) |

---

## 3. ตาราง Finding

> Severity: **Critical** = กระทบความปลอดภัย กฎหมาย หรือข้อมูลสูญหายทันที · **High** = ทำให้ตัวเลขผิดหรือข้อมูลหายได้ในการใช้งานปกติ · **Medium** = ต้องอาศัยความระวังของคน หรือเกิดเป็นบางกรณี · **Low** = ปรับปรุงคุณภาพ ลดความสับสน
> Snippet ยาวอยู่ที่หัวข้อ 4 อ้างด้วย ID

### 3.1 มิติ 1 · Business Logic & Calculation

| ID | มิติ | Severity | ไฟล์:บรรทัด / ฟังก์ชัน | อาการ / ความเสี่ยง | ผลกระทบหน้างาน | สาเหตุรากเหง้า | แนวทางแก้ |
|---|---|---|---|---|---|---|---|
| BL-01 | Calc | High | `index.html:3237-3242` `floorOver()` · เทียบ `index.html:3889-3894` `cartonOver()` และ `index.html:4007-4008` `CARTON_CONT` | โหมด Pallet ตรวจแค่จำนวนตำแหน่งพื้น ไม่ตรวจ Gross รวมเทียบ payload ตู้ ส่วนโหมด Carton ตรวจและ Block (40HC payload = 32,500 − 3,900 = 28,600 kg) | ตู้หนักเกินพิกัด ผิดกฎหมายขนส่งทางถนน ค่าปรับ / ปฏิเสธรับตู้ที่ท่า | ด่าน payload ถูกเขียนเฉพาะ v3.16 โหมด Carton | ใช้ `cartonCont(type).payload` ใน `floorOver()` สำหรับ Pallet ด้วย และ Block Save เมื่อ `summary.gross > payload` (Snippet S-01) |
| BL-02 | Calc | High | `index.html:585` `physicalPalletCount()` · `index.html:498` tare ใน `recalcDerived()` · `index.html:538-539` `isDoubled()` | แถว Stack = Y ที่มี 2 Pallet จริง (โค้ดเขียนเองว่า "2 physical pallets") ถูกนับเป็น 1 ทั้ง Physical Pallet และ Tare 7 kg · [รันเครื่องคำนวณ] สินค้าชุดเดียวกัน: Auto Stack = Y ได้ Gross 9,313.3 kg / 19 Pallet แต่ซ้อนแบบจับคู่ได้ 9,390.3 kg / 30 Pallet | Gross บน Slip / Invoice ต่ำกว่าจริง 7 kg ต่อแถว Stack = Y · KPI Physical Pallet ใน Dashboard ต่ำกว่าจริง · เตรียม Skid ไม่ครบ | นับตามแถว allocation / กลุ่ม Mix ไม่ได้นับตาม Skid | นับ Skid = `isDoubled(a) ? 2 : 1` สำหรับ Tare และ Physical Pallet แยกจาก "ตำแหน่งพื้น" (Snippet S-02) · ต้องยืนยันกฎกับคลังก่อน (คำถาม Q1) |
| BL-03 | Calc | High | `index.html:389` `addModel()` · `index.html:487` `baseCap=n(p.qtyPallet)\|\|n(p.qtyCarton)\|\|qty` · `index.html:3159` `pl.h=pl.h\|\|125` | Model ที่ Part Master ไม่มี Qty/Pallet ถูกแทนด้วย Qty/Carton (1 กล่องต่อ Pallet) หรือทั้งยอดใน Pallet เดียว · ถ้าความสูง 0 ระบบสมมติ 125 cm เอง · [รันเครื่องคำนวณ] Model ข้อมูล 0 ทั้งแถว สั่ง 300 pcs ได้ Pallet 1 ใบ 0 กล่อง สูง 0 cm หนัก 7 kg และ Save ได้ · Qty/Pallet = 0 แต่มี Qty/Carton 10 → 105 pcs กลายเป็น 11 Pallet สูง 125 cm ใบละกล่องเดียว | แผนโหลดผิด ตู้ว่างหรือล้นจริง น้ำหนักบนเอกสารผิด · ฐานข้อมูลจริงมี 96 Model แบบนี้ | ไม่มีด่าน "ข้อมูลพร้อมคำนวณ" ก่อนรับ Model เข้า Order | Block `addModel()` / `importModels()` เมื่อ Qty/Carton, Qty/Pallet, ขนาดกล่อง, Pallet H หรือน้ำหนัก ≤ 0 และแสดงรายการให้คลังแก้ (Snippet S-03) |
| BL-04 | Calc | High | `index.html:1974` `partFields` ป้าย "Net Weight/Pallet (kg)" · `index.html:498` `n(p.netPallet)*n(a.qtyPallet)` · คอมเมนต์ `index.html:497` · README หัวข้อ v3.69 | ช่องชื่อ "Net Weight/Pallet" แต่ระบบใช้เป็น "น้ำหนักต่อชิ้น" · ถ้ามีคนกรอกตามป้าย (น้ำหนักต่อ Pallet) Net จะคูณ Qty ซ้ำ · [รันเครื่องคำนวณ] กรอก 240 → Pallet เศษ 100 pcs ได้ Net 24,000 kg ขณะ Gross 137 kg และไม่มีอะไรเตือน · คอมเมนต์บรรทัด 497 ยังอธิบายสูตร v3.60 (หาร Qty/Pallet) ซึ่งไม่ตรงโค้ด | น้ำหนักสุทธิบนเอกสารผิดเป็นหลักหมื่น kg · ข้อมูลจริงมี 21 แถวที่ Net/Pallet ≠ Net/PC | ความหมายคอลัมน์ `net_pallet` เปลี่ยนตามข้อมูล AS400 แต่ป้ายและคอมเมนต์ไม่เปลี่ยนตาม · ไม่มีกฎ Net ≤ Gross | เปลี่ยนป้ายเป็น "Net Weight/PC (บน Pallet)" หรือแปลงข้อมูลให้ตรงชื่อ · เพิ่มกฎ Net ≤ Gross ทุกแถวและทุกแผน · แก้คอมเมนต์ (Snippet S-04) · ต้องยืนยัน (Q2) |
| BL-05 | Calc | High | `index.html:487` `p.palletStack` · `index.html:3335-3361` `autoStackOnOverflow()` · `index.html:3188-3195` `planStacking()` | ระบบตั้ง Stack = Y ให้ทุก Model ที่มีมากกว่า 1 Pallet และจับคู่ซ้อน 2 ชั้นโดยดูแค่น้ำหนัก (บนเบากว่าล่าง) กับความสูง · ไม่มีข้อมูล "ซ้อนได้ / ห้ามซ้อน / รับน้ำหนักได้กี่ kg" · ตาราง `part_master` ไม่มีคอลัมน์ `pallet_stack` [ข้อมูลจริง Supabase] จึงเป็น N เสมอก่อน Auto | สินค้าเปราะหรือกล่องรับแรงไม่ได้ถูกวางแผนให้ซ้อน เสี่ยงเสียหายและเคลม | Part Master ไม่มี attribute ความสามารถรับแรงในโหมด Pallet (โหมด Carton มี BCT ÷ SF ที่ `index.html:4027`) | เพิ่ม `stackable` + `max_top_kg` ใน Part Master แล้วกรองใน `autoStackOnOverflow()` และ `planStacking()` (Snippet S-05) · ถามคลังว่ามีสินค้าห้ามซ้อนหรือไม่ (Q3) |
| BL-06 | Calc | Medium | `index.html:3194`, `index.html:3202` `b.h+t.h<=H` · `index.html:3357` `pl.h<=st.H` · `index.html:4007` `doorH` 40HC = 259.7 cm | ความสูงรวมของ Pallet ซ้อนเทียบกับความสูงภายในตู้ (269 cm) อย่างเดียว ไม่เทียบความสูงประตู (259.7 cm) และไม่มีระยะเผื่อ · [รันเครื่องคำนวณ] ตัวอย่าง Stack = Y สูง 266 cm ผ่านเกณฑ์ | ถ้าหน้างานซ้อนนอกตู้แล้วค่อยยกเข้า Pallet คู่สูง 260-269 cm จะเข้าประตูไม่ได้ | ใช้ข้อมูลประตูเฉพาะโหมด Carton | เพิ่มกฎ "ซ้อนก่อนเข้าตู้" ใช้ `min(H, doorH) − clearance` ตามวิธีโหลดจริง (Q4) |
| BL-07 | Calc | Medium | `index.html:1884-1887` `setStack()` · `index.html:3468` chip "สูงเกินตู้" ใน `stackPlanHtml()` · `index.html:3259` | ผู้ใช้ตั้ง Stack = Y เองแล้วสูงเกินตู้ ระบบแค่แสดง chip สีแดงในตารางซ้อน แต่ปุ่ม Save ยังกดได้ · ฐานข้อมูลจริงมี 1,635 Model ที่ Pallet H > 134.5 cm (ซ้อนแล้วเกิน 269) | แผนที่โหลดจริงไม่ได้ถูกบันทึกและพิมพ์ Slip ออกไป | `floorOver()` ตรวจจำนวนตำแหน่งอย่างเดียว | เพิ่มเงื่อนไขความสูงใน `floorOver()` (Snippet S-07) |
| BL-08 | Calc | Medium | `index.html:2053` `dmyParse()` รับปี 1900-2999 | พิมพ์ปี พ.ศ. เช่น `21/12/2569` ถูกเก็บเป็น ค.ศ. 2569 [รันเครื่องคำนวณ] | แผนหายจาก Delivery Board ไป 543 ปี · Plan ID ได้รหัสวันผิด (`planIdBase()` `index.html:2080` ใช้ปี 2 หลัก) · KPI ผิดเดือน | ไม่มีกฎช่วงปีที่สมเหตุสมผล | รับปีได้แค่ปีปัจจุบัน ±2 · ถ้าปี > 2400 ให้ถามว่าแปลง −543 ไหม (Snippet S-08) |
| BL-09 | Calc | Medium | `index.html:1320` `setActual()` · `index.html:390` `effectiveQty()` · `index.html:484` `Math.max(0,effectiveQty(m))` · `supabase.js:126` | Revise Actual WH Qty รับค่าติดลบ / 0 ได้ [รันเครื่องคำนวณ] ใส่ −50 → 0 Pallet และ Save ได้ · Actual มากกว่า Plan ไม่มีเตือน | แผนว่างถูกส่งต่อ หรือส่งเกินยอดสั่งโดยไม่มีใครเห็น | ตรวจแค่ `models.length` ตอน Save | Actual ต้อง ≥ 0, Save ต้องมี Qty รวม > 0, เตือนเมื่อ Actual ≠ Plan เกิน tolerance (Snippet S-09) |
| BL-10 | Calc | Low | `index.html:449-457` (งบเวลา 1,200 ms) · `index.html:3382`, `index.html:3400` (1,500 ms) | อัลกอริทึมบางส่วนหยุดตามเวลาเครื่อง (`Date.now()`) ผลจึง "อาจ" ขึ้นกับความเร็วเครื่อง · [รันเครื่องคำนวณ] จำลองเครื่องช้าลง 25-30 เท่ากับ 15 Order ผลเหมือนเดิมทุกชุด · ระหว่างวัดผล v3.74 เคยเห็นต่าง 1 ตำแหน่งครั้งหนึ่งตอนเครื่องทำงานหนัก | Tablet ช้ากับ PC อาจได้ Mix ต่างกันในกรณีขอบ | ใช้เวลาจริงเป็นงบแทนจำนวนรอบ | เปลี่ยนเป็นงบตามจำนวนรอบคงที่ (deterministic) |
| BL-11 | Calc | Low | `index.html:1936` `calculateTotalCBM()` · `README.txt` (CALCULATION NOTES) | CBM ของกลุ่ม Mix ใช้ปริมาตรของแถวที่ใหญ่สุด README.txt บอกว่าเป็นกฎชั่วคราวที่คลังต้องยืนยัน | CBM บนเอกสารอาจไม่ตรงที่ Forwarder คิด | กฎยังไม่ถูกยืนยัน | ยืนยันกฎ (Q5) แล้วเขียนเทสต์ล็อกไว้ |
| BL-12 | Calc | Low | `index.html:1939` `CONT_PROFILES` มี `45HC` · `index.html:1941` `contKeyOf()` · `<select id="containerType">` | มีตู้ 45HC ให้เลือก แต่หน้างานมีแค่ 20' และ 40' · 45HC ไม่มีข้อมูล payload (`index.html:4006`) | เลือกผิดแล้วได้ 24 ตำแหน่ง แผนเกินตู้จริง | รายการตู้ฝังในโค้ด | ย้ายรายการตู้ไปตารางตั้งค่า เปิด/ปิดได้ (ดู `03_improvement_roadmap.md`) |
| BL-13 | Calc | Low | `index.html:2100` `+07:00` · `index.html:2047` `localDay()` เวลาเครื่อง · `index.html:374` `new Date().toISOString().slice(0,10)` (UTC) | ใช้ 3 เขตเวลาปนกัน · ช่วง 00:00-06:59 เวลาไทย Dashboard ไฮไลต์ "วันนี้" เป็นเมื่อวาน | ผู้ใช้กะดึกเห็นวันผิด | ไม่มี helper เวลาไทยกลาง | ใช้ฟังก์ชันเดียว `bkkDay()` ทั้งระบบ (Snippet S-13) |
| BL-14 | Calc | Medium | `index.html:1934` `recalculateAll()` · `index.html:1953` `loadPlan()` · `part_master` มีแค่ `updated_at` | ปุ่ม `↻ Recalculate from Master` ใช้ Part Master ปัจจุบันเสมอ ไม่มีเวอร์ชัน Master · เปิดแผนเก่าแล้วกดจะได้ Pallet ใหม่ | แผนที่ส่งแล้วถูกคำนวณใหม่ด้วยข้อมูลที่เปลี่ยนไปแล้ว เอกสารย้อนหลังไม่ตรงของจริง | ไม่มี snapshot / effective date ของ Master | เก็บ snapshot ข้อมูล Part ที่ใช้ใน `payload` และถามยืนยันก่อน Recalculate แผนที่ปิดแล้ว |
| BL-15 | Calc | Low | `index.html:3110-3119` `parseModelPaste()` · `index.html:3120-3131` `importModels()` | วางจาก Excel แล้วบรรทัดที่ Qty ไม่ใช่ตัวเลข / ≤ 0 หรือมีคอลัมน์เดียวถูกข้ามเงียบ รายงานบอกแค่เพิ่ม / อัปเดต / ไม่พบใน Master | Model หายจาก Order โดยไม่มีใครรู้ | ไม่นับบรรทัดที่ถูกข้าม | แสดง "ข้าม N บรรทัด" พร้อมเลขบรรทัด |
| BL-16 | Calc | Medium | `index.html:360` `dashDate()` · `index.html:1951` `etd:''` · `supabase.js:89` | Management Overview ตัวเลือก Date basis "FG Ship Container Date (ETD PTM)" อ่าน `p.etd` ซึ่งแผนใหม่เป็นค่าว่างทุกแผน (ETD จริงอยู่ใน `payload.fwd`) จึงใช้ Request Date แทนโดยไม่บอก · [ข้อมูลจริง Supabase] `etd` ว่าง 19 / 19 แผน | รายงานตาม ETD ผิดเดือน / ผิดสัปดาห์ | ETD ย้ายไปอยู่ใน Forwarder rounds (v3.18) แต่ Management ยังอ่านคอลัมน์เดิม | `dashDate()` ใช้ `planDay(p)` เมื่อเลือก ETD และเขียน `etd` ตอน Confirm Schedule (ที่มา: Duet #13 + ตรวจผลกระทบเพิ่ม) |
| BL-17 | Calc | Medium | `index.html:1951` `makePlanBase()` ไม่มี key เวอร์ชัน · `sw.js:6` `VERSION` · README v3.58, v3.69 | แผนที่บันทึกไม่ระบุว่าคำนวณด้วยสูตรเวอร์ชันไหน ทั้งที่สูตร Net เปลี่ยนแล้ว 2 ครั้ง (v3.58, v3.69) | Slip ของแผนเก่าที่คำนวณใหม่ / พิมพ์ซ้ำ อาจต่างจากตอนส่งจริงโดยไม่มีใครรู้ | ไม่มีแนวคิดเวอร์ชันสูตร | บันทึก `calcVersion` ใน `summary` + ป้าย "มีสูตรใหม่ · คำนวณใหม่?" (ที่มา: Duet #4) |

### 3.2 มิติ 2 · Functional & Workflow

| ID | มิติ | Severity | ไฟล์:บรรทัด / ฟังก์ชัน | อาการ / ความเสี่ยง | ผลกระทบหน้างาน | สาเหตุรากเหง้า | แนวทางแก้ |
|---|---|---|---|---|---|---|---|
| WF-01 | Workflow | High | `index.html:2556-2559` `reopenBooking()` | กด `↺ Re-open` ตั้ง `p.cancel=null` ทันที ไม่มี confirm ไม่มีเหตุผล และลบบันทึก Cancel เดิมทิ้ง | Cancel หายจาก Forwarder Performance / Slide-Cancel Log (`index.html:4156`) KPI ผิดย้อนหลัง | เก็บสถานะเป็นค่าเดียว ไม่ใช่ประวัติเหตุการณ์ | เก็บเป็น `events[]` แบบเพิ่มอย่างเดียว · Re-open ต้องมีเหตุผล + confirm (Snippet S-WF01) |
| WF-02 | Workflow | High | `supabase.js:125` `savePlanRecord()` · `supabase.js:137` `upsert(toPlan(p))` · เทียบ `20261201_forwarder_booking.sql:28-33` | ผู้มี `plans.edit` บันทึก "ทั้งแถว" จากสำเนาในเครื่อง ไม่มีการตรวจเวอร์ชัน · ถ้า Logistics เพิ่งบันทึก Forwarder ผ่าน RPC และเครื่อง Warehouse ยังไม่รีเฟรช (หน่วงด้วย debounce `supabase.js:104`) ข้อมูล Forwarder จะถูกทับหาย | Booking No. / ETD / Dimension หายเงียบ Delivery Board ผิด | Last-write-wins ไม่มี optimistic locking | ส่ง `updated_at` เดิมไปเทียบ (update ... where updated_at = เดิม) หรือให้ทุกคนแก้ช่อง Delivery ผ่าน RPC แบบ merge (Snippet S-WF02) |
| WF-03 | Workflow | Medium | `index.html:1304` `canSlide()` · `index.html:2293-2297` `bkApplyAccess()` · `index.html:2365` `ro=!canSlide()` · `20261201_forwarder_booking.sql:18` | สิทธิ์เดียว (`plans.slide` หรือ `plans.edit`) ทำได้ทั้ง Approve Dimension (งาน WH FG), Confirm Schedule (งาน Logistics), Delivered Complete, Cancel และ Re-open | ไม่มีการแบ่งหน้าที่ (Segregation of Duties) คนเดียวอนุมัติและปิดงานเองได้ | ออกแบบสิทธิ์ตามแผน ไม่ใช่ตามขั้นตอน | แยก key: `dim.approve`, `sched.confirm`, `delivery.close`, `plan.cancel`, `plan.reopen` (ข้อเสนอ ไม่ใช่ของเดิม) |
| WF-04 | Workflow | Medium | `index.html:2534` `slideBooking()` · `index.html:2552` `cancelBooking()` ใช้ช่อง `bk_slideReason` | เหตุผล Slide / Cancel ไม่บังคับ และ Cancel ไปอ่านช่องเหตุผลของ Slide | Log เหตุผลเป็น "-" ทำ Pareto หาสาเหตุไม่ได้ | ไม่มีรหัสเหตุผลมาตรฐาน | Dropdown รหัสเหตุผลบังคับ (เช่น ลูกค้าเลื่อน, Forwarder, ของไม่พอ, เอกสาร) + ช่องอธิบาย |
| WF-05 | Workflow | Medium | `index.html:2517-2531` `saveBooking()` · `index.html:2101` `REQ_BK` · `index.html:2579` `SLOTS` | ติ๊ก `Customer ต้องการรูป` แล้วยังกด `Save · Delivered Complete` ได้ทั้งที่รูป 5 ช่องยังไม่ครบ (หน้า Booking มีแค่ตัวกรอง "📷 รูปยังไม่ครบ") | ปิดงานโดยไม่มีหลักฐานรูปตามที่ลูกค้าต้องการ | `REQ_BK` ไม่มีเงื่อนไขรูป | เมื่อ `p.photoReq` ต้องมีรูปครบ 5 slot ก่อน Delivered |
| WF-06 | Workflow | Medium | `index.html:2525-2530` `saveBooking()` | Container No. ผิดรูปแบบ หรือซ้ำกับแผนอื่น เป็นแค่ alert "ข้อสังเกต" หลังบันทึกไปแล้ว · ไม่ตรวจ check digit ISO 6346 | เลขตู้ผิดบนใบส่งงาน / Invoice | ตรวจหลัง persist | ตรวจก่อนบันทึก + check digit + ต้องยืนยันพร้อมเหตุผลถ้าซ้ำ (Snippet S-WF06) |
| WF-07 | Workflow | Medium | `index.html:2373` `onchange="dimPageSet(planId,this.value)"` · `index.html:2351` `DSTAT` · คอมเมนต์ `index.html:2498` | หน้า WH FG · Dimension เปลี่ยน dropdown แล้วบันทึกทันที ไม่มี confirm · NG = "Re-calculate → Approve" ไม่มีการตรวจซ้ำและไม่บันทึกเหตุผล NG | กดพลาดเปลี่ยนสถานะอนุมัติ · ไม่รู้ว่า NG เพราะอะไร | ออกแบบให้เร็ว (one click) | ปุ่ม Approve / NG แยก + เหตุผล NG + ผู้อนุมัติ (มีใน `updated_by` แต่ไม่ผูกกับเหตุการณ์) |
| WF-08 | Workflow | Medium | `index.html:3241` ข้อความ `floorOver()` · `index.html:3263` "ต้องแยกตู้" | เมื่อเกินตู้ ระบบบอกให้แยกตู้ แต่ไม่มีเครื่องมือแยก ผู้ใช้ต้องสร้างแผนใหม่และพิมพ์ Model / Qty ซ้ำเอง | เสียเวลา และยอดรวม 2 ตู้อาจไม่ตรง Order | ไม่มี workflow "Split" | ปุ่ม `แยกส่วนเกินไปตู้ใหม่` คัดลอก Model ที่เหลือพร้อมยอด (ดู Roadmap) |
| WF-09 | Workflow | Low | `index.html:2385` `schedSave()` | ETD PTM Date ตรวจแค่ว่ามีค่า ย้อนหลังหรือก่อน Request Date ก็รับ | วันส่งผิดทำให้ Delay ทันที | ไม่มีกฎช่วงวันที่ | เตือนเมื่อ ETD < วันนี้ หรือ < Request Date |
| WF-10 | Workflow | Low | `STATUS.md:3` (v3.35) · `README.txt` (SharePoint / Google) | เอกสารสถานะล้าสมัย 40 เวอร์ชัน · README.txt ยังอธิบายระบบ SharePoint | คนใหม่เข้าใจระบบผิด | ไม่มีขั้นตอนอัปเดตเอกสาร | อัปเดต STATUS.md ทุก merge · ย้าย README.txt เป็นประวัติ |
| WF-11 | Workflow | Low | `index.html:349` `init()` · `index.html:354` `refreshData()` · `index.html:1952` `savePlan()` · `index.html:2036` `savePart()` (`googleConnected`) | โค้ดโหมด Local / Google Apps Script เก่ายังอยู่ ถูก `supabase.js` แทนที่ตอนรันจริง (เช่น `savePlan` เวอร์ชันเก่าไม่ตรวจสิทธิ์) | ผู้ดูแลโค้ดสับสนว่าใช้ตัวไหน | ไม่เคยลบ legacy | ลบหรือแยกเป็นโหมด demo ชัดเจน |
| WF-12 | Workflow | Medium | `index.html:1702-1705` `printShipmentSlip()` · `index.html:1854-1857` `printSlipSketch()` | พิมพ์ Slip / Sketch ได้จากแผนที่ยังไม่ Save, เกินตู้ (Save ถูก Block) หรือยังไม่ Approve Dimension และไม่มีลายน้ำ "ร่าง" | หน้างานได้เอกสารที่ไม่ใช่แผนจริง | ปุ่มพิมพ์ไม่ผูกสถานะ | พิมพ์จาก Calculate ได้เฉพาะแผนที่ Save แล้ว หรือใส่ลายน้ำ `DRAFT · ยังไม่บันทึก` และห้ามพิมพ์เมื่อ `floorOver().over` |
| WF-13 | Workflow | High | `index.html:1303` `planEditable()` ตรวจแค่สิทธิ์ · `supabase.js:126-139` | แผนที่ Delivered Complete หรือ Cancel แล้ว ยัง `loadPlan` → แก้ Pallet → Save ทับได้ (ไม่มีล็อกตามสถานะ) | ข้อมูลที่ส่งไปแล้วถูกแก้ย้อนหลัง ไม่ตรงเอกสาร และไม่มี Audit Log (DS-01) | สิทธิ์อิงบทบาทอย่างเดียว | ล็อกแผนเมื่อ Delivered / Cancel · แก้ได้ต้อง Re-open พร้อมเหตุผล (Snippet S-WF13) |
| WF-14 | Workflow | High | `supabase.js:126` `savePlan()` ตรวจแค่ login, Model, พื้นตู้, สิทธิ์ · `index.html:360` `dashDate()` | Save ได้โดยไม่มี Request Date, Ship By, Type Shipment, Destination, Port · [ข้อมูลจริง Supabase] 3 / 19 แผนไม่มี Destination และ Ship By (2 แผนในนั้นไม่มี Request Date) | แผนหายจาก Management Overview, Plan ID ได้รหัส X, เอกสารไม่มีปลายทาง · (Delivery Board ยังแสดงในรายการ Wait) | ไม่มีด่านช่องบังคับ | ด่าน "Order ยืนยัน" ตรวจช่องบังคับก่อนส่งต่อคลัง (ที่มา: Duet #2 · แก้ข้อความผลกระทบหลังตรวจโค้ด) |
| WF-15 | Workflow | High | หน้า `index.html:290-311` · สถานะคำนวณสดจาก `boardStatus()` `index.html:2133-2141` และ `stageSteps()` `index.html:2178` ไม่ได้เก็บเป็นค่า | งาน 1 Shipment กระจาย 5 หน้า (Shipment Order Record, Dimension, Schedule, Booking, Board) ไม่มีสถานะรวมที่บอกว่า "รอใคร" · [ข้อมูลจริง Supabase] 19 แผน: Dimension 5, Confirm Schedule 1, Delivered 1 | งานค้างโดยไม่มีใครรู้ · KPI วัดไม่ได้ | ระบบโตจากเครื่องคำนวณ แล้วเติมหน้า Delivery ทีละหน้า | สถานะ Shipment เดียว 7 ขั้น + `shipment_events` + หน้า "งานของฉัน" (ที่มา: Duet #1 · `05_compare_duet_merge.md` หัวข้อ 4) |

### 3.3 มิติ 3 · Data Integrity, Security & Error Handling

| ID | มิติ | Severity | ไฟล์:บรรทัด / ฟังก์ชัน | อาการ / ความเสี่ยง | ผลกระทบหน้างาน | สาเหตุรากเหง้า | แนวทางแก้ |
|---|---|---|---|---|---|---|---|
| DS-01 | Data | High | `supabase.js:89` (`updated_by` ค่าล่าสุดเท่านั้น) · `part_master` ไม่มี `updated_by` [ข้อมูลจริง Supabase] · `docs/SECURITY.md` หัวข้อ 6 | ไม่มีประวัติว่าใครแก้อะไรเมื่อไร ทั้งแผนและ Part Master | สอบสวนเหตุ (ส่งผิด / น้ำหนักผิด) ไม่ได้ ไม่ผ่าน Audit ลูกค้า | ออกแบบเก็บ state ล่าสุดอย่างเดียว | ตาราง `audit_log` + trigger บันทึก before/after (Snippet S-DS01) |
| DS-02 | Data | High | `supabase.js:141` `savePart()` ตรวจแค่ Model Code · `index.html:2008-2009` Import เตือนแต่ยอมรับ | Part Master แก้ได้ทันทีโดยไม่มีกฎตรวจ และมีผลกับทุกการคำนวณถัดไป · ข้อมูลจริง: 96 แถวว่าง, 28 แถว Qty/Pallet ไม่ลงตัว, 57 แถว Net > Gross/Pallet เกิน 0.01 kg (เทียบตรง ๆ 397 แถว ส่วนใหญ่เป็นเศษปัดทศนิยม), 32 แถว Pallet H ≤ 13 cm | ทุกแผนที่ใช้ Model เหล่านี้ผิด | ไม่มี Validation + ไม่มีขั้นอนุมัติ Master | กฎ Validation (หัวข้อ 4 S-03) + สถานะ Master "รออนุมัติ" + รายงาน Master Health ทุกสัปดาห์ |
| DS-03 | Security | Medium | `supabase.js:41-60` 2FA เป็นทางเลือก · `supabase.js:5-6` `CLC_SIGNUP_ENABLED` ค่าเริ่มต้นเปิด · Security Advisor | admin ไม่ถูกบังคับเปิด 2FA · Leaked password protection ปิด (WARN) · สมัครเองได้ (บัญชีใหม่ไม่มี role จึงยังไม่เห็นข้อมูล) | รหัสผ่าน admin รั่ว = เข้าถึงทุกอย่าง | ตั้งค่า Auth ยังไม่ครบ (`STATUS.md` รายการผู้ใช้ต้องทำ ข้อ 6) | บังคับ 2FA สำหรับ admin · เปิด Leaked password protection · ปิด sign-up |
| DS-04 | Security | Medium | `index.html:1` CSP `script-src 'self' 'unsafe-inline'` · inline handler 240 จุด · `innerHTML` 77 จุด | การป้องกัน XSS พึ่ง `esc()` / `jsq()` ทุกจุด ถ้ามีจุดใหม่ลืม escape CSP จะไม่ช่วย | ถ้ามี XSS ผู้โจมตีใช้ session ผู้ใช้แก้แผนได้ | หน้าเดียวใช้ inline handler เช่น `onclick="savePlan()"` | ย้ายเป็น `addEventListener` แล้วตัด `'unsafe-inline'` (แผนเดิมใน `docs/SECURITY.md` หัวข้อ 6) |
| DS-05 | Error | Medium | `alert(` 48 จุดใน `index.html` + 22 จุดใน `supabase.js` · `confirm(` 15 + 6 จุด · `catch(e){}` ว่าง 19 + 6 จุด เช่น `supabase.js:130` · `supabase.js:38` | Error ส่วนใหญ่แสดงแค่ alert ภาษาอังกฤษจาก server หรือถูกกลืนเงียบ ไม่มี log กลาง | หน้างานไม่รู้ว่าบันทึกไม่สำเร็จ / IT ย้อนดูไม่ได้ | ไม่มีกลยุทธ์ error handling กลาง | ตาราง `client_errors` + ข้อความไทยตามรหัส error + toast/banner แทน alert |
| DS-06 | Data | Medium | `supabase/migrations/` มี `create table` แค่ `user_roles`, `delivery_photos` | DDL ของ `part_master`, `shipment_plans`, `destination_ports`, `shipment_options` ไม่พบใน repo | สร้างระบบใหม่ / สำรองข้อมูลจาก repo ไม่ได้ schema คลาดเคลื่อนได้ | ตารางถูกสร้างจาก dashboard | export DDL เป็น migration ตั้งต้น |
| DS-07 | Data | Low | Security Advisor: `part_master_backup_20261203`, `part_master_hbackup_20261203` | ตารางสำรองค้างใน schema public (RLS เปิด ไม่มี policy จึงไม่มีใครอ่านผ่าน API) | ความสับสน / ข้อมูลเก่าค้าง | สำรองด้วยมือ | กำหนดอายุเก็บ ย้ายไป schema ส่วนตัว หรือ export แล้วลบ (ให้ผู้ใช้ตัดสินใจ) |
| DS-08 | Security | Low | `docs/SECURITY.md` หัวข้อ 6 · `supabase/functions/photos/handler.mjs:99-117` | Edge `photos` ไม่มี rate limit · ไฟล์ที่ขอ URL แล้วไม่ commit ค้างใน R2 | ค่าใช้จ่าย R2 / ขยะในถัง | ยังไม่ได้ตั้ง | R2 Lifecycle rule + rate limit ต่อผู้ใช้ |
| DS-09 | Data | Medium | `supabase.js:140` `deletePlan()` ใช้ `.delete()` | ลบแผนเป็น hard delete (รูปใน R2 ถูก purge ด้วย) ไม่มีถังขยะ | ลบพลาดแล้วกู้ไม่ได้ (ต้องพึ่ง backup DB ทั้งก้อน) · KPI ย้อนหลังหาย | ไม่มี soft delete | `deleted_at` + ซ่อนจากหน้าจอ + กู้คืนได้ 30 วัน |
| DS-10 | Data | High | `unitHeights()` `index.html:525-536` ใช้ Pallet H ตาม Master · `index.html:3159` `pl.h=pl.h\|\|125` | Pallet H ไม่สอดคล้องกับจำนวนชั้นกล่อง · [ข้อมูลจริง Supabase] (Pallet H − 13) ÷ Carton H ไม่ลงตัว ±0.1 ชั้น 1,566 / 4,364 แถว (860 แถวลงตัวถ้าไม่หักฐาน) · ค่า 155 cm ซ้ำ 341 แถว · เกิน 600 cm 5 แถว · Pallet 1×1 cm 23 แถว | ความสูง การซ้อน 2 ชั้น และ 3D ผิด → พื้นตู้ / การซ้อนผิด | ไม่มีกฎตรวจ และไม่ชัดว่า Pallet H รวมฐาน 13 cm หรือไม่ | หน้าสุขภาพข้อมูล + กฎตรวจตอนแก้ / Import + ยืนยันวิธีวัด (Q15: ผู้ใช้ตอบว่าไม่รวมฐาน แต่ข้อมูล 2,784 แถวลงตัวแบบรวมฐาน 860 แถวลงตัวแบบไม่รวม · เครื่องคำนวณเดาเองรายแถวด้วย `pmBaseMissing()` `index.html:507-514` → ต้องวัด Pallet จริงก่อนตัดสิน) (ที่มา: Duet #5-6 · ตัวเลขตรวจซ้ำใหม่) |
| DS-11 | Data | Medium | `supabase.js:142-145` `masterImportInsert` · `index.html:2001-2010` | Import AS400 เพิ่มได้เฉพาะ Part ใหม่ Part เดิมที่ AS400 แก้แล้วไม่ถูกอัปเดต | Master ห่างจาก AS400 เรื่อย ๆ คำนวณด้วยค่าเก่า | ออกแบบให้ปลอดภัย (ไม่ทับ) แต่ไม่มีทางอัปเดต | Sync แบบเทียบความต่าง ให้คลังติ๊กรับทีละรายการ + Audit (ที่มา: Duet #8) |
| DS-12 | Data | Medium | `supabase.js:89` `toPlan()` · `supabase.js:90` `fromPlan()` · Performance Advisor | ข้อมูลแผนเก็บซ้ำ 2 ที่ (คอลัมน์ + `payload`) · คอลัมน์ `etd` ว่างทุกแผน · index `etd`, `destination` ไม่เคยถูกใช้ | ค่าขัดกันได้ รายงานผิด (BL-16) | ย้าย logic ไป `payload` โดยไม่ล้างคอลัมน์เดิม | คอลัมน์เดียวต่อค่า · เขียน `etd` จริง · ลบ index ที่ไม่ใช้ (ที่มา: Duet #13) |
| DS-13 | Security | High | `STATUS.md:27` "เพิกถอน Cloudflare token ที่หลุด" (รายการงานที่ผู้ใช้ต้องทำ) | มี token Cloudflare หลุด และยังอยู่ในรายการรอเพิกถอน · ไม่พบใน repo ว่าเพิกถอนแล้ว | ถ้ายังใช้ได้ ผู้อื่นอาจเข้าถึง R2 (รูปตู้) หรือทรัพยากร Cloudflare อื่น | งานค้างนอกโค้ด | เพิกถอนทันที ออก token ใหม่สิทธิ์น้อยที่สุด แล้วอัปเดต `STATUS.md` (ที่มา: Duet #11 · ต้องยืนยัน Q14) |
| DS-14 | Security | Low | `supabase/functions/photos/handler.mjs:8`, `supabase/functions/users/handler.mjs:10` `DEFAULT_ORIGINS` | ถ้าไม่ได้ตั้ง secret `ALLOWED_ORIGINS` Edge Function จะยอมรับ localhost 3 ค่า และโดเมน github.io ส่วนตัวอีก 1 โดเมน | เว็บที่ไม่ใช่ของบริษัทเรียก Edge Function ด้วย session ของผู้ใช้ที่ login ที่นั่นได้ | ค่าเริ่มต้นสำหรับทดสอบ | ค่าเริ่มต้นเหลือเฉพาะโดเมนจริง · ตั้ง `ALLOWED_ORIGINS` เสมอ (ที่มา: Duet #11 + ตรวจเพิ่ม) |

### 3.4 มิติ 4 · Performance, Code Quality & Maintainability

| ID | มิติ | Severity | ไฟล์:บรรทัด / ฟังก์ชัน | อาการ / ความเสี่ยง | ผลกระทบหน้างาน | สาเหตุรากเหง้า | แนวทางแก้ |
|---|---|---|---|---|---|---|---|
| PQ-01 | Code | Medium | `index.html` 4,187 บรรทัด / 572 KB · 8 บรรทัดยาวเกิน 2,000 ตัวอักษร (ยาวสุด 7,543 ตัวอักษรที่บรรทัด 334) · `CLAUDE.md` เตือนเรื่อง `//` ในบรรทัดเดียว | แก้จุดเล็กต้องแตะไฟล์ใหญ่ · review ยาก · merge conflict ง่าย | ทุกเวอร์ชันมีความเสี่ยงถดถอย (regression) สูง | โตจากต้นแบบไฟล์เดียว | แยกโมดูล `calc/`, `ui/`, `data/` เป็น ES modules (ไม่ต้องมี build) |
| PQ-02 | Code | Medium | `index.html:340` ตัวแปร global · `index.html:4103` `withPlanCtx()` สลับ global ชั่วคราว · `index.html:2708` `PD3.draw` สลับ `models` | ฟังก์ชันคำนวณอ่าน/เขียน global (`allocations`, `models`) แทนรับพารามิเตอร์ | ถ้า error กลางทาง ข้อมูลแผนหนึ่งอาจปนอีกแผน | สถาปัตยกรรมเดิม | ทำให้เครื่องคำนวณเป็น pure function รับ `plan` คืน `result` |
| PQ-03 | Perf | Medium | `index.html:1951` `makePlanBase()` เรียก `planStacking()` 2 ครั้ง · `index.html:3339-3358` loop + `JSON.stringify/parse` snapshot · `index.html:3396-3407` mask สูงสุด 31 ชุด | คำนวณซ้ำหนัก [รันเครื่องคำนวณ] 0.2-0.8 วินาทีบน server สำหรับ 4-12 Model (บน Tablet คลังน่าจะช้ากว่าหลายเท่า) | หน้าจอค้างตอนเพิ่ม Model / เปลี่ยน Qty | ไม่มี memoization / worker | memoize ตาม signature ของ allocations + ย้ายไป Web Worker |
| PQ-04 | Perf | Low | `index.html:355` `renderAll()` | ข้อมูลเปลี่ยนนิดเดียว render 8 หน้า รวมหน้าที่ซ่อนอยู่ | ใช้ CPU / แบตเตอรี่ Tablet | render แบบรวม | render เฉพาะหน้าที่เปิด + dirty flag |
| PQ-05 | Code | Medium | `index.html:619` `MIX_*` · `index.html:1939` `CONT_PROFILES` · `index.html:4007` `CARTON_CONT` · `index.html:411` `MIX_SIM_CM` · `index.html:2131` `BSTAT` | กฎธุรกิจ (130 cm, 125±5, ยื่น 6/12 cm, 7 kg, รายการตู้) ฝังในโค้ด | เปลี่ยนกฎ 1 ค่า = ออกเวอร์ชันใหม่ + deploy | ไม่มีตาราง rule | ตาราง `rule_params` มีเวอร์ชันและวันมีผล (ดู Prototype หน้า Admin) |
| PQ-06 | Code | Low | `index.html:497` คอมเมนต์สูตร v3.60 · `README.txt` "no 3D loading layout" | คอมเมนต์ / เอกสารไม่ตรงพฤติกรรมจริง | นักพัฒนาแก้ผิดจุด | ไม่มี checklist เอกสารใน PR | แก้คอมเมนต์ + ข้อ "อัปเดตคอมเมนต์ที่เกี่ยว" ใน PR template |
| PQ-07 | Test | Low | `package.json` script `test` (70 ไฟล์ต่อกัน) · `.github/workflows/test.yml` | เทสต์ดี แต่ไม่มีการวัด coverage และเกณฑ์ "Order สุ่ม ≥ 40 ชุด" (`CLAUDE.md`) ยังทำด้วยมือ ไม่อยู่ใน CI | ถดถอยในกรณีที่ไม่มีเทสต์ | เทสต์เขียนตามเคส | Property test สุ่ม Order + invariant (ยอดครบ, Mix ≤ 130, พื้น ≤ ความจุ, Net ≤ Gross) ใน CI |
| PQ-08 | Perf | Low | Performance Advisor | index ไม่ถูกใช้ 4 ตัวใน `shipment_plans` · FK ไม่มี index 2 ตัว · policy ซ้ำใน `user_roles` | ยังไม่มีผล (ข้อมูลน้อย) | — | เก็บกวาดเมื่อข้อมูลโต |
| PQ-09 | Perf | Low | `supabase.js:91` `fetchAllRows` · `supabase.js:103-104` | event เดียวโหลดทั้งตาราง (Part Master 4,492 แถว) แล้ว `JSON.stringify` เทียบ | ช้าลงเมื่อข้อมูลโต | ไม่ใช้ payload ของ realtime | ดึงเฉพาะแถวที่เปลี่ยนตาม primary key |
| PQ-10 | Code | Low | `package.json` (26/11/2026 = 2.9.0 · 17/12/2026 = 3.75.0) · README หัวข้อเวอร์ชัน | ออก v3.0 → v3.75 ในราว 3 สัปดาห์ (หลายเวอร์ชันต่อวัน) | ผู้ใช้ต้อง Ctrl+Shift+R และเรียนรู้ใหม่บ่อย · ความเสี่ยงถดถอยสูง | แก้ตามคำขอทีละเรื่อง | รอบปล่อยรายสัปดาห์ + บันทึกการเปลี่ยนแปลงภาษาผู้ใช้ (ที่มา: Duet ปัญหาหลักข้อ 5) |

### 3.5 มิติ 5 · UX/UI & Shop-Floor Usability

| ID | มิติ | Severity | ไฟล์:บรรทัด / ฟังก์ชัน | อาการ / ความเสี่ยง | ผลกระทบหน้างาน | สาเหตุรากเหง้า | แนวทางแก้ |
|---|---|---|---|---|---|---|---|
| UX-01 | UX | Medium | `alert(` 70 จุด (48 ใน `index.html`, 22 ใน `supabase.js`) เช่น `index.html:389`, `supabase.js:113` · `confirm(` 21 จุด | กล่องข้อความของเบราว์เซอร์บังจอ อ่านไกลไม่ได้ กด OK โดยไม่อ่านง่าย บาง error เป็นภาษาอังกฤษจาก server | พนักงานไม่เข้าใจว่าต้องทำอะไรต่อ | ใช้ alert แทน UI | Banner สี Andon อยู่กับที่ + บอก "ทำอะไรต่อ" + ปุ่มลัด |
| UX-02 | UX | Medium | `bookModal` `index.html:334` (input 24 ช่อง ปุ่ม 16 ปุ่ม) | Dialog เดียวรวม Prep, Dimension, Forwarder, 3D, Delivered, Photo, Slide, Cancel, Re-open · Cancel ใช้ช่องเหตุผลร่วมกับ Slide | กดผิดปุ่ม (Cancel กับ Slide อยู่ใกล้กัน) / ใช้เวลานาน | เพิ่มฟีเจอร์เข้า Dialog เดิม | แยกเป็นแท็บตามบทบาท + ปุ่มอันตรายแยกโซนสีแดง |
| UX-03 | UX | Medium | `renderDeliveryBoard()` `index.html:2183` · `BSTAT` `index.html:2131` (8 สี) | Delivery Board เป็นตารางหนาแน่น ไม่มีโหมดจอใหญ่ / Auto-refresh สำหรับจอคลัง · สีเหลือง Slide (#F2B705) กับสีม่วงรอยืนยันอ่านยากจากระยะไกล | หัวหน้างานต้องเดินมาดูใกล้ ๆ | ออกแบบสำหรับ Desktop | โหมด Andon (Prototype ส่วนที่ 1) |
| UX-04 | UX | Medium | `bk_containerNo`, `bk_sealNo`, `bk_invoiceNo`, `bk_truckPlate` (`index.html:334`) | พิมพ์เลขตู้ / ซีล / Invoice / ทะเบียนด้วยมือทั้งหมด ไม่มีสแกน | พิมพ์ผิดบนเอกสารส่งออก | ไม่มีโครงสร้าง barcode | สแกนด้วยกล้อง (BarcodeDetector) + QR บนป้าย Pallet |
| UX-05 | UX | Low | `index.html:1319` `allocRow()` · `index.html:1888-1890` `editAlloc()` | แก้ตัวเลขในตาราง Allocation ได้ตรง ๆ แก้ Qty แล้วแถวถูกล็อกเป็น Manual ทันที | แก้พลาดโดยไม่รู้ตัว แถวไม่คำนวณใหม่อีก | ตารางแก้ได้ตลอด | โหมด "แก้ไขด้วยมือ" แยก + แสดงสิ่งที่ต่างจาก Auto |
| UX-06 | UX | Low | `index.html:2034` `renderParts()` `arr.slice(0,250)` | รายการ Part แสดง 250 แถวแรก (มีตัวนับ x / y) | คิดว่า Part ไม่มีในระบบ | กันหน้าช้า | Paging / ค้นหาก่อนแสดง + ข้อความ "แสดง 250 จาก N" ชัด ๆ |
| UX-07 | UX | Low | `index.html:2131` `BSTAT.done='สำเร็จ'` · `index.html:2120-2122` `delivInfo()` "Delivered Complete" · `index.html:2126` "Firm · รอส่ง" | สถานะเดียวกันมีหลายชื่อในแต่ละหน้า | สื่อสารข้ามทีมสับสน | ไม่มี glossary | ตารางคำศัพท์กลาง 1 สถานะ = 1 ชื่อ 1 สี |
| UX-08 | UX | Low | `index.html:1337-1364` `LOGO_KEY` ใน localStorage | โลโก้บนใบพิมพ์เก็บในเครื่องแต่ละเครื่อง | Slip จากต่างเครื่องหน้าตาไม่เหมือนกัน | เก็บแบบ local | เก็บโลโก้ในตารางตั้งค่ากลาง |
| UX-09 | UX | Low | `index.html:3263` `renderFloorStatus()` `Math.ceil(st.physical/(st.cap*(st.on?2:1)))` | ข้อความ "ต้องแยกตู้ (อย่างน้อย N ตู้)" คิดจาก Physical ÷ (ความจุ × 2) โดยสมมติว่าทุก Pallet ซ้อนได้ · [รันเครื่องคำนวณ] 29 Pallet ที่ซ้อนได้จริงแค่ 2 คู่ ข้อความบอก "อย่างน้อย 1 ตู้" ทั้งที่ต้องใช้ 2 ตู้ | ผู้วางแผนจองตู้ไม่พอ | สูตรประมาณการหยาบ | คำนวณจากตำแหน่งที่ซ้อนได้จริง (`st.floorUsed`) เช่น `Math.ceil(st.floorUsed/st.cap)` |
| UX-10 | UX | Medium | `<section id="calculate">` `index.html:292-304` (5 ส่วนในหน้าเดียว) | Shipment Order Record รวมงาน Logistics (Order) กับงานคลัง (Load Plan) ในหน้าเดียวยาว ไม่มีขั้นตอนและผู้รับผิดชอบแต่ละส่วน | คนละฝ่ายแก้ส่วนของกันและกัน ไม่รู้ว่าส่วนตัวเองเสร็จหรือยัง | หน้าโตตามฟีเจอร์ | Wizard 3 ขั้น: Order (Logistics) → Load Plan (คลัง) → ตรวจและบันทึก (ที่มา: Duet #3) |

---

## 4. Snippet แนวทางแก้ (ตัวอย่างประกอบ ไม่ได้แก้ไฟล์จริง)

**S-01 · ตรวจ payload ในโหมด Pallet (BL-01)**
```javascript
function floorOver(){
  if(ltype()==='carton')return cartonOver(cartonCalc());
  const st=planStacking(),type=$('containerType').value;
  const goods=allocations.reduce((s,a)=>s+n(a.grossKgPallet),0);
  const gross=goods+skidCount()*PALLET_TARE_KG;            // skidCount() จาก S-02
  const cm=cartonCont(type),pay=cm.payload>0&&gross>cm.payload;
  const overFloor=st.floorUsed>st.cap;
  return {used:st.floorUsed,physical:st.physical,pairs:st.pairs.length,cap:st.cap,type,over:overFloor||pay,pay,
    msg:pay?'ไม่สามารถบันทึกได้: Gross '+fmtI(gross)+' kg เกิน payload '+fmtI(cm.payload)+' kg ('+type+')'
           :'ไม่สามารถบันทึกได้: ใช้พื้น '+st.floorUsed+' / '+st.cap+' ตำแหน่ง ('+type+')'};
}
```

**S-02 · นับ Skid จริงสำหรับ Tare (BL-02 · รอยืนยันกฎ Q1)**
```javascript
function skidCount(){
  const keys=new Map();
  allocations.forEach((a,i)=>{
    const g=String(a.mixGroup||'').trim(),mix=g&&!['n','no'].includes(g.toLowerCase());
    const key=mix?'mix:'+g.toLowerCase():'row:'+i;
    keys.set(key,mix?1:(isDoubled(a)?2:1));
  });
  return [...keys.values()].reduce((s,x)=>s+x,0);
}
// summary: pallets = skidCount() · floorPositions = planStacking().floorUsed (แสดงแยกกัน)
```

**S-03 · ด่านข้อมูล Part Master ก่อนรับ Model (BL-03, DS-02)**
```javascript
function partIssues(p){
  const bad=[];
  if(!(n(p.qtyCarton)>0))bad.push('Qty/Carton');
  if(!(n(p.qtyPallet)>0))bad.push('Qty/Pallet');
  if(n(p.qtyCarton)>0&&n(p.qtyPallet)%n(p.qtyCarton)!==0)bad.push('Qty/Pallet ไม่ลงตัวกับ Qty/Carton');
  if(!(n(p.cartonW)>0&&n(p.cartonD)>0&&n(p.cartonH)>0))bad.push('Carton W×D×H');
  if(!(n(p.palletH)>MIX_BASE_H))bad.push('Pallet H ต้องมากกว่า '+MIX_BASE_H+' cm');
  if(!(n(p.grossCarton)>0&&n(p.grossPallet)>0))bad.push('Gross Weight');
  if(n(p.netPC)*n(p.qtyPallet)>n(p.grossPallet)+0.01)bad.push('Net รวมมากกว่า Gross/Pallet');
  return bad;
}
// addModel(): const bad=partIssues(p); if(bad.length) return showBlock('Part Master ไม่พร้อมคำนวณ: '+bad.join(', '));
```

**S-04 · Net ≤ Gross ทุกแถว (BL-04)**
```javascript
// ใน recalcDerived() หลังคำนวณ netKg ของทุกแถว
allocations.forEach(a=>{a.netWarn=n(a.netKg)>n(a.grossKgPallet)+0.01});
// renderSummary(): ถ้ามีแถว netWarn ให้แสดงแถบแดง "Net มากกว่า Gross — ตรวจ Net Weight ใน Part Master" และ Block Save
```

**S-05 · กรองสินค้าที่ห้ามซ้อน (BL-05 · ต้องเพิ่มคอลัมน์ใน Part Master ก่อน)**
```javascript
const canStackPart=p=>String(p&&p.stackable||'Y').toUpperCase()!=='N';
// autoStackOnOverflow(): if(!canStackPart(p))return;          // ข้าม Model ที่ห้ามซ้อน
// planStacking(): pl.canBottom=!pl.doubled&&pl.flat&&pl.h<=MIX_MAX_H&&pl.rows.every(a=>canStackPart(partFor(a.packingModel)));
//                 t.gross<=Math.min(b.gross, b.maxTopKg||Infinity)
```

**S-07 · Block เมื่อความสูงตำแหน่งเกินตู้ (BL-07)**
```javascript
const tooTall=st.positions.filter(ps=>ps.reduce((h,pl)=>h+n(pl.h),0)>st.H+1e-6);
if(tooTall.length)return {over:true,msg:'ไม่สามารถบันทึกได้: '+tooTall.length+' ตำแหน่งสูงเกิน '+st.H+' cm'};
```

**S-08 · กันปี พ.ศ. (BL-08)**
```javascript
function dmyParse(t){
  const m=/^\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})\s*$/.exec(t||'');if(!m)return '';
  let d=+m[1],mo=+m[2],y=+m[3];
  if(y>=2400)y-=543;                                    // ปี พ.ศ. → ค.ศ. (แจ้งผู้ใช้ด้วย toast)
  const now=new Date().getFullYear();if(y<now-2||y>now+2)return '';
  const x=new Date(y,mo-1,d);
  return x.getFullYear()===y&&x.getMonth()===mo-1&&x.getDate()===d?y+'-'+pad2(mo)+'-'+pad2(d):'';
}
```

**S-09 · Actual Qty (BL-09)**
```javascript
function setActual(i,v){
  if(v!==''&&!(n(v)>=0))return showBlock('Revise Actual WH Qty ต้องเป็น 0 หรือมากกว่า');
  models[i].actualQty=v===''?null:n(v);
  const m=models[i];if(m.actualQty!==null&&Math.abs(m.actualQty-m.planQty)>m.planQty*0.1)showWarn(m.model+': Actual ต่างจาก Plan เกิน 10%');
  generateAllocations();renderCalc();
}
// savePlan(): if(allocations.reduce((s,a)=>s+n(a.qtyPallet),0)<=0) return showBlock('แผนนี้ไม่มีจำนวนชิ้นงาน');
```

**S-13 · วันที่เวลาไทยกลาง (BL-13)**
```javascript
const bkkDay=(d=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(d);   // yyyy-mm-dd
```

**S-WF01 · เหตุการณ์แบบเพิ่มอย่างเดียว (WF-01)**
```javascript
function addEvent(p,type,data){p.events=(p.events||[]).concat([Object.assign({type,at:new Date().toISOString(),by:window.clcAdmin&&clcAdmin.me()},data)])}
async function reopenBooking(){
  const id=$('bookModal').dataset.plan,p=plans.find(x=>x.planId===id);if(!p||!p.cancel)return;
  const why=$('bk_reopenReason').value.trim();if(!why)return showBlock('ระบุเหตุผล Re-open');
  if(!confirm('Re-open แผน '+id+' ที่ Cancel แล้ว?'))return;
  const snap=bkSnap(p);addEvent(p,'reopen',{reason:why,cancel:p.cancel});p.cancel=null;
  if(!await persistPlan(p)){bkRestore(p,snap);return}
  closeModal('bookModal');renderAll();
}
```

**S-WF02 · ป้องกันบันทึกทับ (WF-02)**
```javascript
// supabase.js · savePlan() กรณีแก้แผนเดิม
const {data,error}=await cloud.from('shipment_plans').update(toPlan(p))
  .eq('plan_id',p.planId).eq('updated_at',prev.updatedAt).select('plan_id');
if(!error&&(!data||!data.length))return showBlock('มีผู้อื่นแก้แผนนี้ระหว่างที่คุณแก้ — กด Reload แล้วทำใหม่');
```

**S-WF06 · Container No. check digit ISO 6346 (WF-06)**
```javascript
function iso6346Ok(c){
  if(!/^[A-Z]{4}\d{7}$/.test(c))return false;
  const v=ch=>{if(/\d/.test(ch))return +ch;let x=10+ch.charCodeAt(0)-65;return x+Math.floor((x-1)/10)};
  let sum=0;for(let i=0;i<10;i++)sum+=v(c[i])*Math.pow(2,i);
  return (sum%11)%10===+c[10];
}
```

**S-WF13 · ล็อกแผนที่ปิดแล้ว (WF-13)**
```javascript
function planEditable(){
  const c=window.clcCan,id=$('planId')&&$('planId').value,p=id&&plans.find(x=>x.planId===id);
  if(p&&(bkComplete(p)||p.cancel))return false;                       // ปิดงานแล้ว: อ่านอย่างเดียว
  if(!c)return true;return id?c('plans.edit'):(c('plans.create')||c('plans.edit'));
}
```

**S-DS01 · Audit Log (DS-01) · SQL ตัวอย่าง ยังไม่ได้รัน**
```sql
create table public.audit_log(
  id bigserial primary key, at timestamptz not null default now(), actor uuid default auth.uid(),
  tbl text not null, row_key text not null, action text not null, before jsonb, after jsonb);
create or replace function public.audit_row() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.audit_log(tbl,row_key,action,before,after)
  values (tg_table_name, coalesce((to_jsonb(new)->>'plan_id'),(to_jsonb(new)->>'model'),(to_jsonb(old)->>'plan_id'),(to_jsonb(old)->>'model')),
          tg_op, case when tg_op<>'INSERT' then to_jsonb(old) end, case when tg_op<>'DELETE' then to_jsonb(new) end);
  return coalesce(new,old);
end $$;
create trigger audit_plans after insert or update or delete on public.shipment_plans for each row execute function public.audit_row();
create trigger audit_parts after insert or update or delete on public.part_master for each row execute function public.audit_row();
```

---

## 5. หลักฐานจากการรันเครื่องคำนวณจริง [รันเครื่องคำนวณ]

รัน `index.html` v3.75 จริงด้วย jsdom (สคริปต์อยู่นอก repo) ด้วย Part Master **Mock** (ไม่ใช่ข้อมูลลูกค้า) ค่าคงที่ของระบบตามโค้ด ตู้ 40HC (20 ตำแหน่ง สูง 269 cm)

### 5.1 Edge case matrix

| กรณี | Input | ผลจริง | ประเมิน |
|---|---|---|---|
| Plan Qty = 0 / ติดลบ / ตัวอักษร | `planQty` | alert "Enter Plan Shipment Qty" (`index.html:389`) | ✅ กันแล้ว |
| Model ไม่มีใน Master | `modelSearch` | alert "Model Code not found in Part Master" (`index.html:389`) · Paste แสดงรายการที่ไม่พบ (`index.html:3128`) | ✅ |
| Model ซ้ำ Invoice เดียวกัน | `addModel()` | ปฏิเสธ (`index.html:389`) | ✅ |
| Revise Actual WH Qty = −50 | `setActual()` | 0 Pallet · Save ได้ | ❌ BL-09 |
| Part Master ข้อมูล 0 ทั้งแถว · 300 pcs | — | 1 แถว 0 กล่อง สูง 0 cm (3D ใช้ 125) Gross 7 kg CBM 0 · Save ได้ | ❌ BL-03 |
| Qty/Pallet = 0 แต่ Qty/Carton = 10 · 105 pcs | — | 11 Pallet ใบละ 1 กล่อง สูง 125 cm · Gross 77 kg (Tare ล้วน) | ❌ BL-03 |
| กรอก Net Weight/Pallet = 240 ตามป้าย | — | Pallet เศษ 100 pcs: Net 24,000 kg · Gross 137 kg | ❌ BL-04 |
| Mix สูงเกิน 130 cm | autoSplit | แตกเป็นหลาย Pallet อัตโนมัติ (`index.html:625-657`) | ✅ |
| พื้นตู้เกิน | `floorOver()` | Block Save พร้อมข้อความ | ✅ |
| น้ำหนักเกิน payload (Pallet) | — | ไม่มีการตรวจ | ❌ BL-01 |
| Stack = Y มือ สูงเกินตู้ | `setStack()` | chip แดง · Save ได้ | ❌ BL-07 |
| วันที่ 31/02/2026 | `dmyParse()` | ปฏิเสธ (คืนค่าว่าง) | ✅ |
| วันที่ 21/12/2569 (พ.ศ.) | `dmyParse()` | รับเป็น 2569-12-21 | ❌ BL-08 |
| ปัดเศษน้ำหนัก / ขนาด | `fmtI()` `index.html:344` | แสดงจำนวนเต็ม เก็บทศนิยมจริง | ✅ |
| จำนวนกล่อง | `makeAlloc()` `index.html:495` | `Math.ceil(qty/qtyCarton)` | ✅ |
| ความเร็วเครื่องต่างกัน | งบเวลา `Date.now()` | 15 Order ผลเหมือนเดิม | ⚠️ BL-10 (Low) |

### 5.2 กรณี Mix Pallet ผสม Stack (สรุป · รายละเอียดอยู่ใน `02_user_guide_wi.md` หัวข้อ 4.2)

| ตัวชี้วัด | Auto Stack = Y (ค่าเริ่มต้น) | ปิด Auto Stack = Y (ซ้อน 2 ชั้นแบบจับคู่) |
|---|---|---|
| ก่อนแก้ล้น | 30 ตำแหน่ง > 20 | 30 Pallet |
| หลังแก้ | 19 / 20 ตำแหน่ง | 20 / 20 ตำแหน่ง (10 คู่) |
| Mix Pallet 1 | MDL-B200 130 + MDL-C300 240 + MDL-D400 28 pcs · 127 cm (125±5) | เหมือนกัน |
| Physical Pallet ที่ระบบแสดง | 19 | 30 |
| Tare / Gross | 133 kg / 9,313.3 kg | 210 kg / 9,390.3 kg |
| สังเกต | ต่างกัน 77 kg ทั้งที่สินค้าและ Skid จริงเท่ากัน (30 Skid) → BL-02 | |

---

## 6. ตรวจแล้วไม่พบปัญหา (เพื่อความครบถ้วน)

| หัวข้อ | ผล | หลักฐาน |
|---|---|---|
| Hardcoded secret | ไม่พบใน repo มีแค่ publishable key ในตัวแปร `CLC_KEY` และ URL โครงการ (ออกแบบให้เปิดเผยได้ ข้อมูลป้องกันด้วย RLS) · token Cloudflare ที่หลุดอยู่นอก repo ดู DS-13 | `supabase.js:4`, `supabase.js:10`, `tests/security.test.js` |
| Missing auth ที่ API | ทุกตารางเปิด RLS · role `anon` ไม่มีสิทธิ์ · Edge Function ตรวจ token และ role | `docs/SECURITY.md` หัวข้อ 2, `photos/handler.mjs:73-77`, `users/handler.mjs:50` |
| SQL injection | ไม่มีการต่อ SQL จาก client ใช้ query builder / RPC ที่ตรวจ key ที่อนุญาต | `supabase.js`, `20261201_forwarder_booking.sql:29-32` |
| Library ภายนอก | ไม่โหลดจาก CDN · มี SRI | `index.html:4188`, `vendor/README.md` |
| Plan ID ซ้ำเมื่อบันทึกพร้อมกัน | ลองเลขถัดไปเมื่อ error 23505 สูงสุด 10 ครั้ง | `supabase.js:128-133` |
| ผู้ดูแลคนสุดท้ายถูกลบ | trigger กันไว้ | `20261126_user_permissions.sql:56-87` |

## 7. ข้อสันนิษฐานเพื่อการออกแบบ (ไม่ใช่ข้อเท็จจริงจากโค้ด)

1. สมมติว่าหน้างานบางครั้ง "ซ้อน Pallet นอกตู้แล้วยกเข้า" จึงยกประเด็นความสูงประตู (BL-06) ต้องยืนยันวิธีโหลดจริง
2. สมมติว่ามีสินค้าบางกลุ่มที่ห้ามซ้อนหรือรับน้ำหนักได้จำกัด (BL-05) เพราะ Part Master ไม่มีข้อมูลนี้เลย
3. สมมติว่าเอกสารส่งออก (Invoice / Packing List) ใช้ Gross และจำนวน Pallet จากระบบนี้ จึงประเมิน BL-02 เป็น High
4. Tablet ในคลังสมมติว่าเร็วน้อยกว่า server ที่ใช้ทดสอบ 3-5 เท่า (PQ-03) ยังไม่ได้วัดบนเครื่องจริง
5. บทบาทที่เสนอเพิ่ม (WH FG Supervisor, Logistics Supervisor) เป็นข้อเสนอ ไม่มีในโค้ด
6. ข้อที่มาจาก Claude Duet ถูกตรวจซ้ำกับโค้ด / ข้อมูลจริงแล้วทุกข้อ ตัวเลขที่ทำซ้ำจากฐานข้อมูลไม่ได้ (864 แถว ซึ่งมาจากอีเมล 10 ธ.ค.) ไม่ถูกนำมาใช้ · 394 แถวทำซ้ำได้ แต่ 380 แถวเป็นเศษปัดทศนิยม จึงรายงานคู่กับจำนวนที่เกินเกิน 0.01 kg (14 แถว) ดู `05_compare_duet_merge.md` หัวข้อ 3
