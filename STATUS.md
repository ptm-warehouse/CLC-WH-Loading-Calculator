# STATUS — สถานะงาน CLC

อัปเดตล่าสุด: 22 ธ.ค. 2026 · เวอร์ชันบน `main`: **v3.104** (v3.105 รอ merge)

## แผนพัฒนา 5 ขั้น
| ขั้น | งาน | สถานะ |
|---|---|---|
| 1 | AI Audit — วิเคราะห์ระบบเดิม (โค้ด, Supabase RLS/advisors, ข้อมูล Part Master แบบอ่านอย่างเดียว) · **เสร็จแล้ว 21/12 (`docs/audit/`, PR #101)** | ยังไม่เริ่ม |
| 2 | Stabilization — แก้บั๊ก + เพิ่มเทสต์ | ทำเป็นรายเรื่องระหว่างทาง |
| 3 | Feature Development — ทีละเรื่อง ทีละเวอร์ชัน | ทำอยู่ |
| 4 | Smart Loading — logic จัดวาง วัดผลก่อน/หลังกับ Order จริง | v3.30–v3.35 |
| 5 | Database & Multi-user (สิทธิ์ตามบทบาท, audit log, หลายคลัง) | รอผู้ใช้พร้อม |

## ประวัติล่าสุด (Smart Loading)
- v3.30 Pinwheel 4 กล่องสำหรับชั้นที่มีหลาย Model
- v3.31–v3.32 ย้ายกล่องเศษไปเติม Pallet เศษเมื่อพื้นตู้เกิน (Order Excel 20/20 ตำแหน่ง, 40 Pallet)
- v3.33 แบ่ง Mix Stack: เติม Pallet แรกให้เต็ม เหลือใบสั้นใบเดียว
- v3.34 กล่องเล็กวางในช่องกลาง Pinwheel
- v3.35 กล่องขนาดเดียวกันจัดชั้นร่วมกันแบบอัตโนมัติ + รวม Pallet เศษ + แก้บั๊กจำนวนลัง (Pallet สูง 151–261 cm); Order 9 ธ.ค. 42 → 41 Pallet

## Roadmap จาก Audit (`docs/audit/03` และ `06`)
- Phase 1 (v3.76): ด่านข้อมูล Part Master · Actual ≥ 0 · ปี พ.ศ. · payload / ความสูงเกินตู้ Block · นับ Skid ของ Stack = Y · ช่องบังคับก่อน Save · ล็อกแผนที่ปิดงาน · เหตุผล Cancel / Re-open + ประวัติ · ลายน้ำ DRAFT · Date basis ETD · เอา 45HC ออก · ป้องกันบันทึกทับ · schema 4 ตารางหลักใน `supabase/schema/`
- Q15 ปิดแล้ว: Pallet 110 × 110 × 13 cm · เครื่องคำนวณแยก Pallet H แบบรวม / ไม่รวมฐานให้อัตโนมัติ ไม่ต้องแก้โค้ด · แก้ Part Master 83 แถวให้ Pallet H รวมฐาน 13 cm แล้ว (21/12, `supabase/data/20261221_pallet_h_add_base.sql`, สำรองใน `part_master_hbackup_20261221`) · ป้ายช่อง Net Weight/Pallet ยังรอ Q2
- Q16 ปิดแล้ว: สถานะ Shipment 5 ขั้น + Cancel → Phase 2 เริ่มที่ v3.81

## งานที่ผู้ใช้ต้องทำเอง (ไม่ใช่งาน AI)
Supabase / Cloudflare
1. ตั้ง `ALLOWED_ORIGINS` ของ Edge Functions ให้ตรงโดเมนใหม่
2. R2 CORS ให้ตรงโดเมนใหม่
3. Supabase Auth Site URL / Redirect URLs
4. ทดสอบสร้าง ID ผู้ใช้ และอัปโหลดรูป
5. เพิกถอน Cloudflare token ที่หลุด
6. เปิด 2FA, branch protection, Leaked Password Protection
7. ตรวจ SMTP / MX; (ถ้าต้องการ) repo stub เก่า
8. ~~(v3.76) รัน `20261221_cancel_log.sql`~~ รันแล้ว 21/12
9. (v3.76) สร้างบัญชี Logistics (Q16) และอนุมัติ / ลบบัญชีที่ค้างรออนุมัติ

ข้อมูลที่รอคลัง
10. DMH-Z5350BT02/XNCS: 72 vs 96 pcs และ pallet_h (ตรวจ sibling XNRC ด้วย)
11. น้ำหนักของแถว placeholder 99 (ตรวจใหม่ 21/12: ค่า 99 ในช่องขนาด 35 แถว) และ 96 แถวที่ไม่มีน้ำหนัก
12. ใส่ค่าจริงของ 6 แถวที่เป็นค่า 99 ทุกช่อง (DEH-P7450MPZF/XNES, KEH-P5015ZF/XN/ES, KEH-P6025ZF/XN/ES, TS-G1641R, TS-T110ZF, TS-06515ZH/XN/ES) · 4 แถว mm → cm แก้แล้ว 21/12 · 3 Model ที่ไม่ลงตัวปรับแล้ว 21/12 (`supabase/data/20261221_pallet_h_fit_layers.sql`)

## ข้อมูล Part Master ที่น่าสงสัย (รอผู้ใช้อนุญาตก่อนแก้)
- NVF-0239ZS09/XNJP: pallet_h = 92.7 cm น่าจะผิด (ควร ≈ 120 เหมือน ZS0A)

## ข้อจำกัดที่รู้แล้ว
- ลด Pallet ของ Order 9 ธ.ค. (Plan Qty) เหลือ 41 ใบ แต่ยังใช้ 21 ตำแหน่ง (40HC มี 20) — เหลือ 20 ตำแหน่งได้เมื่อ Pallet ≤ 40 ใบ
- กล่อง 57×48 cm ไม่ลงช่องกลาง Pinwheel ของกล่อง 68.8×40.2 cm และไม่ลงชั้นเดียวกับ 3 ใบของมัน (ตรวจเรขาคณิตแล้ว)

## ขั้นต่อไปที่เสนอ
1. Ctrl+Shift+R → "↻ Recalculate from Master" (v3.76)
2. Phase 2: v3.81 (ETD จริง + calcVersion) v3.83 (สถานะ 5 ขั้น + `shipment_events`) และ v3.84 (ด่าน G3-G5: เตือนถึง 03/01/2027 แล้ว Block ตั้งแต่ 04/01/2027 · ดูประวัติการกดผ่านได้ที่ `payload.gateLog`) เสร็จ → ถัดไป: ลดการโหลดข้อมูลซ้ำ (ผลจาก `clc-db-health`) · Mix Rem สูงเกิน 130 cm (RND-13, RND-36 จาก `clc-layout-measure`) · v3.85 สิทธิ์ตามขั้น + รหัสเหตุผล + Pareto เสร็จ (Block พร้อมด่าน G3-G5 ตั้งแต่ 04/01/2027) · v3.86 หน้า "งานของฉัน" (หน้าแรก) + Andon จอคลัง เสร็จ · v3.87 หน้าสุขภาพข้อมูล Part Master + Import AS400 เทียบความต่าง เสร็จ · v3.88 ด่าน G6 เลขตู้ ISO 6346 + รูปครบ เสร็จ · v3.89 Banner แทน alert เสร็จ · v3.90 ถังขยะ (Soft delete, migration `20261221_plan_trash.sql` ใช้แล้ว 21/12) เสร็จ · v3.91 Rule table (`rule_params`, migration ใช้แล้ว 21/12) เสร็จ · v3.92 ปุ่มแยกส่วนเกินไปตู้ใหม่ (ผู้ใช้ติ๊ก Model + จำนวนเอง) เสร็จ · v3.93 ซ้อนเกิน 2 ชั้น + วางซ้าย/ขวาเป็นคู่ (Q3 ตอบแล้ว) เสร็จ · v3.94 เติมเศษ Stack ×2 เข้า Mix เล็ก เสร็จ · v3.95 แก้ Net รวมใน Plan Detail ที่ขึ้น 0 เสร็จ · โครงหน้าจอใหม่แบบทีละขั้น ผู้ใช้อนุมัติ 22/12 · v3.96 ธีม + เมนูแถบซ้ายตาม 5 ขั้น (ซ่อน/แสดงได้) เสร็จ · ผู้ใช้ให้แก้ทีละหน้าตามดีไซน์ตั้งแต่ 22/12: v3.97 งานของฉัน เสร็จ · v3.98 ตรวจ Dimension เสร็จ · v3.99 Mix Pallet Tag 2 ใบต่อ A4 เสร็จ · v3.100 รายการ Shipment เสร็จ · v3.101 จองเรือ · ยืนยันวันส่ง เสร็จ · v3.103 เตรียมของ · โหลดตู้ เสร็จ · v3.104 แก้การ์ด Plan Detail ถูกบีบ เสร็จ · v3.105 Shipment Order Record 3 ขั้น รอ merge → ครบ 6 หน้าตามดีไซน์ · แยกโค้ดหลัง 04/01/2027 → Phase 2 เหลือ 2.2 stackable / max_top_kg (รอ Q3) · 2.12 Wizard (ทำเมื่อแยกงาน Logistics / คลังจริง)
4. ตั้งรายงานประจำสัปดาห์ (scheduled task) — รอผู้ใช้กำหนดวัน/เวลา
