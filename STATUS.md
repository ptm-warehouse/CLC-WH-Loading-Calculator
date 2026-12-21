# STATUS — สถานะงาน CLC

อัปเดตล่าสุด: 21 ธ.ค. 2026 · เวอร์ชันบน `main`: **v3.76** (Phase 1 ของ Roadmap)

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
- Phase 1 merge แล้ว (PR #102) · migration `20261221_cancel_log.sql` รันบน production แล้ว 21/12
- Q15 ปิดแล้ว: Pallet 110 × 110 × 13 cm · เครื่องคำนวณถูกแล้ว ไม่ต้องแก้ความสูง · ป้ายช่อง Net Weight/Pallet ยังรอ Q2
- Q16: Shipment คงขั้นตอนเดิม · Phase 2 เริ่มที่ v3.77 (`etd` จริง + `calcVersion`) ตาม `docs/audit/06` หัวข้อ 5

## งานที่ผู้ใช้ต้องทำเอง (ไม่ใช่งาน AI)
Supabase / Cloudflare
1. ตั้ง `ALLOWED_ORIGINS` ของ Edge Functions ให้ตรงโดเมนใหม่
2. R2 CORS ให้ตรงโดเมนใหม่
3. Supabase Auth Site URL / Redirect URLs
4. ทดสอบสร้าง ID ผู้ใช้ และอัปโหลดรูป
5. เพิกถอน Cloudflare token ที่หลุด
6. เปิด 2FA, branch protection, Leaked Password Protection
7. ตรวจ SMTP / MX; (ถ้าต้องการ) repo stub เก่า
8. ~~(v3.76) รัน `20261221_cancel_log.sql`~~ รันแล้ว 21/12/2026
9. (v3.76) สร้างบัญชี Logistics (Q16) และอนุมัติ / ลบบัญชีที่ค้างรออนุมัติ

ข้อมูลที่รอคลัง
10. DMH-Z5350BT02/XNCS: 72 vs 96 pcs และ pallet_h (ตรวจ sibling XNRC ด้วย)
11. น้ำหนักของแถว placeholder 99 (ตรวจใหม่ 21/12: ค่า 99 ในช่องขนาด 35 แถว) และ 96 แถวที่ไม่มีน้ำหนัก
12. ~~Q15~~ ปิดแล้ว (Pallet 110 × 110 × 13 cm) · ถ้าสะดวก วัดยืนยัน 1 Pallet เต็มของกลุ่ม Pallet H 122 cm

## ข้อมูล Part Master ที่น่าสงสัย (รอผู้ใช้อนุญาตก่อนแก้)
- NVF-0239ZS09/XNJP: pallet_h = 92.7 cm น่าจะผิด (ควร ≈ 120 เหมือน ZS0A)

## ข้อจำกัดที่รู้แล้ว
- ลด Pallet ของ Order 9 ธ.ค. (Plan Qty) เหลือ 41 ใบ แต่ยังใช้ 21 ตำแหน่ง (40HC มี 20) — เหลือ 20 ตำแหน่งได้เมื่อ Pallet ≤ 40 ใบ
- กล่อง 57×48 cm ไม่ลงช่องกลาง Pinwheel ของกล่อง 68.8×40.2 cm และไม่ลงชั้นเดียวกับ 3 ใบของมัน (ตรวจเรขาคณิตแล้ว)

## ขั้นต่อไปที่เสนอ
1. Ctrl+Shift+R → "↻ Recalculate from Master" (v3.76 merge แล้ว)
2. Phase 2 · v3.77 `etd` จริง + `calcVersion`
3. สร้างบัญชี Logistics
4. ตั้งรายงานประจำสัปดาห์ (scheduled task) — รอผู้ใช้กำหนดวัน/เวลา
