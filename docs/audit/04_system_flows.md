# 04 · แผนภาพ Flow ของระบบ (Mermaid)

ทุกแผนภาพสร้างจากโค้ดจริง v3.75 (`index.html`, `supabase.js`, `supabase/migrations/`) และผ่านการ render ด้วย Mermaid 11 แล้ว
**สัญลักษณ์ในแผนภาพ:** สี่เหลี่ยม = ขั้นตอน · ข้าวหลามตัด = จุดตัดสินใจ (Decision Gate) · ⚠️ = จุดเสี่ยง (อ้าง Finding ใน `01_audit_report.md`)

---

## 1. End-to-End Swimlane ตามบทบาท

```mermaid
flowchart TB
  subgraph LOG["Logistics"]
    L1["สร้างแผน<br/>Shipment Order Record"]
    L2{"พื้นตู้พอ?<br/>floorOver"}
    L3["Save Loading Plan<br/>ได้ Plan ID"]
    L4["สร้าง Booking Request<br/>✉ ส่งอีเมล"]
    L5["Confirm Schedule<br/>ETD PTM"]
    L6["แยกตู้ / ปรับยอด"]
  end
  subgraph WHFG["WH FG"]
    W1{"Dimension<br/>ตรงแผน?"}
    W2["OK · Approve"]
    W3["NG · Re-calculate → Approve"]
  end
  subgraph FWD["Forwarder · ภายนอก ไม่มี Login"]
    F1["ตอบอีเมล<br/>ยืนยันวันเรือ"]
  end
  subgraph WH["Warehouse"]
    H1{"ของพร้อม?"}
    H2["จัดเตรียมชิ้นงานแล้ว"]
    H3["ชิ้นงานไม่พอจัดส่ง"]
    H4["โหลดตู้ + ถ่ายรูป"]
    H5{"กรอก 8 ช่องครบ?"}
    H6["Save · Delivered Complete"]
  end
  subgraph SYS["ระบบ CLC"]
    S1["Wait Log Confirm Schedule"]
    S2["Firm · รอส่ง บน Delivery Board"]
    S3{"เลยเวลาแผน?"}
    S4["Delay"]
    S5["Delivered · On time หรือ Delay"]
    S6["Slide → ต้องจอง Forwarder ใหม่"]
    S7["Cancel"]
  end
  L1 --> L2
  L2 -- "ไม่พอ" --> L6 --> L1
  L2 -- "พอ" --> L3 --> S1
  S1 --> W1
  W1 -- "ตรง" --> W2 --> L4
  W1 -- "ไม่ตรง" --> W3 --> L4
  L4 --> F1 --> L5 --> S2
  S2 --> H1
  H1 -- "พร้อม" --> H2 --> H4 --> H5
  H1 -- "ไม่พอ" --> H3 --> S6
  H5 -- "ไม่ครบ" --> H4
  H5 -- "ครบ" --> H6 --> S5
  S2 --> S3
  S3 -- "ใช่" --> S4
  S4 --> H4
  S2 -. "ลูกค้า / Forwarder เลื่อน" .-> S6
  S6 --> L4
  S2 -. "ยกเลิก" .-> S7
  S7 -. "↺ Re-open" .-> S2
```

**Decision Gates**

| Gate | เงื่อนไขในโค้ด | หลักฐาน |
|---|---|---|
| พื้นตู้พอ? | `floorUsed ≤ cap` (40HC = 20) | `floorOver()` `index.html:3237-3242` |
| Dimension ตรงแผน? | `dimApproval.result` = ok / ng | `dimCommit()` `index.html:2499` |
| Confirm Schedule | ต้องมี ETD PTM Date | `schedSave()` `index.html:2385` |
| ของพร้อม? | `prep` = ready / short | `savePrep()` `index.html:2512` |
| กรอก 8 ช่องครบ? | `REQ_BK` ครบ | `saveBooking()` `index.html:2522-2523` |
| เลยเวลาแผน? | `now > plannedAt` (ไม่มีเวลา = 23:59) | `delivInfo()` `index.html:2125` |

**จุดเสี่ยง**
- ⚠️ L2 ตรวจแค่พื้น ไม่ตรวจน้ำหนัก (BL-01) และ Part Master ที่เป็น 0 ผ่านได้ (BL-03)
- ⚠️ W1 เปลี่ยนแล้วบันทึกทันที ไม่มีเหตุผล NG (WF-07) และใครมี `plans.slide` ก็อนุมัติได้ (WF-03)
- ⚠️ H6 ไม่บังคับรูปครบเมื่อ "Customer ต้องการรูป" และเลขตู้ผิดแค่เตือนหลังบันทึก (WF-05, WF-06)
- ⚠️ S7 → Re-open ลบบันทึก Cancel (WF-01) · หลัง S5 แผนยังแก้ได้ (WF-13)

---

## 2. Screen Navigation & Route Flow ตามสิทธิ์

```mermaid
flowchart LR
  A["เปิดเว็บ"] --> B{"Cloud library โหลดได้?"}
  B -- "ไม่ได้" --> B1["ข้อความ Cloud library did not load<br/>ค้างหน้า Login"]
  B -- "ได้" --> C["Login · Email + Password"]
  C --> D{"มี 2FA verified?"}
  D -- "มี" --> E["กรอกรหัส 6 หลัก<br/>ต้องได้ aal2"]
  D -- "ไม่มี" --> F{"มี Role ใน user_roles?"}
  E --> F
  F -- "ไม่มี" --> G["หน้ารออนุมัติ"]
  F -- "มี" --> H["โหลดข้อมูล 4 ตาราง<br/>refreshData"]
  H --> I{"PAGE_NEED"}
  I -- "plans.view หรือ view_own" --> P1["Delivery Board"]
  I -- "plans.view หรือ view_own" --> P2["WH FG · Dimension"]
  I -- "plans.view หรือ view_own" --> P3["Logistics · Schedule"]
  I -- "plans.view หรือ view_own" --> P4["Delivery Booking"]
  I -- "plans.view หรือ view_own" --> P5["Loading History"]
  I -- "plans.view หรือ view_own" --> P6["Management Overview"]
  I -- "plans + parts.view" --> P7["Shipment Order Record"]
  I -- "parts.view" --> P8["Part & Packing Master"]
  I -- "masters.view" --> P9["Destination-Port"]
  I -- "role = admin" --> P10["Users"]
  I -- "ไม่มีหน้าใดเลย" --> P0["noAccess"]
  P1 -- "คลิกแถว" --> M1["Dialog Delivery Booking"]
  P4 -- "Update / View" --> M1
  P2 -- "คลิก Plan ID" --> M2["Plan Detail"]
  P3 -- "คลิก Plan ID" --> M2
  M2 -- "เปิดใน Shipment Order Record" --> P7
  P5 -- "Open" --> P7
  P5 -- "Booking" --> M1
  M1 -- "✉ Booking Request" --> M3["Forwarder Booking Request"]
  P8 -- "Import AS400 · parts.edit" --> M4["Import Part Master"]
  P10 -- "＋ สร้าง ID" --> M5["Edge Function users"]
```

**Decision Gates**

| Gate | เงื่อนไข | หลักฐาน |
|---|---|---|
| Cloud library โหลดได้? | มี `window.supabase` | `supabase.js:3` |
| มี 2FA verified? | aal2 ก่อนโหลดข้อมูล · server ปฏิเสธ aal1 | `supabase.js:61`, `20261128_mfa_enforce_aal2.sql:11-37` |
| มี Role? | แถวใน `user_roles` | `supabase.js:39`, `supabase.js:61` |
| PAGE_NEED | ฟังก์ชันสิทธิ์รายหน้า | `index.html:2685-2696` |
| ปุ่มในหน้า | `planEditable()`, `canSlide()`, `applyPartAccess()` | `index.html:1303-1313` |

**จุดเสี่ยง**
- ⚠️ การซ่อนหน้าทำที่หน้าเว็บ แต่ข้อมูลถูกกันจริงด้วย RLS (จุดแข็ง) · หน้า Users ใช้ `body.dataset.role` ฝั่งหน้าเว็บ แต่การแก้สิทธิ์ถูกกันด้วย RLS + trigger
- ⚠️ Print ทุกชนิดไม่ตรวจสิทธิ์และไม่ตรวจสถานะแผน (WF-12)
- ⚠️ 2FA ไม่บังคับสำหรับ admin (DS-03)

---

## 3. Core Calculation Decision Flowchart (Pallet · Mix · Stack · Mix + Stack)

```mermaid
flowchart TB
  A["＋ Add Model / Import Models"] --> B{"Model มีใน Part Master?"}
  B -- "ไม่มี" --> B1["alert Model Code not found<br/>Paste: รายการไม่พบ"]
  B -- "มี" --> C{"Plan Qty > 0?"}
  C -- "ไม่" --> C1["alert Enter Plan Shipment Qty"]
  C -- "ใช่" --> D{"ซ้ำ Model + Invoice?"}
  D -- "ซ้ำ" --> D1["alert This Model already exists"]
  D -- "ไม่ซ้ำ" --> E["ยอด = Actual ถ้ามี ไม่งั้น Plan<br/>Math.max 0"]
  E --> F{"Qty/Pallet ใน Master > 0?"}
  F -- "ไม่ ⚠️ BL-03" --> F1["ใช้ Qty/Carton หรือทั้งยอด<br/>เป็นความจุ Pallet เงียบ ๆ"]
  F -- "ใช่" --> G{"Stack = Y?"}
  F1 --> G
  G -- "Y" --> G1["ความจุ = Qty/Pallet × 2"]
  G -- "N" --> G2["ความจุ = Qty/Pallet"]
  G1 --> H["แบ่ง Pallet เต็ม + Pallet เศษ"]
  G2 --> H
  H --> I{"เป็นเศษ และไม่ใช่ Manual<br/>และไม่ใช่ Stack คู่?"}
  I -- "ใช่" --> J["รวม Mix ตามขนาดกล่อง ±3 cm หรือ 8%<br/>ภายใน Invoice เดียวกัน"]
  I -- "ไม่" --> K["Pallet เดี่ยว"]
  J --> L{"Mix สูง > 130 cm?"}
  L -- "ใช่" --> L1["แตกเป็นหลาย Pallet<br/>autoSplitMixGroups"]
  L -- "ไม่" --> M["คำนวณ H · Net · Gross · CBM<br/>recalcDerived"]
  L1 --> M
  K --> M
  M --> N{"Pallet เกินพื้นตู้?"}
  N -- "ไม่" --> Z{"Save Gate"}
  N -- "เกิน" --> O{"Stack = Y อัตโนมัติ เปิด?"}
  O -- "เปิด" --> O1["ตั้ง Y ให้ Model ที่มี Pallet มากสุดก่อน<br/>สูงรวม ≤ ความสูงตู้ ⚠️ BL-05 BL-06"]
  O -- "ปิด" --> P
  O1 --> P{"ยังเกิน?"}
  P -- "ไม่" --> Z
  P -- "ยังเกิน" --> Q["เปิดซ้อน Pallet 2 ชั้น"]
  Q --> R["ตัดเศษของ Stack คู่ไปเติม Mix<br/>fillRemainderOnOverflow งบ 1.5 วินาที"]
  R --> S["ยอมยื่น 12 cm 1 ชั้น<br/>wideOverhangOnOverflow"]
  S --> T["จับคู่ซ้อน: ล่างเรียบและสูง ≤ 130<br/>บนหนัก ≤ ล่าง · สูงรวม ≤ ตู้<br/>คู่ที่จับเองมาก่อน"]
  T --> Z
  Z -- "พื้น > ความจุ" --> Z1["🛑 Save ถูก Block<br/>ข้อความให้แยกตู้"]
  Z -- "พื้น ≤ ความจุ" --> Z2["Save ได้<br/>⚠️ ไม่ตรวจ payload BL-01<br/>⚠️ ไม่ตรวจความสูงที่ตั้งเอง BL-07"]
```

**Decision Gates และกฎ**

| Gate | กฎในโค้ด | หลักฐาน |
|---|---|---|
| Model / Qty / ซ้ำ | ปฏิเสธพร้อม alert | `addModel()` `index.html:389` |
| ความจุ Pallet | `n(p.qtyPallet)\|\|n(p.qtyCarton)\|\|qty` × 2 ถ้า Y | `index.html:487` |
| เข้า Mix | `isRemainder && !manual && !mixLock && !isDoubled` | `regroupAutoMix()` `index.html:472` |
| ขนาดใกล้กัน | ต่างกัน ≤ max(3 cm, 8%) ทุกด้าน | `mixSimilar()` `index.html:414` |
| สูงเกิน 130 | แตกให้ได้จำนวนใบน้อยสุด แต่ละใบ ≤ 130 cm · เป็นใบเต็ม + ใบสั้นใบเดียว · ชั้นเต็มอยู่ล่าง ชั้นไม่เต็มอยู่บน | `mixSplitPallets()` `index.html:658-660` |
| Layer 2 Mix | Mix ที่ถูกแตกรวมกลับเป็นใบสูงได้ถ้าวางบนตัวล่างแล้วลดพื้น | `relaxTopMixGroups()` `index.html:568-584` |
| ตัวล่าง / ตัวบน | ล่าง: ไม่ใช่ Stack คู่, ผิวเรียบ, ≤ 130, ไม่ใช่ Mix ยื่น 12 cm · บน: ไม่ใช่ Stack คู่ | `planStacking()` `index.html:3179-3180`, `unitFlat()` `index.html:3168-3174` |
| ลำดับจับคู่ | Pallet เต็มก่อน → ใบที่จับคู่ได้ยากก่อน (v3.74) → สลับเศษที่หนักกว่าขึ้นบน | `index.html:3190-3217` |
| ลำดับในตู้ | ตำแหน่งซ้อนชิดหัวตู้ สูงสุดอยู่ในสุด · ถ้าไม่พอ เศษอยู่ท้าย | `index.html:3221-3226` |

**จุดเสี่ยง Mix + Stack**
- ⚠️ Stack คู่ (Stack = Y) เข้า Mix ไม่ได้และซ้อนเพิ่มไม่ได้ · นับ Tare 7 kg ครั้งเดียวทั้งที่มี 2 Skid (BL-02)
- ⚠️ ตัวบนไม่ต้องผิวเรียบและ Mix ตัวบนสูงเกิน 130 ได้ จึงต้องพึ่งการเช็คความสูงรวมกับตู้อย่างเดียว ไม่มีเช็คประตู (BL-06)
- ⚠️ ไม่มีข้อมูลห้ามซ้อน / น้ำหนักที่รับได้ (BL-05)
- ⚠️ งบเวลา 1.2 / 1.5 วินาทีทำให้ผล "อาจ" ขึ้นกับความเร็วเครื่อง (BL-10, ทดสอบแล้วยังไม่พบผลต่าง)

---

## 4. Exception, Error Handling & Escalation Flow

```mermaid
flowchart TB
  X["เกิดปัญหา"] --> T{"ประเภท"}
  T -- "Validation หน้าเว็บ" --> V1["alert หรือแถบเหลือง<br/>เช่น กรอก 8 ช่องไม่ครบ"]
  V1 --> V2["ผู้ใช้แก้เองแล้วทำใหม่"]
  T -- "สิทธิ์ไม่พอ" --> P1["alert สิทธิ์ของคุณ (role) ไม่สามารถแก้ไข / ลบ<br/>หรือ RLS ปฏิเสธ"]
  P1 --> P2{"ควรมีสิทธิ์?"}
  P2 -- "ใช่" --> P3["ขอ Admin ปรับที่หน้า Users"]
  P2 -- "ไม่" --> P4["ส่งงานให้ผู้มีสิทธิ์"]
  T -- "เครือข่าย / Cloud" --> N1["alert Cloud save failed หรือ<br/>Cloud data load failed"]
  N1 --> N2{"ลองใหม่สำเร็จ?"}
  N2 -- "ใช่" --> N3["ทำงานต่อ"]
  N2 -- "ไม่" --> N4["IT พร้อมภาพหน้าจอ + เวลา"]
  T -- "ข้อมูล Master ผิด" --> D1{"ระบบเตือน?"}
  D1 -- "ไม่เตือน ⚠️ BL-03 BL-04" --> D2["ผู้ใช้ต้องสังเกตเอง<br/>สูง 0 cm · Net มากกว่า Gross"]
  D1 -- "เตือน" --> D3["หยุดบันทึกแผน"]
  D2 --> D3
  D3 --> D4["Warehouse Supervisor ตรวจ<br/>แก้ Part Master หลังได้อนุญาต"]
  T -- "ตู้ล้น" --> O1["🛑 Save ถูก Block"]
  O1 --> O2{"ปรับยอดได้?"}
  O2 -- "ได้" --> O3["Logistics ปรับ Actual Qty"]
  O2 -- "ไม่ได้" --> O4["Supervisor ตัดสินใจแยกตู้ / ตัดเศษ"]
  T -- "หน้างาน: ของไม่พอ" --> S1["สถานะ ชิ้นงานไม่พอจัดส่ง"]
  S1 --> S2["Logistics Slide หรือ Cancel<br/>⚠️ เหตุผลไม่บังคับ WF-04"]
  T -- "เลขตู้ผิด / ซ้ำ" --> C1["บันทึกแล้วจึงเตือน ⚠️ WF-06"]
  C1 --> C2["แก้เลขตู้แล้ว Save ใหม่"]
  T -- "JS error ไม่คาดคิด" --> J1["ข้อความ Application error<br/>บนกล่อง Login"]
  J1 --> J2["Reload Ctrl+Shift+R<br/>ยังเป็น → IT ⚠️ ไม่มี log กลาง DS-05"]
```

**ตารางยกระดับ (Escalation)**

| ระดับ | ใคร | เมื่อไร | เวลาตอบสนองที่เสนอ (ข้อเสนอ) |
|---|---|---|---|
| L0 | ผู้ใช้ | Validation, กรอกไม่ครบ, เลือกผิด | ทันที |
| L1 | Supervisor (Logistics / WH FG) | ตู้ล้น, ของไม่พอ, Slide / Cancel / Re-open, Master ผิด | ภายใน 1 ชั่วโมง |
| L2 | Admin ระบบ | สิทธิ์, สร้างผู้ใช้, 2FA หาย | ภายใน 4 ชั่วโมง |
| L3 | IT / ผู้พัฒนา | Cloud error ซ้ำ, Edge Function, R2, JS error, ลบแผนพลาด (ต้องกู้ backup) | ภายใน 1 วันทำการ |

**จุดเสี่ยง**
- ⚠️ ข้อผิดพลาดส่วนใหญ่แสดงด้วย alert ข้อความ server เป็นภาษาอังกฤษ และ `catch(e){}` ว่าง 25 จุด (19 ใน `index.html`, 6 ใน `supabase.js`) กลืน error (DS-05)
- ⚠️ ไม่มี log กลาง IT ต้องอาศัยภาพหน้าจอจากผู้ใช้
- ⚠️ การลบแผนเป็นการลบถาวร การกู้ต้องพึ่ง backup ทั้งฐานข้อมูล (DS-09)

---

## 5. Target Shipment State Machine (ฉบับรวมกับ Claude Duet)

> **ผู้ใช้ตัดสิน 21/12/2026 16:47: Shipment คงขั้นตอนเดิม — แผนภาพนี้เก็บไว้เป็นข้อเสนอเท่านั้น ไม่ได้นำไปทำ** · หมายเหตุเดิม: ผู้ใช้ถามว่าควรมีกี่ขั้น · ข้อเสนอล่าสุดคือ 5 ขั้น + Cancel (รวม "ร่าง / Order ยืนยัน / วางแผนโหลด" เป็น "บันทึกแผนแล้ว" ที่ต้องผ่าน G1 + G2) ดู `05_compare_duet_merge.md` หัวข้อ 4.4 · แผนภาพด้านล่างยังเป็นแบบ 7 ขั้นจนกว่าผู้ใช้ยืนยัน

แกนสถานะ 7 ขั้นมาจาก Claude Duet · ด่านตรวจ G1-G6 มาจาก Audit นี้ · ทุกลูกศรเขียนลง `shipment_events` (ข้อเสนอ ยังไม่มีในโค้ด)

```mermaid
stateDiagram-v2
  direction TB
  Draft: 1 ร่าง · Logistics
  OrderOK: 2 Order ยืนยัน · Logistics
  Planned: 3 วางแผนโหลดแล้ว · คลัง
  DimOK: 4 Dimension อนุมัติ · WH FG
  Firm: 5 Schedule ยืนยัน · Logistics
  Ready: 6 เตรียมของครบ · คลัง
  Delivered: 7 ส่งแล้ว · ล็อกแก้ไม่ได้
  Cancelled: Cancel · ต้องมีรหัสเหตุผล
  [*] --> Draft
  Draft --> OrderOK: G1 ช่องบังคับครบ และ Part Master ผ่าน
  OrderOK --> Planned: G2 พื้น น้ำหนัก ความสูง Net ไม่เกิน Gross
  Planned --> DimOK: G3 OK
  Planned --> Planned: G3 NG พร้อมเหตุผล แล้วคำนวณใหม่
  DimOK --> Firm: G4 ETD ถูกต้อง และมี Booking No.
  Firm --> Ready: G5 เช็คครบทุก Pallet
  Ready --> Firm: Slide พร้อมรหัสเหตุผล
  Firm --> Firm: Slide · จองรอบใหม่
  Ready --> Delivered: G6 8 ช่อง เลขตู้ ISO 6346 รูป ลำดับโหลด
  Delivered --> [*]
  Draft --> Cancelled
  OrderOK --> Cancelled
  Planned --> Cancelled
  DimOK --> Cancelled
  Firm --> Cancelled
  Ready --> Cancelled
  note right of Cancelled
    Re-open ต้องมีเหตุผลและผู้อนุมัติ
    กลับไปสถานะก่อน Cancel
    ประวัติ Cancel ยังอยู่ใน shipment_events
  end note
```

**Decision Gates (ข้อเสนอ)**

| Gate | เข้าสถานะ | ตรวจอะไร | ปิด Finding |
|---|---|---|---|
| G1 | 2 Order ยืนยัน | Request Date, Order Type, Ship By, Type Shipment, Destination, Port ครบ · ปีอยู่ในช่วง ±2 · ทุก Model ผ่าน `partIssues()` · Qty > 0 · Actual ≥ 0 | WF-14, BL-03, BL-08, BL-09 |
| G2 | 3 วางแผนโหลดแล้ว | พื้น ≤ ความจุ · Gross ≤ payload · ทุกตำแหน่งสูง ≤ ตู้ (และประตูถ้าซ้อนนอกตู้) · Net ≤ Gross · ยืนยันสินค้าซ้อนได้ · บันทึก `calcVersion` | BL-01, BL-02, BL-04..07, BL-17 |
| G3 | 4 Dimension อนุมัติ | ปุ่ม OK / NG แยก · NG ต้องมีเหตุผล · สิทธิ์ใหม่ `dim.approve` (ข้อเสนอ ไม่มีในโค้ด · `03` ข้อ 2.4) | WF-03, WF-07 |
| G4 | 5 Schedule ยืนยัน | ETD ≥ วันนี้ และ ≥ Request Date · Carrier · Booking No. · เขียน `etd` | WF-09, DS-12, BL-16 |
| G5 | 6 เตรียมของครบ | สแกน QR ทุก Pallet · ของไม่พอต้อง Slide / Cancel พร้อมรหัส | UX-04, WF-04 |
| G6 | 7 ส่งแล้ว | 8 ช่องเดิม · check digit ISO 6346 · รูป 5 ช่องเมื่อ `photoReq` · Pallet เข้าตู้ครบตามลำดับ · ล็อกแผน | WF-05, WF-06, WF-13 |

**จุดเสี่ยงของการเปลี่ยนมาใช้โมเดลนี้**
- ⚠️ ต้องแปลงแผนเดิม 19 แผนให้มีสถานะเริ่มต้น (คำนวณจาก `boardStatus()` เดิมครั้งเดียว) และแผนที่ขาดช่องจำเป็น 3 แผนจะตกอยู่ที่ "ร่าง"
- ⚠️ การบังคับด่านตรวจทำให้งานช้าลงในช่วงแรก ควรเปิดแบบ "เตือนก่อน 2 สัปดาห์ แล้วจึง Block"
- ⚠️ ด่าน G2 เรื่องสินค้าห้ามซ้อนต้องเพิ่มคอลัมน์ใน `part_master` ซึ่งต้องได้รับอนุญาตก่อน (Q3)
