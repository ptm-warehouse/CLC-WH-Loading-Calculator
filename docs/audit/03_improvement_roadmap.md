# 03 · ข้อเสนอปรับปรุงและ Roadmap

| รายการ | ค่า |
|---|---|
| อ้างอิง Finding | `01_audit_report.md` (ID เช่น BL-03, WF-02) |
| หลักการเลือก | ใช้ stack เดิม (Vanilla JS + Supabase + GitHub Pages) ไม่เปลี่ยน framework · แก้ทีละเวอร์ชันตาม `CLAUDE.md` (branch ใหม่, เทสต์, PR, ผู้ใช้ merge เอง) |
| ฉบับ | **ฉบับรวมกับ Claude Duet** · แกน workflow ใหม่ (สถานะ Shipment เดียว, งานของฉัน, Wizard, โหลดตู้มือถือ, หน้าสุขภาพ Part Master) มาจาก Duet · ด่านตรวจและเรื่องตัวเลขมาจาก Audit นี้ · รายละเอียด `05_compare_duet_merge.md` |
| ข้อจำกัดที่ต้องเคารพ | ห้ามแก้ข้อมูล / schema ของ Part Master ใน production โดยไม่มีอนุญาตชัดเจน · การเปลี่ยนกฎจัดวางต้องวัดก่อน / หลังกับ Order จริง + Order สุ่ม ≥ 40 ชุด |

---

## 1. Before vs After Matrix

| ด้าน | ปัจจุบัน (Before) · หลักฐาน | เป้าหมาย (After) | Finding ที่ปิด | ตัวชี้วัดความสำเร็จ |
|---|---|---|---|---|
| Calculation Logic | เครื่องคำนวณ Mix / Stack แข็งแรง แต่รับ Part Master ที่เป็น 0 (`index.html:487`), ไม่ตรวจ payload ในโหมด Pallet (`index.html:3237`), Tare นับ Stack = Y เป็น 1 (`index.html:585`), ไม่รู้ว่าสินค้าซ้อนได้หรือไม่ | ด่าน "ข้อมูลพร้อมคำนวณ" ก่อนรับ Model · ตรวจ น้ำหนัก / ความสูง / พื้น ครบ 3 มิติก่อน Save · นับ Skid จริง · ใช้ attribute `stackable` และ `max_top_kg` | BL-01..05, BL-07..09, BL-14 | แผนที่ Save แล้วมีข้อมูล Master ไม่ครบ = 0 · Gross ตรงกับการชั่งจริง ±1% |
| Workflow | งาน 1 Shipment กระจาย 5 หน้า ไม่มีสถานะรวม (WF-15), Save ได้โดยไม่มีช่องจำเป็น (`supabase.js:126`), ปิดงานแล้วยังแก้ได้ (`index.html:1303`), Re-open ลบ Cancel (`index.html:2556`), สิทธิ์เดียวทำได้ทุกขั้น (`index.html:1304`) | **สถานะ Shipment เดียว 7 ขั้น** (ร่าง → Order ยืนยัน → วางแผนโหลด → Dimension อนุมัติ → Schedule ยืนยัน → เตรียมของครบ → ส่งแล้ว / Cancel) แต่ละขั้นมีเจ้าของคนเดียวและด่านตรวจก่อนเข้า · `shipment_events` แบบเพิ่มอย่างเดียว · แยกสิทธิ์ตามขั้น · รหัสเหตุผลบังคับ | WF-01..15 | การแก้แผนหลังปิดงาน = 0 · เหตุผล Slide / Cancel ครบ 100% · ทุกแผนรู้ว่ารอใคร |
| UX/UI | ตารางหนาแน่น, alert() 70 จุด, Booking Dialog 24 ช่อง, หน้า Shipment Order Record รวมงาน 2 ฝ่าย, ไม่มี Barcode | หน้า **งานของฉัน** ตามบทบาท + Andon จอคลัง (อ่านได้ใน 3 วินาที) · Shipment Detail มี Timeline · **Wizard 3 ขั้น** Order → Load Plan → ตรวจและบันทึก · หน้าโหลดตู้บนมือถือ · Banner แทน alert · สแกนเลขตู้ / ซีล / ป้าย Pallet | UX-01..10 | เวลาปิดงานต่อเที่ยวลดลง 30% · ความผิดพลาดเลขตู้ = 0 |
| Monitoring / KPI | On time / Delay / Slide / Cancel รายเดือน (`index.html:4134-4168`) แต่ Cancel ที่ Re-open หาย, Physical Pallet นับไม่ตรง, Date basis ETD ใช้ Request Date แทน (BL-16), ไม่มี lead time | KPI ชุดใหม่: OTIF, Dimension lead time, Schedule lead time, Container utilization (พื้น / น้ำหนัก / CBM), Pareto เหตุผล Slide / Cancel, Master Health | WF-01, WF-04, BL-02 | KPI ทุกตัวคำนวณย้อนหลังได้จาก event log |
| Data / Security | RLS + 2FA ดีมาก แต่ไม่มี Audit Log, Part Master ไม่มี Validation และไม่สอดคล้องจำนวนมาก (DS-10), Import อัปเดตไม่ได้, ข้อมูลแผนซ้ำ 2 ที่, hard delete, DDL 4 ตารางไม่อยู่ใน repo, token Cloudflare ที่หลุดรอเพิกถอน, Leaked password protection ปิด | `shipment_events` + `audit_log` · Validation + **หน้าสุขภาพข้อมูล Part Master** + **Sync AS400 แบบเทียบความต่าง** · คอลัมน์เดียวต่อค่า · soft delete · schema-as-code · เพิกถอน token + บังคับ 2FA admin | DS-01..14 | ตอบได้ทุกครั้งว่า "ใคร แก้อะไร เมื่อไร" · ไม่มี WARN ใน Security Advisor |
| Architecture | ไฟล์เดียว 572 KB, global state, กฎฝังในโค้ด, คำนวณซ้ำหนัก | แยก ES modules (ไม่ต้องมี build) · เครื่องคำนวณเป็น pure function + Web Worker · ตาราง `rule_params` · optimistic locking | PQ-01..09, WF-02 | แก้กฎ 1 ค่าไม่ต้องออกเวอร์ชัน · คำนวณ ≤ 300 ms บน Tablet |

---

## 2. ข้อเสนอรายเรื่อง (สอดคล้องกับ stack จริง)

### 2.0 แกน Workflow ใหม่ (จาก Claude Duet · แก้ WF-14, WF-15, UX-10)
- **สถานะ Shipment เดียว 7 ขั้น + Cancel** เก็บเป็นคอลัมน์ `status` ใน `shipment_plans` และทุกการเปลี่ยนเขียนลง `shipment_events` (ใคร · เมื่อไร · เดิม → ใหม่ · เหตุผล) ใช้แทน Audit Log (2.3) และเป็นแหล่ง KPI
- **ด่านตรวจก่อนเข้าแต่ละสถานะ** ใช้กฎจาก 2.5 (ตารางเต็มอยู่ที่ `05_compare_duet_merge.md` หัวข้อ 4.1) · ฐานข้อมูลตรวจสิทธิ์ตามขั้นได้ เช่น เฉพาะคลังเปลี่ยน 3 → 4 ซึ่งแก้ข้อจำกัดที่ RLS แยกสิทธิ์รายช่องไม่ได้
- **หน้า "งานของฉัน"** เป็นหน้าแรกตามบทบาท แสดงเฉพาะงานที่รอตัวเอง (เช่น คลัง: "รอยืนยัน Dimension 10 แผน")
- **Shipment Detail** หน้าเดียว มี Timeline ด้านบน และแท็บ ข้อมูล · Load Plan · Schedule · Booking & โหลด · เอกสาร · ประวัติ
- **Wizard สร้างแผน 3 ขั้น** Order (Logistics) → Load Plan (คลัง) → ตรวจและบันทึก · ขั้น Order ตรวจ Part Master ราย Model ทันที (✓ / ⚠️ / ✕)
- **หน้าโหลดตู้บนมือถือ** เช็ค Pallet ตามลำดับโหลด (สแกน QR) · เลขตู้ / ซีล · รูป 5 ช่อง → Delivered Complete
- **บันทึกเวอร์ชันสูตรในแผน** (BL-17) และขึ้นป้าย "มีสูตรใหม่ · คำนวณใหม่?" แทนการจำเอง

### 2.1 Rule Table / Config (แก้ PQ-05, BL-12)
- **สิ่งที่ทำ:** ตาราง `rule_params` (key, value, unit, version, valid_from, approved_by, note) เก็บค่าที่ตอนนี้ฝังในโค้ด: `MIX_MAX_H=130`, `MIX_TARGET_H=125`, `MIX_BASE_H=13`, `MIX_OVER_STD=6`, `MIX_OVER_WIDE=12`, `PALLET_TARE_KG=7`, `MIX_SIM_CM=3`, `MIX_SIM_PCT=0.08` (`index.html:411`, `index.html:619`) และตาราง `container_types` แทน `CONT_PROFILES` + `CARTON_CONT` (`index.html:1939`, `index.html:4007`) พร้อมช่องเปิด / ปิด (เช่น ปิด 45HC)
- **วิธีโหลด:** โหลดพร้อม `refreshData()` (`supabase.js:105-113`) แล้วเขียนทับค่าคงที่ · ถ้าโหลดไม่ได้ใช้ค่าในโค้ดเดิม (fallback) · บันทึก `rule_version` ลงทุกแผนใน `summary`
- **สิทธิ์:** key ใหม่ `rules.edit` (ข้อเสนอ) เฉพาะ admin · เปลี่ยนค่าต้องผ่านการทดสอบ Order จริง + สุ่ม 40 ชุด (กฎใน `CLAUDE.md`) ก่อนกด "ใช้จริง"
- **ตัวอย่างหน้าจอ:** `prototype_ver2/index.html` ส่วนที่ 4

### 2.2 Andon Alerts (แก้ UX-03)
- **หน้าจอ:** โหมด `Andon` ของ Delivery Board เต็มจอ ตัวใหญ่ 4 ไฟ: 🟢 ปกติ / 🟡 เฝ้าระวัง / 🔴 หยุด-ต้องจัดการ / ⚫ ยกเลิก (map จาก `BSTAT` `index.html:2131`)
- **กฎ Andon (ข้อเสนอ):** 🔴 เมื่อ Delay, `ชิ้นงานไม่พอจัดส่ง`, Dimension ยังไม่ยืนยันภายใน 24 ชม. ก่อน ETD, ต้องยืนยัน Schedule ใหม่ · 🟡 เมื่อเหลือ < 2 ชม. แต่ยังไม่ `จัดเตรียมชิ้นงานแล้ว`
- **การทำงาน:** ใช้ Realtime เดิม (`clc-live-sync`) + timer ที่มีอยู่ของการแจ้งเตือน `soon` (`index.html:2802`) ไม่ต้องเพิ่ม backend
- **ตัวอย่างหน้าจอ:** Prototype ส่วนที่ 1

### 2.3 Audit Trail (แก้ DS-01, WF-01, WF-13)
- **DB:** ตาราง `audit_log` + trigger บน `shipment_plans`, `part_master`, `user_roles`, `destination_ports`, `shipment_options` (SQL ตัวอย่างใน `01_audit_report.md` S-DS01)
- **แผน:** `payload.events[]` แบบเพิ่มอย่างเดียว (create, dim_ok, dim_ng, fwd_round, prep, delivered, slide, cancel, reopen, edit_after_close) พร้อม `by`, `at`, `reason`
- **UI:** แท็บ "ประวัติ" ใน Plan Detail และ Booking

### 2.4 Print / Export WI (แก้ WF-12)
- Slip / Sketch จากหน้า Calculate: ถ้ายังไม่ Save หรือ `floorOver().over` ให้ใส่ลายน้ำ `DRAFT · ยังไม่บันทึก` หรือห้ามพิมพ์
- พิมพ์ WI รายหน้าจากปุ่ม `?` (Quick Help) ใช้ `openPrintDoc()` เดิม (`index.html:1520`)
- Export CSV ของ Loading History / KPI สำหรับรายงานผู้บริหาร

### 2.5 Validation / Poka-Yoke (แก้ BL-03, BL-04, BL-07..09, WF-04..06)

| จุด | กฎใหม่ | ระดับ |
|---|---|---|
| เพิ่ม Model | Part Master ต้องครบ 7 ช่องหลัก และ Net/PC × Qty/Pallet ≤ Gross/Pallet | 🛑 Block |
| Revise Actual WH Qty | ≥ 0 · ต่างจาก Plan > 10% ต้องใส่เหตุผล | 🛑 / ⚠️ |
| Save แผน | พื้น ≤ ความจุ · Gross ≤ payload · ทุกตำแหน่งสูง ≤ ความสูงตู้ · Qty รวม > 0 · Net ≤ Gross | 🛑 Block |
| วันที่ | ปี ±2 จากปีปัจจุบัน · ปี ≥ 2400 ถามแปลง พ.ศ. | 🛑 / ⚠️ |
| Delivered Complete | 8 ช่องเดิม + Container No. ผ่าน check digit ISO 6346 + รูปครบเมื่อ `photoReq` | 🛑 Block |
| Slide / Cancel / Re-open | รหัสเหตุผลบังคับ + confirm | 🛑 Block |
| Dimension NG | เหตุผล NG บังคับ | 🛑 Block |

### 2.6 Barcode-ready Structure (แก้ UX-04)
- **ป้าย Pallet:** QR ข้อความ `PLAN|SEQ|SKID|MODEL:QTY;MODEL:QTY` เช่น `PTM-261221-S-001|07|Mix Pallet 1|MDL-B200:130;MDL-C300:240` (ข้อมูลมีอยู่แล้วใน `palletInfoOf()` `index.html:3143` และ Pallet Seq บน Slip)
- **สแกนตอนโหลด:** กล้อง Tablet ผ่าน `BarcodeDetector` (Chrome Android) ตรวจลำดับโหลดเทียบ Loading Map → ผิดลำดับ = 🔴
- **เลขตู้ / ซีล:** สแกนแทนพิมพ์ แล้วตรวจ check digit
- **ข้อมูล:** ไม่ต้องเพิ่มตาราง ใช้ `payload.loadScan[]` (seq, at, by) ก่อน แล้วค่อยแยกตารางเมื่อปริมาณมาก

### 2.7 Test Suite (แก้ PQ-07, BL-10)
- Property test สุ่ม Order ≥ 40 ชุดใน CI ตรวจ invariant: ยอดทุก Model ครบ · Mix ≤ 130 cm (ยกเว้น Layer 2) · พื้น ≤ ความจุเมื่อ Save ได้ · Net ≤ Gross · Skid × 7 = Tare
- เปลี่ยนงบเวลา `Date.now()` (`index.html:453`, `index.html:3400`) เป็นงบจำนวนรอบ เพื่อให้ผลเหมือนกันทุกเครื่องและเทสต์ซ้ำได้
- วัด coverage ด้วย c8 (npm) และตั้งเกณฑ์ขั้นต่ำสำหรับไฟล์ calc ใหม่

### 2.8 Architecture (แก้ PQ-01..03, WF-02)
- แยก `index.html` เป็น `<script type="module">` หลายไฟล์ (calc/engine.js, calc/stacking.js, data/cloud.js, ui/*.js) ยังโฮสต์บน GitHub Pages ได้ ไม่ต้องมี build
- เครื่องคำนวณรับ `{parts, models, options}` คืน `{allocations, stacking, summary}` (pure) → รันใน Web Worker
- บันทึกแผนด้วย optimistic locking (`updated_at` เดิม) · งาน Delivery ทุกคนใช้ RPC merge
- soft delete (`deleted_at`) แทน hard delete

---

## 3. Roadmap 3 Phase (เรียงตามความสำคัญ)

**Impact / Effort:** H = สูง · M = กลาง · L = ต่ำ · ทุกข้อ = เวอร์ชันใหม่ + branch + เทสต์ + PR ตาม `CLAUDE.md`

### Phase 1 · Stabilize (0-1 เดือน) · กันตัวเลขผิดและข้อมูลหาย

| # | งาน | Finding | Impact | Effort | ไฟล์ที่เกี่ยว | เหตุผล |
|---|---|---|---|---|---|---|
| 1.1 | ด่านข้อมูล Part Master ก่อนรับ Model / Import / Save Master | BL-03, DS-02 | H | L | `index.html` `addModel()`, `importModels()`, `masterImportParse()`, `supabase.js` `savePart()` | มี 96 Model ข้อมูลเป็น 0 อยู่จริง แก้ได้ในโค้ดฝั่งหน้าเว็บอย่างเดียว |
| 1.2 | ตรวจ payload ในโหมด Pallet | BL-01 | H | L | `index.html` `floorOver()`, `renderFloorStatus()` | ใช้ฟังก์ชัน `cartonCont()` ที่มีอยู่แล้ว |
| 1.3 | นับ Skid จริงสำหรับ Tare / Physical Pallet (หลังยืนยันกฎ Q1) | BL-02 | H | L | `physicalPalletCount()`, `recalcDerived()`, `makePlanBase()`, `slipHtml()` | Gross บนเอกสารต่ำกว่าจริง |
| 1.4 | ป้าย Net Weight/Pallet + กฎ Net ≤ Gross + แก้คอมเมนต์ | BL-04, PQ-06 | H | L | `partFields`, `recalcDerived()` | กันกรอกผิดหลักหมื่น kg |
| 1.5 | ล็อกแผนที่ Delivered / Cancel · Re-open ต้องมีเหตุผล + events | WF-13, WF-01 | H | M | `planEditable()`, `reopenBooking()`, `cancelBooking()` | ข้อมูลหลังส่งต้องนิ่ง |
| 1.6 | Optimistic locking ตอน Save แผน | WF-02 | H | M | `supabase.js` `savePlan()`, `savePlanRecord()` | กัน Booking / Forwarder หายเมื่อเริ่มใช้หลายคน |
| 1.7 | กันปี พ.ศ. · Actual ≥ 0 · ความสูงเกินตู้ Block · ลายน้ำ DRAFT | BL-08, BL-09, BL-07, WF-12 | M | L | `dmyParse()`, `setActual()`, `floorOver()`, `printShipmentSlip()` | Poka-Yoke ราคาถูก |
| 1.8 | ตั้งค่า Auth: บังคับ 2FA admin, Leaked password protection, ปิด sign-up | DS-03 | M | L | Supabase Dashboard (ไม่แตะโค้ด) + `CLC_SIGNUP_ENABLED` | ลดความเสี่ยงบัญชี admin |
| 1.9 | Export DDL 4 ตารางเป็น migration ตั้งต้น | DS-06 | M | L | `supabase/migrations/` | ฐานของทุกงาน DB ต่อจากนี้ |
| 1.10 | อัปเดต `STATUS.md` และทำ PR checklist เอกสาร | WF-10, PQ-06 | L | L | `STATUS.md` | ทีมเห็นสถานะจริง (งานเอกสาร ไม่ต้องขึ้นเวอร์ชัน) |
| 1.11 | บังคับช่องจำเป็นก่อน Save (Request Date, Ship By, Type Shipment, Destination, Port) | WF-14 | H | L | `supabase.js` `savePlan()` | 3 จาก 19 แผนไม่มีปลายทางแล้ว (ที่มา: Duet) |
| 1.12 | เพิกถอน token Cloudflare ที่หลุด + ค่าเริ่มต้น CORS เหลือโดเมนจริง | DS-13, DS-14 | H | L | Cloudflare Dashboard, `photos/handler.mjs:8`, `users/handler.mjs:10` | ความเสี่ยงนอกโค้ดที่แก้ได้ในวันเดียว (ที่มา: Duet) |
| 1.13 | Date basis ETD ใน Management Overview ใช้ ETD จริง | BL-16 | M | L | `dashDate()` `index.html:360` | รายงานตาม ETD ผิดอยู่ตอนนี้ |

### Phase 2 · Control & Visibility (1-3 เดือน) · ทำให้ Flow ตรวจสอบได้และหน้างานเห็นทันที

| # | งาน | Finding | Impact | Effort | ไฟล์ที่เกี่ยว | เหตุผล |
|---|---|---|---|---|---|---|
| 2.1 | Audit Log ทุกตาราง + แท็บประวัติ | DS-01 | H | M | migration ใหม่, `planDetailOpen()`, `openBooking()` | ข้อกำหนด Audit ลูกค้า |
| 2.2 | Attribute `stackable`, `max_top_kg` ใน Part Master (⚠️ ต้องได้อนุญาตแก้ schema) | BL-05 | H | M | migration, `autoStackOnOverflow()`, `planStacking()`, `partFields` | กันสินค้าเสียหายจากการซ้อนอัตโนมัติ |
| 2.3 | Andon View บนจอคลัง | UX-03 | H | M | หน้าใหม่ใน `index.html` (หรือไฟล์ `andon.html`) | อ่านสถานะได้ใน 3 วินาที |
| 2.4 | แยกสิทธิ์ตามขั้น (`dim.approve`, `sched.confirm`, `delivery.close`, `plan.cancel`, `plan.reopen`) | WF-03 | M | M | migration `clc_role_perms`, `plan_delivery_update`, `bkApplyAccess()` | Segregation of duties |
| 2.5 | รหัสเหตุผล Slide / Cancel / NG บังคับ + Pareto | WF-04, WF-07 | M | L | `slideBooking()`, `cancelBooking()`, `renderDimPage()`, `renderFwdPerf()` | หา root cause ได้ |
| 2.6 | Delivered Complete: check digit + รูปครบเมื่อ `photoReq` | WF-05, WF-06 | M | L | `saveBooking()` | เอกสารส่งออกถูกต้อง |
| 2.7 | Rule table + หน้า Admin Config | PQ-05, BL-12 | M | M | migration `rule_params`, `container_types`, `refreshData()` | เปลี่ยนกฎไม่ต้อง deploy |
| 2.8 | Soft delete + ถังขยะ 30 วัน | DS-09 | M | L | `deletePlan()`, RLS | ลบพลาดกู้ได้ |
| 2.9 | ปุ่ม "แยกส่วนเกินไปตู้ใหม่" | WF-08, UX-09 | M | M | `floorOver()`, `newPlan()`, `savePlan()` | ลดงานพิมพ์ซ้ำเมื่อ Order ล้นตู้ |
| 2.10 | Banner แทน alert · Booking แยกแท็บตามบทบาท | UX-01, UX-02 | M | M | `bookModal`, `toast()` | ลดการกดผิด |
| 2.11 | สถานะ Shipment เดียว + `shipment_events` + หน้า "งานของฉัน" + Shipment Detail (รวมกับ 2.1) | WF-15, DS-01 | H | H | migration ใหม่, `boardStatus()`, `renderDeliveryBoard()`, หน้าใหม่ | แกนของ workflow ใหม่ (ที่มา: Duet) |
| 2.12 | Wizard 3 ขั้น + ตรวจ Part Master ราย Model ในขั้น Order | UX-10, BL-03 | M | M | `<section id="calculate">`, `addModel()` | แยกงาน Logistics / คลังชัด (ที่มา: Duet) |
| 2.13 | หน้าสุขภาพข้อมูล Part Master + Sync AS400 แบบเทียบความต่าง (⚠️ แก้ข้อมูลจริงต้องได้อนุญาต) | DS-10, DS-11, DS-02 | H | M | หน้าใหม่, `masterImportParse()`, `supabase.js:142-145` | ข้อมูลไม่สอดคล้อง 1,566 แถว (ที่มา: Duet) |
| 2.14 | บันทึก `calcVersion` ในแผน + ป้ายคำนวณใหม่ | BL-17 | M | L | `makePlanBase()` | เอกสารย้อนหลังตรวจสอบได้ (ที่มา: Duet) |
| 2.15 | เลิกเก็บข้อมูลซ้ำในคอลัมน์ + `payload` · เขียน `etd` จริง | DS-12 | M | M | `toPlan()`, `fromPlan()`, migration | ค่าขัดกันไม่ได้ (ที่มา: Duet) |

### Phase 3 · Scale & Architecture (3-6 เดือน)

| # | งาน | Finding | Impact | Effort | ไฟล์ที่เกี่ยว | เหตุผล |
|---|---|---|---|---|---|---|
| 3.1 | แยก ES modules + เครื่องคำนวณ pure function | PQ-01, PQ-02 | M | H | `index.html` ทั้งไฟล์ | ลดความเสี่ยงถดถอยทุกเวอร์ชัน |
| 3.2 | Web Worker + memoize `planStacking()` | PQ-03, PQ-04 | M | M | `planStacking()`, `makePlanBase()`, `autoStackOnOverflow()` | Tablet ไม่ค้าง |
| 3.3 | Barcode / QR ป้าย Pallet + สแกนเลขตู้ + **หน้าโหลดตู้บนมือถือ** (รวมแนวคิด Duet) | UX-04 | H | M | Slip, Booking, ป้าย Pallet ใหม่, หน้าใหม่ | Poka-Yoke ตอนโหลดจริง |
| 3.4 | ตัด `'unsafe-inline'` ออกจาก CSP | DS-04 | M | H | inline handler 240 จุด | ปิดช่อง XSS เชิงโครงสร้าง |
| 3.5 | Property test + coverage ใน CI · งบจำนวนรอบแทนเวลา | PQ-07, BL-10 | M | M | `tests/`, `.github/workflows/test.yml` | ผลเหมือนกันทุกเครื่อง |
| 3.6 | Snapshot Part Master ในแผน (เวอร์ชัน Master) | BL-14 | M | M | `makePlanBase()`, `recalculateAll()` | แผนย้อนหลังไม่เปลี่ยน |
| 3.7 | ตาราง `client_errors` + Dashboard IT | DS-05 | M | M | `supabase.js:38`, catch ว่าง 25 จุด | รู้ปัญหาก่อนผู้ใช้แจ้ง |
| 3.8 | KPI ชุดใหม่ (OTIF, lead time, utilization, Master Health) | Monitoring | H | M | หน้า Management Overview | บริหารด้วยข้อมูล |
| 3.9 | ดึงเฉพาะแถวที่เปลี่ยนจาก Realtime + ค้นหา Part ฝั่ง server | PQ-09 | L | M | `supabase.js:99-104` | รองรับข้อมูลโต |
| 3.10 | รายงานประจำสัปดาห์อัตโนมัติ (On plan %, Slide / Cancel, ปัญหาข้อมูล) | Monitoring | M | L | scheduled job + `shipment_events` | ผู้บริหารไม่ต้องเปิดระบบ (ที่มา: Duet) |
| 3.11 | รอบปล่อยเวอร์ชันรายสัปดาห์ + บันทึกการเปลี่ยนแปลงภาษาผู้ใช้ | PQ-10 | L | L | `README.md`, ขั้นตอน PR | ลดการเรียนรู้ใหม่บ่อย (ที่มา: Duet) |

---

## 4. KPI ที่เสนอ (Monitoring)

| KPI | สูตร | แหล่งข้อมูลที่มีอยู่แล้ว |
|---|---|---|
| On time (เดิม) | Delivered ที่ Loading date/time ≤ ETD PTM แผนเดิม ÷ Trip ตามแผน | `delivInfo()` `index.html:2115` |
| On plan % (Duet) | Shipment ที่ผ่านแต่ละสถานะตามเวลาที่กำหนด ÷ ทั้งหมด | `shipment_events` (ใหม่) |
| งานค้างตามเจ้าของ (Duet) | จำนวน Shipment ที่รอแต่ละบทบาท + อายุงานค้างที่เก่าที่สุด | `status` + `shipment_events` (ใหม่) |
| OTIF (ใหม่) | On time และ Qty ที่ส่ง = Plan Qty ÷ Trip | `models[].planQty`, `actualQty` |
| Dimension lead time | เวลาจากสร้างแผน ถึง Dimension OK | `createdAt`, `dimApproval.at` |
| Schedule lead time | เวลาจาก Booking Request ถึง Confirm Schedule | `fwd[].reqDate`, `fwd[].at` |
| Container utilization | พื้น used ÷ cap · Gross ÷ payload · CBM ÷ ปริมาตรตู้ | `summary.floorUsed`, `summary.gross`, `summary.cbm` |
| Slide / Cancel Pareto | นับตามรหัสเหตุผล | `slides[].reason` (ต้องทำรหัสก่อน) |
| Master Health | % Model ที่ข้อมูลครบและสอดคล้อง | `part_master` (ตอนนี้ 96 แถวว่าง, 57 แถว Net > Gross/Pallet เกิน 0.01 kg, Pallet H ไม่ลงตัวกับชั้นกล่อง 1,566 แถว) |

## 5. ลำดับการตัดสินใจที่ต้องการจากผู้ใช้ก่อนเริ่ม

1. กฎ Tare / Physical Pallet ของ Stack = Y (Q1 ใน `00_INDEX.md`) → ปลดล็อกงาน 1.3
2. ความหมาย Net Weight/Pallet (Q2) → ปลดล็อกงาน 1.4
3. อนุญาตเพิ่มคอลัมน์ใน `part_master` (Q3) → ปลดล็อกงาน 2.2
4. วิธีโหลดจริง ซ้อนในตู้หรือนอกตู้ (Q4) → กำหนดความสูงที่ใช้ตรวจ
5. ลำดับ Phase 1 ที่ต้องการให้ทำก่อน
6. ยืนยันว่าเพิกถอน token Cloudflare แล้วหรือยัง (Q14) · Q15 ผู้ใช้ตอบว่า Pallet H ไม่รวมฐาน 13 cm แต่ข้อมูลส่วนใหญ่ลงตัวแบบรวมฐาน → วัด Pallet จริงก่อน (ดู `00_INDEX.md` Q15)
7. Q16 ผู้ใช้ยืนยันว่าต้องมีบัญชี Logistics · จำนวนขั้นที่เสนอคือ 5 ขั้น + Cancel (`05_compare_duet_merge.md` หัวข้อ 4.4) รอยืนยัน
