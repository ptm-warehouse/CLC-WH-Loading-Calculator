# 02 · คู่มือผู้ใช้และ Work Instruction (WI) ระบบ CLC v3.75

| รายการ | ค่า |
|---|---|
| ใช้กับ | https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/ เวอร์ชัน 3.75.0 |
| ผู้อ่าน | Logistics, Warehouse (WH FG), Supervisor, Admin, IT |
| วิธีอ่าน | หัวข้อ 1 = ใครทำอะไรได้ · หัวข้อ 2 = เข้าระบบ · หัวข้อ 3-14 = ทีละหน้าจอ ตามลำดับงานจริง |
| หลักฐาน | ชื่อปุ่ม ช่อง และกฎ อ้างจากโค้ด `ไฟล์:บรรทัด` · ตัวอย่างคำนวณรันด้วยเครื่องคำนวณจริงของระบบ (ข้อมูล Mock ไม่ใช่ข้อมูลลูกค้า) |

**สัญลักษณ์:** ✅ ทำได้ตามค่าเริ่มต้นของ Role · ❌ ทำไม่ได้ · 🔧 Admin ปรับสิทธิ์รายคนได้ · ⚠️ ข้อควรระวัง · 🛑 ระบบ Block ให้

---

## 1. Role × Function Matrix

สิทธิ์จริงในโค้ดเป็น "permission key" รายคน (`user_roles.perms`) ส่วน Role คือชุดสิทธิ์ตั้งต้น ที่มา: `supabase/migrations/20261127_plans_slide_permission.sql:15-29` และ `index.html:2677-2681` (`ROLE_PERMS`) · หน้าจอที่เห็นใน Sidebar ใช้ `PAGE_NEED` (`index.html:2685`)

**ตัวย่อ:** V = View · A = Add · E = Edit · Ap = Approve / Confirm / ปิดงาน · D = Delete · Ex = Export / Print

| ฟังก์ชัน (หน้าจอ) | Permission ที่ใช้ | admin | logistics | warehouse | viewer |
|---|---|---|---|---|---|
| Delivery Board | `plans.view` หรือ `plans.view_own` | V | V | V | V |
| Shipment Order Record · สร้างแผนใหม่ | `plans.create` หรือ `plans.edit` + `parts.view` | V A Ex | V A Ex | V A Ex | V Ex (ปุ่มถูกปิด) |
| Shipment Order Record · แก้แผนที่บันทึกแล้ว | `plans.edit` | E | ❌ (Slide / Cancel ได้ที่ Booking) | E | ❌ |
| WH FG · Dimension (OK / NG) | `plans.slide` หรือ `plans.edit` (`canSlide()` `index.html:1304`) | V Ap | V Ap | V Ap | V |
| Logistics · Schedule (Confirm) | `plans.slide` หรือ `plans.edit` | V Ap | V Ap | V Ap | V |
| Delivery Booking · Prep / Delivered / Slide / Cancel / Re-open | `plans.slide` หรือ `plans.edit` | V E Ap Ex | V E Ap Ex | V E Ap Ex | V Ex |
| รูปถ่ายตู้ | `photos.view` / `photos.edit` | V A E D | V A E D | V A E D | V |
| Loading History · ลบแผน | `plans.delete` / `plans.delete_own` | V D (ทุกแผน) | V D (แผนตัวเอง) | V D (แผนตัวเอง) | V |
| Management Overview | `plans.view` (Print Logo ไม่ตรวจสิทธิ์ เก็บในเครื่อง) | V | V | V | V |
| Part & Packing Master | `parts.view` / `parts.edit` / `parts.delete` | V A E D | V | V A E D | V |
| Import AS400 (Excel) | `parts.edit` (`applyPartAccess()` `index.html:1313`) | A | ❌ | A | ❌ |
| Destination-Port + Dropdown Options | `masters.view` / `masters.edit` / `masters.delete` | V A E D | V A E D | V | V |
| Users · Manage User Authorize | role = admin (`index.html:2685`) | V A E Ap D | ❌ | ❌ | ❌ |
| 2FA ของบัญชีตัวเอง | ทุกคนที่ Login | ✅ | ✅ | ✅ | ✅ |

⚠️ **ข้อเท็จจริงที่ควรรู้**
- สิทธิ์ Approve ทุกขั้น (Dimension, Schedule, Delivered Complete, Cancel, Re-open) ใช้ permission ตัวเดียวกัน (`01_audit_report.md` WF-03)
- การพิมพ์ (Ex) ไม่มีการตรวจสิทธิ์แยก ใครเปิดแผนได้ก็พิมพ์ได้ (`index.html:1702`, `index.html:1871`)
- Admin ปรับสิทธิ์รายคนได้ที่หน้า Users (🔧) ตารางนี้คือค่าเริ่มต้นเท่านั้น

**บัญชีที่มีจริง (21/12/2026):** admin 1 · warehouse 1 · รออนุมัติ 1 · logistics 0 · viewer 0 · เปิด 2FA 1 จาก 3 บัญชี [ข้อมูลจริง Supabase] → งานฝั่ง Logistics ตอนนี้น่าจะทำโดย admin (ข้อสังเกตจาก Claude Duet)

**Role ที่เสนอเพิ่ม (ข้อเสนอ ไม่มีในโค้ด)**

| Role ที่เสนอ | หน้าที่ | สิทธิ์ที่ควรมี |
|---|---|---|
| WH FG Supervisor | อนุมัติ Dimension / ปิดงาน Delivered | `dim.approve`, `delivery.close` |
| Logistics Supervisor | Confirm Schedule, อนุมัติ Cancel / Re-open | `sched.confirm`, `plan.cancel`, `plan.reopen` |
| Forwarder (บริษัทภายนอก) | ไม่มี Login · รับ Booking Request ทางอีเมล | ไม่มี |

---

## 2. เข้าระบบ (Login) และ 2FA

**วัตถุประสงค์:** ยืนยันตัวตนก่อนโหลดข้อมูลใด ๆ · **ผู้ใช้:** ทุกคน · **หลักฐาน:** `supabase.js:41-86`, หน้า `authScreen` (`index.html:283`)

| ช่อง | id | ชนิด | บังคับ | Validation |
|---|---|---|---|---|
| Email | `authEmail` | email | ✅ | ว่างไม่ได้ (`supabase.js:85`) |
| Password | `authPassword` | password | ✅ | ว่างไม่ได้ |
| รหัส 6 หลัก (ถ้าเปิด 2FA) | `authMfaCode` | text | ✅ | ต้องเป็นตัวเลข 6 หลัก เว้นวรรคได้ (`supabase.js:45`) |

**ขั้นตอน**
1. เปิดเว็บ → กรอก `Email` และ `Password` → กด `Login`
2. ถ้าบัญชีเปิด 2FA จะเห็นช่องรหัส 6 หลัก → เปิดแอป Authenticator → กรอกรหัส → กดยืนยัน
3. บัญชีใหม่ที่ยังไม่มี Role จะเห็นข้อความรออนุมัติ → แจ้ง Admin ให้กด `อนุมัติ` ที่หน้า Users
4. เปิด 2FA ให้บัญชีตัวเอง: กดปุ่ม `2FA` บน Header → `Set up 2FA` → สแกน QR → กรอกรหัส → `Verify & turn on`

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ Supervisor / IT เมื่อ |
|---|---|---|---|
| "Please enter email and password" | ช่องว่าง | กรอกให้ครบ | — |
| รหัส 2FA ไม่ผ่าน | เวลาในมือถือไม่ตรง / รหัสหมดอายุ | ตั้งเวลามือถือเป็นอัตโนมัติ แล้วใช้รหัสใหม่ | ทำหาย / เปลี่ยนมือถือ → IT ลบ factor ให้ |
| Login ได้แต่ไม่เห็นเมนูใด | ยังไม่มี Role / สิทธิ์ | — | แจ้ง Admin อนุมัติ |
| "Cloud library did not load" | เน็ตหรือไฟล์ไม่โหลด (`supabase.js:3`) | กด Ctrl+Shift+R | ยังเป็นอยู่ → IT |

---

## 3. ภาพรวมขั้นตอนงานจริง (End-to-End)

| ขั้น | หน้าจอ | ผู้ทำ | ผลลัพธ์ / สถานะถัดไป |
|---|---|---|---|
| 1 | Shipment Order Record | Logistics | แผนใหม่ + Plan ID · สถานะ `Wait Log Confirm Schedule` (`index.html:2092`) |
| 2 | WH FG · Dimension | WH FG | Dimension `OK · Approve` หรือ `NG · Re-calculate → Approve` |
| 3 | Delivery Booking → `✉ สร้างข้อความ Booking Request` | Logistics | อีเมลถึง Forwarder (นอกระบบ) |
| 4 | Logistics · Schedule → `Confirm` | Logistics | ETD PTM Date/Time → แผนขึ้น Delivery Board สถานะ `Firm · รอส่ง` |
| 5 | Delivery Booking → สถานะการจัดเตรียม | Warehouse | `จัดเตรียมชิ้นงานแล้ว` หรือ `ชิ้นงานไม่พอจัดส่ง` |
| 6 | Delivery Booking → `Save · Delivered Complete` | Warehouse | `Delivered Complete · On time` หรือ `Delay` |
| ทางเลือก | `↷ Slide เที่ยวส่ง` / `✕ Cancel ตู้` / `↺ Re-open` | Logistics / Warehouse | Slide ต้องส่ง Booking Request รอบใหม่ (`needRebook()` `index.html:2328`) |

แผนภาพ swimlane อยู่ที่ `04_system_flows.md` หัวข้อ 1

---

## 4. Shipment Order Record (หน้า `calculate`)

**วัตถุประสงค์:** สร้างแผนโหลดตู้จาก Order: จำนวน Pallet, Mix Pallet, การซ้อน, น้ำหนัก, CBM, ตำแหน่งในตู้ และพิมพ์ Slip / Sketch
**ผู้ใช้:** Logistics (สร้าง), Warehouse (แก้ / ตรวจ) · **หลักฐาน:** `index.html:292-304`, `index.html:387-389`, `index.html:481-500`, `supabase.js:126-139`

**เงื่อนไขก่อนเริ่ม**
- มีสิทธิ์ `plans.create` หรือ `plans.edit` และ `parts.view`
- ทุก Model ใน Order ต้องมีใน Part & Packing Master และ ⚠️ **ข้อมูลต้องครบ** (Qty/Carton, Qty/Pallet, ขนาดกล่อง, Pallet H, น้ำหนัก) เพราะระบบไม่ Block ข้อมูลที่เป็น 0 (`01_audit_report.md` BL-03 · มี 96 Model ในระบบที่ข้อมูลเป็น 0)
- Destination-Port และ Dropdown (Order Type, SHIP BY, Type Shipment) ต้องมีใน Master

### 4.1 ช่องข้อมูล

| ส่วน | ช่อง (ป้ายบนจอ) | id | ชนิด | บังคับ | Validation จริงในโค้ด |
|---|---|---|---|---|---|
| 1 Shipment Information | Log Request Container Date | `reqDate` | วันที่ dd/mm/yyyy | — | วันที่ต้องมีจริง (`dmyParse()` `index.html:2053`) · ⚠️ ปี พ.ศ. ถูกรับเป็น ค.ศ. |
| | Order Type | `orderType` | dropdown | — | จาก `shipment_options` |
| | SHIP BY | `shipBy` | dropdown | — | มีคำว่า air → รหัส A, sea → S, อื่น ๆ → X ใน Plan ID (`index.html:2081`) |
| | Type Shipment | `shipType` | dropdown | — | ขึ้นต้น 20 / 40 / 45 เปลี่ยนตู้ให้อัตโนมัติ (`syncContFromShipType()` `index.html:1949`) |
| | Destination-Port / Port | `destination` / `port` | dropdown | — | Port กรองตาม Destination (`index.html:353`) |
| | Shipment Remark | `shipRemark` | text | — | — |
| | Plan ID | `planId` | ระบบออกให้ | — | รูปแบบ `PTM-YYMMDD-โหมด-ลำดับ` (`index.html:2079-2083`) |
| 2 Shipment Model Input | Model Code | `modelSearch` | ค้นหา + datalist | ✅ | ต้องมีใน Master (`index.html:389`) |
| | Plan Shipment Qty | `planQty` | number | ✅ | ต้อง > 0 (`index.html:389`) |
| | Revise Actual WH Qty | `actualQty` | number | — | ว่าง = ใช้ Plan · ⚠️ ค่าติดลบ / 0 ไม่ถูกกัน |
| | Combine หลาย Invoice | `combineOn` | checkbox | — | ติ๊กแล้วจึงมีช่อง Invoice · เอาออกต้องยืนยัน (`toggleCombine()` `index.html:1325`) |
| | Invoice (กลุ่ม A / B / C) | `invGroup` | text | เมื่อ Combine | Model เดียวกันซ้ำใน Invoice เดียวกันไม่ได้ |
| | Paste Model / Qty (Excel) | `pasteBox` | textarea | — | คอลัมน์ Model + Qty (+ Invoice) · ⚠️ บรรทัด Qty ผิดถูกข้ามเงียบ (`index.html:3110-3119`) |
| 3 Pallet Allocation | Calculated Loading Type | `loadingType` | Pallet / Carton | ✅ | — |
| | Container Type | `containerType` | 40HC / 20FT / 40FT / 45HC / Other | ✅ | ⚠️ หน้างานมีแค่ 20' และ 40' |
| | Floor capacity · Layer 1 | `floorCap` | number ≥ 1 | ✅ | ล็อกตามตู้ (40HC = 20) แก้ได้เฉพาะ Other |
| | ความสูงภายในตู้ (cm) | `contH` | number ≥ 100 | ✅ | ล็อกตามตู้ (40HC = 269) |
| | ซ้อน Pallet 2 ชั้น | `stackPallet` | checkbox | — | ค่าเริ่มต้น ✓ |
| | Stack = Y อัตโนมัติ | `autoStackY` | checkbox | — | ค่าเริ่มต้น ✓ |
| | Max carton layers (โหมด Carton) | `cartonLayers` | number ≥ 1 | — | ว่าง = Auto ตามความสูงตู้ |
| ตาราง Allocation | Model / Stack (N/Y) / Qty / Mix Pallet / H | ในตาราง | แก้ได้ | — | แก้ Qty แล้วแถวถูกล็อกเป็น Manual (`editAlloc()` `index.html:1888-1890`) |

### 4.2 กฎการประมวลผล (ตามลำดับที่โค้ดทำจริง)

| ลำดับ | กฎ | ฟังก์ชัน |
|---|---|---|
| R1 | ยอดที่ใช้ = Revise Actual WH Qty ถ้ามี ไม่งั้น Plan Shipment Qty | `effectiveQty()` `index.html:390` |
| R2 | ความจุ Pallet = Qty/Pallet ของ Part Master × 2 ถ้า Stack = Y | `generateAllocations()` `index.html:487` |
| R3 | จำนวน Pallet = ปัดขึ้น(ยอด ÷ ความจุ) · Pallet สุดท้ายที่ไม่เต็มคือ "Pallet เศษ" | `index.html:488`, `makeAlloc()` `index.html:495` |
| R4 | Pallet ที่ทำด้วยมือ (Manual) ถูกล็อกยอดไว้ Auto จัดเฉพาะส่วนที่เหลือ | `isManualRow()` `index.html:404-406` |
| R5 | Pallet เศษรวมเป็น Mix ตามขนาดกล่อง (ต่างกัน ≤ 3 cm หรือ 8%) ภายใน Invoice เดียวกัน · ชื่อ `Mix Pallet N` เมื่อมีหลาย Model, `Mix Rem N` เมื่อมี Model เดียว | `mixSizeGroups()` `index.html:429-470`, `regroupAutoMix()` `index.html:471-480`, `renumberMixGroups()` `index.html:562-567` |
| R6 | ความสูง: Pallet เต็ม = Pallet H ใน Master · Pallet ไม่เต็ม = 13 + จำนวนชั้น × ความสูงกล่อง · Mix สูงเกิน 130 cm แตกเป็นหลาย Pallet | `unitHeights()` `index.html:525-536`, `autoSplitMixGroups()` `index.html:625-657` |
| R7 | Net kg: Pallet เต็ม = Gross Weight/Pallet ของ Master · Pallet ไม่เต็ม / Mix = Qty × Net Weight/Pallet (ค่านี้ในข้อมูลจริงคือน้ำหนักต่อชิ้น) ถ้าไม่มีใช้ Net/PC | `recalcDerived()` `index.html:497-498` |
| R8 | Gross kg = Gross ของสินค้า + Tare 7 kg ต่อ "แถว" หรือต่อ "กลุ่ม Mix" | `index.html:498`, `PALLET_TARE_KG` `index.html:619` |
| R9 | CBM = ผลรวมปริมาตร Pallet (กลุ่ม Mix ใช้ใบที่ใหญ่สุด) | `calculateTotalCBM()` `index.html:1936` |
| R10 | ถ้าพื้นตู้ไม่พอ ระบบแก้ตามลำดับ: ① ตั้ง Stack = Y ให้ Model ที่มีมากสุดก่อน (สูงรวม ≤ ความสูงตู้) ② เปิดซ้อน 2 ชั้น ③ ตัดเศษของ Stack = Y ไปเติม Mix ④ ยอมให้ Mix ยื่นได้ 1 ชั้นถึง 12 cm | `autoStackOnOverflow()` `index.html:3335-3367`, `fillRemainderOnOverflow()` `index.html:3376-3411`, `wideOverhangOnOverflow()` `index.html:3416-3432` |
| R11 | ซ้อน 2 ชั้น: ตัวล่างผิวเรียบ สูง ≤ 130 cm · ตัวบนหนัก ≤ ตัวล่าง · สูงรวม ≤ ความสูงตู้ · Stack = Y ซ้อนเพิ่มไม่ได้ · คู่ที่จับเองมาก่อน | `planStacking()` `index.html:3177-3236`, `unitFlat()` `index.html:3168-3174` |
| R12 | ใช้พื้นเกินความจุ → 🛑 ปุ่ม Save ถูก Block | `floorOver()` `index.html:3237-3242`, `renderFloorStatus()` `index.html:3259` |

### 4.3 ตัวอย่างคำนวณ 1 · กรณีปกติ [รันเครื่องคำนวณจริง v3.75 · ข้อมูล Mock]

ตัวเลขในหัวข้อ 4.3-4.5 ทำซ้ำได้ด้วย `node docs/audit/evidence/run_examples.js` (รันจากโฟลเดอร์ repo)

**Part Master (Mock) `MDL-A100`:** Qty/Carton 10 PCS · กล่อง 40 × 30 × 28 cm · Qty/Pallet 200 PCS (20 กล่อง = 5 กล่อง/ชั้น × 4 ชั้น) · Pallet 110 × 110 × 125 cm · Gross/Carton 13 kg · Gross/Pallet 260 kg · Net/PC 1.2 kg
**Order:** Plan Shipment Qty 500 · ตู้ 40HC

| ขั้น | การคำนวณ | ผล |
|---|---|---|
| 1 | ยอดใช้ = 500 (ไม่มี Actual) | 500 PCS |
| 2 | ความจุ = 200 (Stack = N) · จำนวน = ปัดขึ้น(500 ÷ 200) | 3 Pallet: 200 / 200 / 100 |
| 3 | กล่อง = ปัดขึ้น(Qty ÷ 10) | 20 / 20 / 10 กล่อง |
| 4 | Pallet 3 เป็นเศษ Model เดียว → ชื่อ `Mix Rem 1` | แสดงเป็น "Pallet เศษ" |
| 5 | ความสูง: เต็ม = Pallet H ใน Master 125 · เศษ 10 กล่องจัดชั้นด้วยตัวจัด Mix ได้ชั้นล่าง 8 กล่อง ชั้นบน 2 กล่อง = 2 ชั้น → 13 + 2 × 28 | 125 / 125 / 69 cm (เศษต่ำกว่าเกณฑ์ 125±5 แค่แจ้งให้ทราบ) |
| 6 | Net: เต็ม = 260 × 2 = 520 · เศษ = 100 × 1.2 = 120 | **640 kg** |
| 7 | Gross สินค้า: 260 + 260 + (260 ÷ 200 × 100 = 130) = 650 · Tare 3 × 7 = 21 | **671 kg** |
| 8 | CBM: 2 × (1.10 × 1.10 × 1.25) + 1.10 × 1.10 × 0.69 = 3.025 + 0.835 | **3.86 m³** |
| 9 | พื้นตู้ | 3 / 20 ตำแหน่ง · ไม่ต้องซ้อน · Save ได้ |

**หลัง Save:** ได้ Plan ID เช่น `PTM-261221-S-001` (Ship By = Sea, ยังไม่มี ETD จึงใช้ Log Request Container Date 21/12/2026) · สถานะ `Wait Log Confirm Schedule`

### 4.4 ตัวอย่างคำนวณ 2 · กรณีพิเศษ Mix Pallet ผสม Stack [รันเครื่องคำนวณจริง v3.75 · ข้อมูล Mock]

**Part Master (Mock)**

| Model | Qty/Carton | กล่อง D × W × H (cm) | Qty/Pallet | Pallet H | Gross/Pallet | Net/PC |
|---|---|---|---|---|---|---|
| MDL-B200 | 10 | 55 × 36 × 28 | 240 (24 กล่อง) | 125 | 308 kg | 1.15 kg |
| MDL-C300 | 20 | 40 × 30 × 28 | 360 (18 กล่อง) | 125 | 259 kg | 0.62 kg |
| MDL-D400 | 6 | 52 × 36 × 30 | 144 (24 กล่อง) | 133 | 391 kg | 2.40 kg |
| MDL-E500 | 4 | 72 × 48 × 35 | 48 (12 กล่อง) | 118 | 259 kg | 4.80 kg |

**Order:** MDL-B200 2,050 · MDL-C300 2,400 · MDL-D400 1,180 · MDL-E500 300 · ตู้ 40HC · `ซ้อน Pallet 2 ชั้น` ✓ · `Stack = Y อัตโนมัติ` ✓ (ค่าเริ่มต้น)

| ขั้น | สิ่งที่ระบบทำ | ผล |
|---|---|---|
| 1 | แบ่ง Pallet ปกติ (Stack = N) | B200 8 เต็ม + 130 · C300 6 เต็ม + 240 · D400 8 เต็ม + 28 · E500 6 เต็ม + 12 |
| 2 | รวมเศษตามขนาดกล่อง: B200 (28 cm), C300 (28 cm), D400 (30 cm) ความสูงกล่องใกล้กัน · E500 กล่องใหญ่ 35 cm ใส่รวมแล้วเกิน 130 cm | `Mix Pallet 1` = B200 130 + C300 240 + D400 28 PCS (13 + 12 + 5 = 30 กล่อง) จัด 4 ชั้น: ชั้นล่าง D400 5 + B200 1 (30 cm) แล้ว B200 4 + C300 4 อีก 3 ชั้น (28 cm) → 13 + 30 + 84 = **127 cm** อยู่ในช่วง 125±5 · `Mix Rem 1` = E500 12 PCS (3 กล่อง) 83 cm |
| 3 | นับพื้น | 28 + 2 = **30 ตำแหน่ง > 20** → เข้าขั้นแก้ตู้ล้น |
| 4 | ตั้ง Stack = Y ทีละ Model (จำนวน Pallet มากก่อน) จนพอ: B200 → D400 → C300 · ตรวจสูงรวม ≤ 269 cm | B200 4 แถว × 480 (สูง 125 + 125 = 250) · D400 4 × 288 (133 + 133 = **266 cm**) · C300 3 × 720 (250) · เศษเดิม 130 / 28 / 240 ยังอยู่ใน Mix Pallet 1 |
| 5 | นับพื้นใหม่ | E500 6 + B200 4 + D400 4 + C300 3 + Mix 2 = **19 / 20 ตำแหน่ง** · ไม่ต้องจับคู่ซ้อนเพิ่ม · Save ได้ |
| 6 | น้ำหนัก | Net 9,123.1 kg · Gross สินค้า 9,180.3 kg · Tare 19 × 7 = 133 kg · **Gross 9,313.3 kg** · CBM 45.157 m³ |
| 7 | ข้อความบนจอ | "⚙ ล้นพื้นตู้ → ระบบตั้งให้อัตโนมัติ: ตั้ง Stack = Y ให้ Model: MDL-B200, MDL-D400, MDL-C300 · ใช้พื้น 30 → 19 / 20 ตำแหน่ง" |

**ตัวแปรเทียบ (เอาติ๊ก `Stack = Y อัตโนมัติ` ออก):** ระบบใช้การจับคู่ซ้อน 2 ชั้นแทน ได้ 10 คู่ (B200 4 คู่, C300 3 คู่, E500 3 คู่ เช่น E500 118 + 118 = 236 cm หนักเท่ากัน 266 kg) · D400 สูง 133 cm เป็นตัวล่างไม่ได้ (เกิน 130) และหนัก 398 kg มากกว่าตัวล่างที่มี จึงยืนเดี่ยว 8 ตำแหน่ง · รวม **20 / 20 ตำแหน่ง** · Tare 30 × 7 = 210 kg · **Gross 9,390.3 kg**

⚠️ สินค้าและ Skid จริงเท่ากัน (30 Skid) แต่ Gross ต่างกัน 77 kg และ Physical Pallet ที่แสดง 19 กับ 30 → ระหว่างรอแก้ (`01_audit_report.md` BL-02) ให้ตรวจ Gross บนเอกสารส่งออกด้วยสูตร "Gross สินค้า + 7 kg × จำนวน Skid จริง"
⚠️ Pallet คู่ D400 สูง 266 cm ถ้าหน้างานซ้อนนอกตู้แล้วยกเข้า จะสูงกว่าประตูตู้ 40HC (259.7 cm ตาม `CARTON_CONT` `index.html:4007`) → ต้องซ้อนในตู้

### 4.5 ตัวอย่าง 3 · เกินความจุ (Error) [รันเครื่องคำนวณจริง v3.75 · ข้อมูล Mock]

Model ชุดเดิม ยอด B200 3,600 · C300 4,300 · D400 2,100 · E500 520 → ระบบตั้ง Stack = Y ทั้ง 4 Model ได้ 54 → 27 ตำแหน่ง (29 หน่วย ซ้อนได้ 2 คู่) ยังเกิน 20 → 🛑 ปุ่ม Save ถูกปิด ข้อความ:

> ไม่สามารถบันทึกได้: Physical Pallet 29 (ซ้อน 2 ชั้น 2 คู่) ใช้พื้นตู้ 27 ตำแหน่ง เกินความจุ 20 (40HC) เกิน 7 ตำแหน่ง ปรับ Qty / จัด Mix Pallet ใหม่ หรือแยกตู้ก่อนบันทึก

**สิ่งที่ต้องทำ:** แยกตู้ (สร้างแผนใหม่สำหรับส่วนที่เกิน) หรือขอปรับยอดกับ Logistics · ⚠️ ข้อความ "อย่างน้อย 1 ตู้" บนแถบสถานะคำนวณแบบหยาบ อย่ายึดตามนั้น (`01_audit_report.md` UX-09)

### 4.6 ผลลัพธ์และสถานะถัดไป
- Container Summary: Total Model, CTN, Physical Pallet, Qty, Net, Gross, CBM, Tare (`renderSummary()` `index.html:1937`)
- Simulate Layout: 3D, แผนซ้อน (Layer 1 / Layer 2), จับคู่เอง (`＋ จับคู่`), จัดตำแหน่งเอง (`คืนค่าอัตโนมัติ`)
- หลัง Save: Plan ID, ไปที่ Delivery Board (toast `ดู Delivery Board`) · สถานะ `Wait Log Confirm Schedule` จนกว่า Logistics Confirm Schedule (`clcAfterPlanSaved()` `index.html:2171-2176`)

### 4.7 ขั้นตอนทำงาน (WI)
1. กด `New` (หรือ `＋ New Shipment` ที่ Delivery Board)
2. ส่วน 1 กรอก `Log Request Container Date`, `Order Type`, `SHIP BY`, `Type Shipment`, `Destination-Port`, `Port`
3. ส่วน 2 พิมพ์ `Model Code` → `Plan Shipment Qty` → (ถ้ามี) `Revise Actual WH Qty` → `＋ Add Model` · หรือกด `📋 Paste Model / Qty (Excel)` → วาง 2 คอลัมน์ → `Import Models` → **อ่านข้อความผลลัพธ์ทุกครั้ง** ว่าเพิ่ม / อัปเดต / ไม่พบ กี่รายการ
4. ถ้าส่งหลาย Invoice ในตู้เดียว ติ๊ก `Combine หลาย Invoice` แล้วใส่กลุ่ม A / B / C ทุกบรรทัด
5. ส่วน 3 ตรวจ `Container Type` ให้ตรงตู้จริง · ดูแถบสถานะพื้นตู้ (เขียว = พอ / แดง = เกิน)
6. ตรวจการ์ด Mix: สถานะ `อยู่ในช่วง 125±5 cm` / `ต่ำกว่าเกณฑ์` / `ตรวจสอบขนาด/การจัดวาง`
7. ตรวจ Container Summary: Gross ไม่ควรมากกว่า payload ตู้ (40HC 28,600 kg) ⚠️ ระบบโหมด Pallet ยังไม่ตรวจให้
8. กด `Save Loading Plan` → จด Plan ID
9. พิมพ์ `▤ Print Slip & Sketch` **หลัง Save เท่านั้น** ⚠️ ระบบยอมให้พิมพ์ก่อน Save ได้ และไม่มีลายน้ำ "ร่าง" (`01_audit_report.md` WF-12)

### 4.8 Poka-Yoke / ข้อควรระวัง
- 🛑 Model ไม่มีใน Master, Plan Qty ≤ 0, Model ซ้ำใน Invoice เดียวกัน, พื้นตู้เกิน → ระบบ Block
- ⚠️ ระบบ **ไม่บังคับ** Log Request Container Date, SHIP BY, Type Shipment, Destination-Port, Port ต้องกรอกเองทุกครั้ง ไม่งั้นแผนหายจาก Management Overview และ Plan ID ได้รหัส X ซึ่ง **ไม่เปลี่ยนแม้กรอก SHIP BY ทีหลัง** (`savePlan()` `index.html:1952` ตั้ง Plan ID ครั้งแรกครั้งเดียว) · ข้อมูลจริง: 3 จาก 19 แผนยังไม่มี Destination / SHIP BY / Type Shipment / Port และมี Plan ID แบบ X 4 แผน (WF-14)
- ⚠️ ระบบ **ไม่** Block: Part Master ข้อมูลเป็น 0, Actual ติดลบ, Gross เกิน payload, Stack = Y ที่ตั้งเองแล้วสูงเกินตู้ (เห็นแค่ chip `สูงเกินตู้`), ปี พ.ศ.
- ⚠️ แก้ Qty ในตาราง Allocation = แถวนั้นถูกล็อกเป็น Manual (ไม่คำนวณใหม่) ล้างด้วย `↺ Clear Manual Pallets`
- ⚠️ `↻ Recalculate from Master` ใช้ Part Master ปัจจุบัน อย่ากดกับแผนที่ส่งไปแล้ว
- ⚠️ แผนที่ Delivered / Cancel แล้วยังแก้และ Save ทับได้ (WF-13) ห้ามแก้แผนที่ปิดงานแล้ว

### 4.9 Troubleshooting

| อาการ | สาเหตุ (จากโค้ด) | แก้เอง | ส่งต่อ |
|---|---|---|---|
| "Model Code not found in Part Master" | Model ไม่มีใน `part_master` | ตรวจตัวสะกด / ช่องว่าง | ไม่มีจริง → Warehouse เพิ่ม Part (หัวข้อ 11) |
| "Enter Plan Shipment Qty" | Qty ว่าง / ≤ 0 | ใส่ตัวเลข > 0 | — |
| "This Model already exists" | Model ซ้ำใน Invoice เดียวกัน | แก้ Qty ในแถวเดิม | — |
| ปุ่ม Save สีจาง + แถบแดง "เกินความจุพื้นตู้" | `floorOver().over` | ตรวจ Container Type / เปิดซ้อน 2 ชั้น / แยกตู้ | ยังไม่พอ → Supervisor ตัดสินใจแยกตู้หรือตัดยอด |
| Save กดไม่ได้ + ข้อความสิทธิ์ | ไม่มี `plans.edit` สำหรับแผนเดิม | ใช้หน้า Booking แทน (Slide / Cancel) | ต้องแก้จริง → Supervisor ที่มี `plans.edit` |
| Pallet สูง 0 cm / น้ำหนัก 7 kg / 0 กล่อง | Part Master ข้อมูลเป็น 0 | ห้ามบันทึกแผน | Warehouse แก้ Part Master ก่อน |
| Net มากกว่า Gross มาก ๆ | กรอก Net Weight/Pallet เป็นน้ำหนักต่อ Pallet | ห้ามบันทึกแผน | Warehouse แก้ Master (ช่องนี้ต้องเป็นน้ำหนักต่อชิ้น) |
| วันที่หายจาก Board / Plan ID ปีแปลก | พิมพ์ปี พ.ศ. | พิมพ์ปี ค.ศ. เช่น 21/12/2026 | — |
| แผนไม่อยู่ใน Management Overview | ไม่ได้กรอก Request Date (`dashDate()` `index.html:360` ข้ามแผนที่ไม่มีวันที่) | เปิดแผน (`Open`) กรอก Request Date แล้ว Save | ไม่มีสิทธิ์ `plans.edit` → Supervisor |
| Plan ID เป็น `-X-` แทน `-S-` / `-A-` | ตอน Save ครั้งแรก SHIP BY ไม่ใช่ Sea หรือ Air (`planIdMode()` `index.html:2081`) | เลือก SHIP BY **ก่อน** Save ครั้งแรก · แผนที่บันทึกแล้วรหัสจะไม่เปลี่ยน (`savePlan()` `index.html:1952`) | ต้องการรหัส S / A จริง ๆ → Supervisor ตัดสินใจสร้างแผนใหม่ |
| "Cloud save failed: (ข้อความจาก server)" | Supabase ปฏิเสธ (สิทธิ์ / เครือข่าย) | ลองใหม่ / Reload | ซ้ำ → IT พร้อมภาพหน้าจอ |

---

## 5. Delivery Board (หน้า `dashboard`)

**วัตถุประสงค์:** ดูเที่ยวส่งรายวันและสถานะแบบเห็นทันที · **ผู้ใช้:** ทุก Role · **หลักฐาน:** `renderDeliveryBoard()` `index.html:2183`, `boardStatus()` `index.html:2133-2141`, `BSTAT` `index.html:2131`

**เงื่อนไข:** แผนจะมีวันที่บน Board เมื่อ Logistics Confirm Schedule แล้ว (ETD PTM) แผนที่ยังไม่มีอยู่ในรายการ `Wait Log Confirm Schedule` (`waitRows()` `index.html:2161`)

| ส่วนบนจอ | ความหมาย |
|---|---|
| `‹ Prev` / `Today` / `Next ›` + ปฏิทินเดือน | เลือกวัน (ตัวเลขใต้วัน = Delivered / Trip) |
| การ์ด KPI | Trip วันนี้ (รวมทุกสถานะ) · Delivered Complete · ค้างส่ง (Outstanding) · ยังไม่ Judge Status (เลยกำหนด) · Slide เข้า / ออก · On time / Delay (เทียบแผนเดิม) |
| ตาราง | วันที่ส่ง · เวลา · คันที่ · Order Type · จุดส่ง (Destination · Port) · ขนาดตู้ · Pallet · Total Qty · Stage · สถานะ |
| Stage 4 ช่อง | Dim → Booking → Prepare → Delivered (`stageSteps()` `index.html:2178`) |

**สถานะและสี (BSTAT)**

| สถานะ | สี | เกิดเมื่อ |
|---|---|---|
| สำเร็จ | เขียว #1b9e5a | Delivered Complete |
| จัดเตรียมชิ้นงานแล้ว | น้ำเงิน #2f6fdb | Warehouse เลือก ready |
| ชิ้นงานไม่พอจัดส่ง | ส้ม #e8590c | Warehouse เลือก short |
| ยังไม่จัดเตรียม | เทา #9ca3af | ค่าเริ่มต้น |
| Wait Log Confirm Schedule | ม่วง #7c3aed | ยังไม่มี ETD PTM |
| Delay | แดง #d62828 | เลยเวลาแผนแล้วยังไม่ปิดงาน |
| Cancel | ดำ #2b2b33 | ถูก Cancel |
| Slide | เหลือง #F2B705 | เลื่อนวัน |

**ตัวอย่างคำนวณ KPI (ตามสูตร `delivInfo()` `index.html:2115-2127`):** แผน ETD PTM 22/12/2026 10:00 · บันทึก Loading date / time 22/12/2026 10:45 → ช้า 45 นาที → `Delivered Complete · Delay 45 นาที` · ถ้าไม่มีเวลาในแผน ระบบใช้ 23:59 ของวันนั้น (`plannedAt()` `index.html:2100`) · แผนที่ Slide แล้วส่งตามวันใหม่ยังนับ Delay เทียบแผนเดิม

**ขั้นตอน:** เปิด Delivery Board → เลือกวัน → ดูการ์ด "ยังไม่ Judge Status" ก่อน → คลิกแถวเพื่อเปิด Delivery Booking ของเที่ยวนั้น

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| แผนที่เพิ่ง Save ไม่ขึ้นบน Board | ยังไม่มี ETD PTM | ดูรายการ Wait Log Confirm Schedule | Logistics Confirm Schedule |
| เห็น Delay ทั้งที่ส่งตรงวันที่ Slide | KPI เทียบแผนเดิมโดยตั้งใจ | — | ต้องการนับตามวันใหม่ → เสนอเปลี่ยนกฎกับ Supervisor |

---

## 6. WH FG · ยืนยัน Dimension (หน้า `dimension`)

**วัตถุประสงค์:** WH FG ยืนยันขนาด / การจัดวางของแผนก่อนจอง Forwarder · **ผู้ใช้:** WH FG (ใครมี `plans.slide` หรือ `plans.edit` ก็ทำได้) · **หลักฐาน:** `renderDimPage()` `index.html:2363-2375`, `dimCommit()` `index.html:2499-2504`

| ช่อง | id | ชนิด | ความหมาย |
|---|---|---|---|
| ค้นหา | `dimSearch` | text | Plan ID, Destination, Port, Type, Model |
| สถานะ | `dimStatus` | dropdown | ยังไม่ยืนยัน / OK · Approve / NG · Re-calculate → Approve |
| รวมแผนที่ปิดแล้ว | `dimClosed` | checkbox | แสดงแผน Delivered / Cancel ด้วย |
| ผล Dimension (ในแถว) | dropdown | `ยังไม่ตรวจ` / `OK · Approve` / `NG · Re-calculate → Approve` | ⚠️ เปลี่ยนแล้วบันทึกทันที ไม่มีถามยืนยัน |

**กฎ:** OK = ขนาดตรงแผน · NG = ต้องคำนวณใหม่แล้ว Approve ได้เลย ไม่มีการตรวจรอบสอง (`index.html:2498`) · ผลเก็บใน `payload.dimApproval = {result, at}`

**ขั้นตอน**
1. กรองสถานะ `ยังไม่ยืนยัน Dimension`
2. คลิก Plan ID เพื่อเปิด Plan Detail (ดู Pallet Allocation + 3D) → ตรวจกับของจริง
3. ถ้าตรง: เลือก `OK · Approve` · ถ้าไม่ตรง: แจ้งผู้มีสิทธิ์ `plans.edit` แก้แผน → แล้วเลือก `NG · Re-calculate → Approve`
4. ตรวจว่าแถวเปลี่ยนสี และการ์ด KPI นับถูก

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| dropdown กดไม่ได้ | ไม่มีสิทธิ์ `plans.slide` / `plans.edit` | — | Admin |
| เลือกผิด | บันทึกทันที | เลือกค่าที่ถูกใหม่ | แจ้ง Supervisor (ระบบไม่มีประวัติการเปลี่ยน) |
| "Cloud save failed: (ข้อความ) · ยังไม่ได้รัน migration 20261201_forwarder_booking.sql ?" | ฐานข้อมูลยังไม่รัน migration | — | IT |

---

## 7. Logistics · ยืนยัน Schedule Delivery (หน้า `schedule`)

**วัตถุประสงค์:** บันทึกคำตอบ Forwarder (ETD PTM) ให้เป็นวันส่งจริงของ Delivery Board · **ผู้ใช้:** Logistics · **หลักฐาน:** `renderSchedPage()` `index.html:2391`, `schedSave()` `index.html:2382-2389`, `fwdCommit()` `index.html:2478-2488`

| ช่องในแถว | ชนิด | บังคับ | Validation |
|---|---|---|---|
| ETD PTM Date | วันที่ | ✅ | ว่าง → "ระบุ ETD PTM Date ก่อน Confirm Schedule" · ⚠️ วันย้อนหลังรับได้ |
| ETD PTM Time | เวลา | — | มีเวลาต้องมีวันที่ (`index.html:2482`) |
| Carrier Name | text | — | ใช้นับ Forwarder Performance |
| Booking No. | text | — | แปลงเป็นตัวพิมพ์ใหญ่ ตัดช่องว่าง |
| Invoice No. / Ref No. | text | — | — |

**กฎ:** รอบแรกที่ยืนยัน = แผน Firm และฐานของ KPI (`fwdBase()` `index.html:2087`) · หลัง Slide ต้องยืนยันรอบใหม่ วันใหม่ของ Slide จะตามรอบนั้นอัตโนมัติ (`fwdSyncSlides()` `index.html:2332-2337`) · รอบที่บันทึกแล้วไม่ถูกเขียนทับ

**ขั้นตอน:** กรองสถานะ `ยังไม่ยืนยัน Schedule` หรือ `ต้องยืนยัน Schedule ใหม่` → กรอก ETD PTM Date / Time, Carrier Name, Booking No. → กด `Confirm` → ตรวจ toast "Delivery Board ย้ายตามแล้ว"

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| "ระบุ ETD PTM Date ก่อน Confirm Schedule" | ไม่มีวันที่ | กรอกวันที่ | — |
| "แผนนี้ Cancel แล้ว" | แผนถูก Cancel | Re-open ก่อน (ที่ Booking) | ต้องอนุมัติ Re-open → Supervisor |
| สถานะ `ต้องยืนยัน Schedule ใหม่` | มี Slide หลังรอบล่าสุด | ส่ง Booking Request รอบใหม่ แล้ว Confirm | — |

---

## 8. Delivery Booking (หน้า `booking` และ Dialog `bookModal`)

**วัตถุประสงค์:** ศูนย์รวมงานส่งของแต่ละเที่ยว: เตรียมของ, Dimension, Forwarder, ปิดงาน, รูปถ่าย, Slide, Cancel · **ผู้ใช้:** Logistics, Warehouse · **หลักฐาน:** `openBooking()` `index.html:2308-2315`, `saveBooking()` `index.html:2517-2531`, `slideBooking()` `index.html:2532-2547`, `cancelBooking()` `index.html:2548-2555`, `reopenBooking()` `index.html:2556-2559`

### 8.1 ตัวกรองหน้า Booking
`bkSearch` ค้นหา · `bkFrom` / `bkTo` ช่วงวันที่ · `bkStatus` (Firm · รอส่ง / Delay, Delivered Complete, Slide, Cancelled, 📷 รูปยังไม่ครบ) · `bkFwd` (สถานะ Forwarder / Dimension) · ปุ่ม `Update` / `View` ในแถวเปิด Dialog

### 8.2 ช่องใน Dialog

| กลุ่ม | ช่อง | id | บังคับเพื่อ Delivered | Validation |
|---|---|---|---|---|
| เตรียมของ | สถานะการจัดเตรียมชิ้นงาน | `bk_prep` | — | บันทึกทันทีเมื่อเปลี่ยน (`savePrep()`) |
| Dimension | ผลตรวจ Dimension | `bk_dim` | — | บันทึกทันที (`saveDim()`) |
| Forwarder | ETD PTM Date / Time, Carrier Name, Booking No., Invoice No., Ref No., Remark | `bk_fwd*` | — | เหมือนหน้า Schedule |
| ส่งมอบ | Container No. | `bk_containerNo` | ✅ | ตัวใหญ่ ตัดช่องว่าง · ผิดรูปแบบ (4 ตัวอักษร + 7 ตัวเลข) หรือซ้ำแผนอื่น = แจ้ง "ข้อสังเกต" **หลัง** บันทึก |
| | Seal No. | `bk_sealNo` | ✅ | — |
| | Invoice No. (หรือรายกลุ่มเมื่อ Combine) | `bk_invoiceNo` / `bk_inv_N` | ✅ | ทุกกลุ่มต้องมีค่า |
| | Loading by | `bk_loadingBy` | ✅ | — |
| | Loading date / Loading time | `bk_loadDate` / `bk_loadTime` | ✅ | ใช้คิด On time / Delay |
| | พขร. (Driver) | `bk_driver` | ✅ | — |
| | Sub control truck | `bk_subTruck` | ✅ | — |
| | ทะเบียนรถ (Plate) | `bk_truckPlate` | — | — |
| รูป | Customer ต้องการรูป | `bk_photoReq` | — | ⚠️ ไม่บังคับรูปครบก่อนปิดงาน |
| | รูป 5 ช่อง: ก่อนโหลด · กลางตู้ 50% · โหลดเสร็จ · ปิดตู้ · Seal / Lock | `SLOTS` `index.html:2579` | — | JPEG ≤ 3 MB หลังย่อ (`photos/handler.mjs:4`) |
| เลื่อน / ยกเลิก | Slide ไปวันที่ / เวลา / เหตุผล | `bk_slideDate` / `bk_slideTime` / `bk_slideReason` | — | วันใหม่ต้องต่างจากเดิม · ⚠️ เหตุผลไม่บังคับ และ Cancel ใช้ช่องเหตุผลนี้ร่วมกัน |

### 8.3 กฎ
- `Save · Delivered Complete` ต้องครบ 8 ช่อง (`REQ_BK` `index.html:2101`) ไม่ครบ → แถบเหลืองบอกช่องที่ขาด
- Delivered แล้ว Slide / Cancel ไม่ได้ (`index.html:2535`, `index.html:2550`)
- Slide แผนที่ใช้ Forwarder แล้ว ไม่ใส่วันได้ (รอวันใหม่จาก Forwarder รอบถัดไป) (`index.html:2536-2545`)
- Cancel ต้องยืนยัน · Re-open **ไม่ถาม** และลบข้อมูล Cancel เดิม (WF-01)

### 8.4 ตัวอย่าง (ตามสูตรในโค้ด)
แผน Firm 22/12/2026 10:00 · Forwarder ขอเลื่อน → `↷ Slide เที่ยวส่ง` ไม่ใส่วัน (เหตุผล "Forwarder เลื่อนเรือ") → สถานะ `Slide → รอวันใหม่จาก Forwarder` + `ต้องส่ง Forwarder Booking Request ใหม่` → Logistics Confirm รอบ 2 ETD 24/12/2026 09:00 → Slide ได้วันใหม่อัตโนมัติ → ส่งจริง 24/12/2026 08:50 → `Delivered Complete · Delay` (เทียบแผนเดิม 22/12) และ Forwarder Performance นับ Slide 1 ครั้งให้ Forwarder รอบแรก

### 8.5 ขั้นตอน (WI)
1. เปิดจาก Delivery Board (คลิกแถว) หรือหน้า Booking (`Update`)
2. Warehouse เลือก `สถานะการจัดเตรียมชิ้นงาน` เมื่อของพร้อม / ไม่พอ
3. (ถ้าลูกค้าต้องการรูป) ติ๊ก `Customer ต้องการรูป` → ถ่ายครบ 5 ช่อง หรือ `⬆ เลือกรูปจากกล้อง (หลายไฟล์ · วางช่องว่างตามลำดับ)`
4. หลังโหลดเสร็จ กรอก 8 ช่องที่บังคับ → `Save · Delivered Complete` → อ่าน "ข้อสังเกต" ถ้ามี แล้วแก้ทันที
5. พิมพ์ `🖨 Print ใบส่งงาน` (ปุ่มแสดงหลังปิดงาน)
6. ถ้าต้องเลื่อน: กรอกวัน / เวลา / เหตุผล → `↷ Slide เที่ยวส่ง` · ถ้ายกเลิก: กรอกเหตุผล → `✕ Cancel ตู้` → ยืนยัน

### 8.6 Poka-Yoke / ข้อควรระวัง
- 🛑 ปิดงานไม่ได้ถ้า 8 ช่องไม่ครบ
- ⚠️ เลขตู้ผิด / ซ้ำ ระบบแค่เตือนหลังบันทึก → ตรวจเลขตู้กับตัวตู้ก่อนกด
- ⚠️ ติ๊ก "Customer ต้องการรูป" แล้วระบบยังให้ปิดงานได้ถ้ารูปไม่ครบ → ตรวจ 5 ช่องเองก่อนกด
- ⚠️ ปุ่ม `↺ Re-open` ไม่ถามยืนยัน และลบเหตุผล Cancel เดิม → ใช้เมื่อ Supervisor อนุมัติเท่านั้น

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| แถบ "กรอกให้ครบเพื่อ Delivered Complete" | ช่องบังคับว่าง | กรอกช่องที่ระบุ | — |
| "แผนนี้ Delivered Complete แล้ว ไม่สามารถ Slide / Cancel ได้" | ปิดงานแล้ว | — | ผิดจริง → Supervisor + IT (ไม่มีปุ่มย้อน) |
| ปุ่มทุกปุ่มเป็นสีจาง + "สิทธิ์ของคุณดูอย่างเดียว" | ไม่มี `plans.slide` / `plans.edit` | — | Admin |
| อัปโหลดรูปไม่ได้ | ไม่ใช่ JPEG / ใหญ่เกิน / ไม่มี `photos.edit` / R2 ตั้งค่าไม่ครบ | ใช้รูปจากกล้อง (JPEG) | IT (ดู `docs/SECURITY.md`) |
| "Container No. นี้ถูกใช้แล้วกับแผน (Plan ID)" | เลขตู้ซ้ำ | ตรวจเลขตู้ แก้แล้ว Save ใหม่ | ถ้าถูกจริง (ตู้เดียวสองแผน) แจ้ง Supervisor |

---

## 9. Loading History (หน้า `history`)

**วัตถุประสงค์:** ค้นหาแผนย้อนหลัง เปิดแก้ เปิด Booking ลบ · **หลักฐาน:** `renderHistory()` `index.html:1967`, `deletePlan()` `supabase.js:140`

| ช่อง | id | ความหมาย |
|---|---|---|
| ค้นหา | `histSearch` | Plan ID / Destination / Model |
| จาก / ถึง | `histFrom` / `histTo` | ช่วงวันที่ |

**คอลัมน์:** Plan ID · Request Date · ETD PTM · Destination · Type · Models · Pallet · Gross kg · Last updated · Actions (`Open`, `Booking`, `Delete`)

**ขั้นตอน:** ค้นหา → `Open` (โหลดเข้า Shipment Order Record) หรือ `Booking` · `Delete` เฉพาะผู้มีสิทธิ์ → ยืนยัน → ⚠️ **ลบถาวร** รวมรูปใน R2 กู้คืนไม่ได้ (DS-09)

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| "สิทธิ์ของคุณ (ชื่อ role) ไม่สามารถลบข้อมูลส่วนนี้ได้" | ไม่ใช่แผนตัวเอง / ไม่มี `plans.delete` | — | Admin |
| ลบพลาด | hard delete | — | IT กู้จาก backup ฐานข้อมูลทันที |

---

## 10. Management Overview (หน้า `mgmt`)

**วัตถุประสงค์:** ภาพรวมปริมาณงานและ KPI การส่ง · **หลักฐาน:** `renderDashboard()` `index.html:363-386`, `renderMgmtPerf()` `index.html:4134-4143`, `renderFwdPerf()` `index.html:4147-4168`

| ตัวควบคุม | ค่า |
|---|---|
| Group by | Month (MM) / Week (WW) / Day |
| Year (YY) / Month / Week filter (table) | ช่วงเวลา |
| Metric | Physical Pallet / Gross Weight (kg) / CBM (m³) / Qty (PCS) / Shipments / Delivered Complete / Slide (Trip) / Cancel (Trip) |
| Date basis | Log Request Container Date / FG Ship Container Date (ETD PTM) |

**ตาราง KPI:** Delivery Performance (Trip ตามแผน, Delivered Complete, On time, Delay, Slide, Cancel, ค้าง, % On time นับตามวันที่ Booking เดิม) · Forwarder Performance (นับตาม Forwarder รอบล่าสุด) · Slide / Cancel Log 100 รายการล่าสุด
**ตัวอย่าง:** เดือนหนึ่งมี 20 Trip, Delivered On time 15, Delay 3, ค้าง 2 → % On time = 15 ÷ 20 = 75% (`pc(r.ot,r.tot)` `index.html:4140`)
⚠️ Physical Pallet นับ Stack = Y เป็น 1 (BL-02) · ⚠️ Cancel ที่ถูก Re-open หายจาก KPI (WF-01)

**Print Logo:** `⬆ Upload logo` / `Remove` · ⚠️ เก็บในเบราว์เซอร์เครื่องนั้นเท่านั้น (UX-08)

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| กราฟ Day ไฮไลต์ "วันนี้" เป็นเมื่อวาน ช่วง 00:00-06:59 | ใช้วันที่ UTC (`index.html:374`) | ไม่มีผลกับข้อมูล ดูวันที่บนแกนแทน | — |
| แผนไม่อยู่ในเดือนที่คาด | Date basis เป็น Log Request Container Date | เปลี่ยน `Date basis` เป็น ETD PTM | — |
| เลือก Date basis ETD PTM แล้วตัวเลขเหมือนเดิม | ระบบอ่านคอลัมน์ `etd` ที่ว่างทุกแผน แล้วใช้ Request Date แทน (BL-16) | ใช้ Delivery Board ดูตามวัน ETD แทนชั่วคราว | แจ้ง IT ให้แก้ `dashDate()` |
| แผนที่ไม่มี Request Date ไม่อยู่ในกราฟ | `dashDate()` ข้ามแผนที่ไม่มีวันที่ (`index.html:360`) | กรอก Request Date ในแผน | — |
| Physical Pallet ต่ำกว่าที่โหลดจริง | Stack = Y นับเป็น 1 (BL-02) | ใช้จำนวน Skid จาก Slip | แจ้ง Supervisor / IT ถ้าใช้รายงานภายนอก |
| Cancel หายจากตาราง | ถูก Re-open (WF-01) | — | Supervisor ตรวจกับบันทึกนอกระบบ |
| Slip ต่างเครื่องคนละโลโก้ | โลโก้เก็บรายเครื่อง | อัปโหลดโลโก้เดียวกันทุกเครื่อง | — |

---

## 11. Part & Packing Master (หน้า `parts`, Dialog `partModal`, `masterImpModal`)

**วัตถุประสงค์:** ข้อมูลบรรจุภัณฑ์ต่อ Model ที่เครื่องคำนวณใช้ทั้งหมด · **ผู้ใช้:** Warehouse (แก้), ทุกคน (ดู) · **หลักฐาน:** `partFields` `index.html:1974`, `savePart()` `supabase.js:141`, `masterImportParse()` `index.html:2001-2010`

| ช่อง | ชนิด | บังคับ (โค้ด) | ควรเป็น (ข้อเสนอ) |
|---|---|---|---|
| Model Code | text | ✅ | ไม่ซ้ำ |
| Description / OEM Model No. / Revision Control Flag | text | — | — |
| Qty/Carton (PCS) | number | — | > 0 |
| Carton Width / Height / Depth (cm) | number | — | > 0 |
| Carton CBM (m³) | number | — | = W × H × D ÷ 1,000,000 |
| Gross Weight/Carton (kg) | number | — | > 0 |
| Qty/Pallet (PCS) | number | — | > 0 และหาร Qty/Carton ลงตัว |
| Pallet Width / Height / Depth (cm) | number | — | H > 13 (รวมฐาน 13 cm) |
| Pallet CBM (m³) | number | — | — |
| Gross Weight/Pallet (kg) | number | — | ≥ Net/PC × Qty/Pallet |
| Net Weight/PC (kg) | number | — | > 0 |
| Net Weight/Pallet (kg) | number | — | ⚠️ **ในระบบจริงใช้เป็นน้ำหนักต่อชิ้น** ห้ามกรอกน้ำหนักทั้ง Pallet (BL-04) |

**ขั้นตอนเพิ่ม / แก้:** `＋ Add Part` หรือคลิกแก้ในแถว → กรอกครบทุกช่องตัวเลข → `Save Master`
**ขั้นตอน Import AS400:** Export T21 จาก AS400 เป็น Excel → `⬆ Import AS400 (Excel)` → เลือกไฟล์ → ดูจำนวน "มีในระบบแล้ว (ข้าม ไม่แก้)", "ซ้ำในไฟล์", "Part ใหม่" → **อ่านคอลัมน์ `ตรวจ`** (ช่องที่เป็น 0) → ติ๊กออกแถวที่ไม่ครบ → `เพิ่ม N Part ใหม่เข้าระบบ` → ยืนยัน · ระบบเพิ่มเฉพาะ Model ใหม่ ไม่แก้ของเดิม (`supabase.js:142-145`)

⚠️ CLAUDE.md: ห้ามแก้ Part Master ใน production โดยไม่มีอนุญาต · ทุกการแก้มีผลกับทุกแผนที่กด Recalculate หลังจากนี้ และไม่มีประวัติว่าใครแก้ (DS-01)

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| "ไม่พบหัวคอลัมน์ Model (Q41MODL / Model Code)" | ไฟล์ไม่ใช่ T21 / หัวคอลัมน์อยู่เกินแถว 10 | Export ใหม่ | IT |
| หา Model ไม่เจอในตาราง | แสดง 250 แถวแรก (`index.html:2034`) | พิมพ์ค้นหาในช่องกรอง | — |
| คอลัมน์ `ตรวจ` มีรายการ | ช่องตัวเลขเป็น 0 | ติ๊กออก แล้วขอข้อมูลจากคลัง | Supervisor คลัง |

---

## 12. Destination-Port และ Shipment Dropdown Options (หน้า `dest`)

**หลักฐาน:** `saveDest()` `supabase.js:147`, `addOption()` `supabase.js:149`, `deleteOption()` `supabase.js:150`

| ช่อง | id | บังคับ | Validation |
|---|---|---|---|
| Destination-Port | `destCode` | ✅ | ว่าง → "Destination-Port required" |
| Port | `destPort` | ✅ | คู่ Destination + Port ไม่ซ้ำ |
| Category | `optionCategory` | ✅ | Order Type / SHIP BY / Type Shipment |
| Value | `optionValue` | ✅ | ว่าง = ไม่ทำอะไร |

**ขั้นตอน:** `＋ Add Destination` → กรอก → `Save` · เพิ่ม Dropdown: เลือก Category → พิมพ์ค่า → `Add Option`
⚠️ ค่า `SHIP BY` ต้องมีคำว่า Air หรือ Sea เพื่อให้ Plan ID ได้รหัส A / S (`index.html:2081`) · ค่า `Type Shipment` ที่ขึ้นต้น 20 / 40 จะตั้งตู้ให้อัตโนมัติ

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| "Destination-Port required" | ช่องว่าง | กรอกทั้ง Destination และ Port | — |
| ปุ่ม Save / Add Option ไม่ทำงาน + ข้อความสิทธิ์ | ไม่มี `masters.edit` | — | Admin |
| Plan ID ได้รหัส X | ค่า SHIP BY ไม่มีคำว่า Air / Sea | เพิ่มค่าใหม่ที่มีคำนั้น | — |
| ลบค่าแล้วแผนเก่ายังแสดงค่าเดิม | แผนเก็บค่าเป็นข้อความ | ปกติ | — |

---

## 13. Users · Manage User Authorize (หน้า `users`, Dialog `newUserModal`, `userModal`)

**ผู้ใช้:** Admin เท่านั้น · **หลักฐาน:** `renderUsers()` `index.html:2994`, `uaSave()` `index.html:3045`, `uaApprove()` `index.html:3054`, `uaRemove()` `index.html:3061`, `nuSave()` `index.html:3091`, `supabase/functions/users/handler.mjs`

| ส่วน | ปุ่ม / ช่อง | กฎ |
|---|---|---|
| สร้าง ID | `＋ สร้าง ID` → Email (`nu_email`), Role (`nu_role`), รหัสผ่านชั่วคราว (`nu_pass` อย่างน้อย 8 ตัว มีตัวอักษรและตัวเลข) → `Random` / `Copy` → `สร้าง ID` | บัญชียืนยันแล้วทันที ใช้ได้เลย |
| รออนุมัติ | Email · สมัครเมื่อ · ยืนยันอีเมล · อนุมัติเป็น Role → `อนุมัติ` | ผู้ที่สมัครเอง |
| ผู้ใช้ทั้งหมด | `แก้สิทธิ์` / `กำหนดสิทธิ์เอง…` → ติ๊กสิทธิ์ราย key → `Save สิทธิ์` · `↺ ใช้ค่ามาตรฐานของ role` · `ถอนสิทธิ์` | admin คนสุดท้ายถูกถอนไม่ได้ (trigger) |

**ขั้นตอนเพิ่มพนักงานใหม่:** `＋ สร้าง ID` → ใส่อีเมลบริษัท → เลือก Role → `Random` → `Copy` ส่งรหัสให้พนักงานทางช่องทางปลอดภัย → `สร้าง ID` → แนะนำให้พนักงานเปิด 2FA

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| "ยังไม่ได้ deploy Edge Function users" | ฟังก์ชันยังไม่ deploy | — | IT |
| "เฉพาะ admin เท่านั้นที่สร้าง ID ได้" | ไม่ใช่ admin | — | Admin |
| "สร้างบัญชีแล้วแต่บันทึก role ไม่สำเร็จ" | DB ปฏิเสธ (ระบบลบบัญชีคืนให้) | ลองใหม่ | IT ถ้าซ้ำ |

---

## 14. ฟังก์ชันส่วนกลาง

| ฟังก์ชัน | ที่อยู่ | วิธีใช้ | หลักฐาน |
|---|---|---|---|
| แจ้งเตือน 🔔 | Header | กดเพื่อดูรายการ · ตั้งค่าเลือกเหตุการณ์ (แผนใหม่, Slide, Cancel, ส่งสำเร็จ, จัดเตรียม, Dimension, Forwarder, ต้องยืนยันใหม่, ใกล้ถึงเวลาส่ง, Delay) | `NOTIFY_EVENTS` `index.html:2802`, ค่าเริ่มต้นตาม Role `index.html:2814` |
| ขนาดจอ | `A−` `Fit` `A+` | ปรับให้อ่านง่ายบน Tablet / จอใหญ่ จำค่าในเครื่อง | `FIT_KEY` `index.html:1346-1352` |
| ติดตั้งแอป / อัปเดต | `⬇ ติดตั้งแอป` / `⟳ อัปเดตเวอร์ชัน` | หลัง merge เวอร์ชันใหม่: กด Ctrl+Shift+R แล้ว `↻ Recalculate from Master` (ตาม `CLAUDE.md`) | `pwaRegister()` `index.html:2787` |
| Plan Detail | คลิก Plan ID ในหน้า Dimension / Schedule | ดู Shipment Order, Allocation, Summary, 3D · `▤ Print Slip & Sketch` · `เปิดใน Shipment Order Record` | `planDetailOpen()` `index.html:2731` |
| Forwarder Booking Request | ใน Booking → `✉ สร้างข้อความ Booking Request` | `คัดลอกข้อความ` หรือ `🖨 พิมพ์ / PDF แนบอีเมล` | `fwdReqOpen()` `index.html:2452` |

| อาการ | สาเหตุ | แก้เอง | ส่งต่อ |
|---|---|---|---|
| ไม่มีแจ้งเตือนเด้ง | ปิดในตั้งค่า / เบราว์เซอร์ไม่อนุญาต | เปิดใน 🔔 → ตั้งค่า | — |
| หน้าจอเป็นเวอร์ชันเก่า | Service Worker ยังใช้ cache | กด `⟳ อัปเดตเวอร์ชัน` หรือ Ctrl+Shift+R | — |
| ข้อมูลไม่อัปเดตตามคนอื่น | Realtime หลุด | กด `↻ Reload` ในหน้านั้น | IT ถ้าเป็นบ่อย |
| แถบเหลือง Offline | ไม่มีเน็ต | รอเน็ต (บันทึกไม่ได้ระหว่าง Offline) | — |
