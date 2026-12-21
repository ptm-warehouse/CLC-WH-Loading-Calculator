# 00 · INDEX · Audit ระบบ CLC – Container Loading Calculator

| รายการ | ค่า |
|---|---|
| เวอร์ชันที่ตรวจ | 3.75.0 · branch `main` · commit `a5ff282` |
| วันที่ | 21/12/2026 |
| ขอบเขต | โค้ดทั้ง repo (อ่านอย่างเดียว) + สถิติข้อมูลจริงจาก Supabase แบบนับจำนวน + Supabase Advisors |
| ฉบับ | **ฉบับรวม (Merged) กับผลงาน Claude Duet** (Doc + Design 20/12/2026) · ทุกข้อที่รับมาตรวจซ้ำด้วยโค้ดหรือ SQL แล้ว · รายละเอียดการเทียบใน `05_compare_duet_merge.md` |
| สิ่งที่ไม่ได้ทำ | ไม่ได้แก้ / ลบ / ย้าย / commit ไฟล์ต้นฉบับ · ไม่ได้แก้ข้อมูลใด ๆ ในฐานข้อมูล · ไม่มี secret ในรายงาน |

## 1. ไฟล์ในชุดนี้

| ไฟล์ | เนื้อหา |
|---|---|
| [01_audit_report.md](01_audit_report.md) | Executive Summary, Tech stack, จุดแข็ง, Top 5 ความเสี่ยง (ฉบับรวม พร้อมคอลัมน์ "พบโดย"), ข้อเท็จจริงการใช้งานจริง, Architecture & Data Flow, ตาราง Finding **66 ข้อ** (High 14 · Medium 30 · Low 22) ครบ 5 มิติ, Snippet แนวทางแก้, Edge case matrix |
| [02_user_guide_wi.md](02_user_guide_wi.md) | Role × Function Matrix (สิทธิ์จริง + Role ที่เสนอ), คู่มือและ WI ทุกหน้าจอ: ช่องข้อมูล กฎ ตัวอย่างคำนวณ (ปกติ / Mix ผสม Stack / เกินความจุ) ขั้นตอน Poka-Yoke Troubleshooting |
| [03_improvement_roadmap.md](03_improvement_roadmap.md) | Before vs After 6 ด้าน, แกน Workflow ใหม่จาก Duet (สถานะ Shipment เดียว, งานของฉัน, Shipment Detail, Wizard 3 ขั้น, โหลดตู้บนมือถือ), ข้อเสนอที่เข้ากับ stack จริง (Rule table, Andon, Audit trail, Print WI, Poka-Yoke, Barcode, Test suite), Roadmap 3 Phase พร้อม Impact / Effort / ไฟล์ / เหตุผล, KPI ที่เสนอ |
| [04_system_flows.md](04_system_flows.md) | Mermaid 5 ชุด (Swimlane ตามบทบาท, Navigation ตามสิทธิ์, Calculation Decision, Exception & Escalation, **Target Shipment State Machine ฉบับรวม**) พร้อม Decision Gate และจุดเสี่ยง · render ผ่านด้วย Mermaid 11 แล้ว |
| [05_compare_duet_merge.md](05_compare_duet_merge.md) | เทียบ Audit นี้กับ Claude Duet รายเกณฑ์, ตรวจข้อกล่าวอ้างของ Duet ทีละข้อ (✅ / ⚠️ / ❌ / ℹ️), แนวทางรวม (Target Operating Model 7 สถานะ + ด่านตรวจ), สิ่งที่ไม่รับเข้าชุดรวมและเหตุผล |
| [06_roadmap_setup_plan.md](06_roadmap_setup_plan.md) | แผนขั้นตอน Set up Roadmap: 6 ขั้น (ตัดสินใจ → Quick win นอกโค้ด → Phase 1-3 แบ่งเป็นเวอร์ชัน 3.76 ขึ้นไป → ติดตามผล), Gantt ประมาณการ, ข้อที่ต้องตัดสินใจก่อน, Baseline KPI, Checklist ทุกเวอร์ชัน |
| [prototype_ver2/index.html](prototype_ver2/index.html) | ต้นแบบหน้าจอ Ver2 ไฟล์เดียว (ฉบับรวมกับ Claude Duet): **งานของฉันตามบทบาท + แถบสถานะ Shipment 7 ขั้น** และ Andon Board, Loading Workspace (Timeline สถานะ, ตรวจ Part Master ราย Model, ปุ่ม Dimension OK / NG, ประวัติ `shipment_events`, ผังพื้น + ความสูง + Mix), Exception & Approval Modal + **สร้างแผนขั้น 1 (ช่องบังคับ G1)** + **หน้าโหลดตู้บนมือถือ**, Master Config & Rules + **Master Health (ตัวเลขนับจริง) + นำเข้า AS400 แบบเทียบความต่าง**, Quick Help / WI · ปุ่ม Scenario 3 แบบ · Design System อยู่ในคอมเมนต์หัวไฟล์ · ทดสอบคลิกทุกขั้นใน Chrome ที่ 390 / 1024 / 1440 / 1920 px ไม่มี error |
| [evidence/run_examples.js](evidence/run_examples.js) | สคริปต์ทำซ้ำตัวอย่างคำนวณและ edge case ด้วยเครื่องคำนวณจริง (ข้อมูล Mock) · รัน `node docs/audit/evidence/run_examples.js` จากโฟลเดอร์ repo |

## 2. สิ่งที่ตรวจในโค้ด และส่วนที่อยู่นอก repo

### 2.1 ไฟล์ / โมดูลใน repo ที่ตรวจ

| ไฟล์ / โฟลเดอร์ | ขนาด | สิ่งที่ตรวจ |
|---|---|---|
| `index.html` | 4,187 บรรทัด · 520 ฟังก์ชัน | หน้าจอ 10 หน้า, Modal 11 ตัว, เครื่องคำนวณ Pallet / Mix / Stack / Carton, Delivery workflow, เอกสารพิมพ์, สิทธิ์ฝั่งหน้าเว็บ, CSP |
| `supabase.js` | 175 บรรทัด | Login / 2FA, CRUD 6 ตาราง, RPC, Realtime, Edge Function client |
| `sw.js`, `manifest.webmanifest` | 70 + 26 บรรทัด | PWA cache, notification click |
| `supabase/migrations/*.sql` | 6 ชุด + rollback | RLS, permission keys, `clc_can`, `plan_delivery_update`, 2FA aal2 |
| `supabase/functions/photos`, `supabase/functions/users` | 4 ไฟล์ | สิทธิ์, ขนาดไฟล์, presigned URL, สร้างผู้ใช้ |
| `supabase/tests/*.sql` | 3 ไฟล์ | เทสต์สิทธิ์ฝั่งฐานข้อมูล |
| `tests/*.test.js` | 70 ไฟล์ | ความครอบคลุมของเทสต์ (เช่น `security.test.js`, `cartonauto.test.js`, `weight358.test.js`) |
| `.github/workflows/test.yml` | 24 บรรทัด | CI รันทุก PR และทุก push เข้า main |
| `README.md`, `README.txt`, `STATUS.md`, `CLAUDE.md`, `docs/SECURITY.md`, `docs/OFFICIAL_URL.md` | — | กฎธุรกิจที่ยืนยันแล้ว ประวัติเวอร์ชัน สถานะ |

### 2.2 ส่วนที่ไม่พบใน repo (อ่านจากแหล่งอื่น หรือเป็นข้อสันนิษฐาน)

| ส่วน | สถานะ | วิธีที่ใช้ในการ Audit |
|---|---|---|
| DDL ของ `part_master`, `shipment_plans`, `destination_ports`, `shipment_options` | **ไม่พบใน repo** | อ่านคอลัมน์จาก `information_schema` แบบอ่านอย่างเดียว (DS-06) |
| ข้อมูลจริงใน Part Master / แผน / ผู้ใช้ | ไม่อยู่ใน repo (ถูกต้องแล้ว) | นับจำนวนอย่างเดียว ไม่คัดลอกข้อมูล |
| การตั้งค่า Supabase Auth (sign-up, leaked password, redirect URL) | **ไม่พบใน repo** | Supabase Security Advisor |
| Secret ของ Edge Function (R2 key, `ALLOWED_ORIGINS`) และ Cloudflare R2 | **ไม่พบใน repo** (ถูกต้องแล้ว) | อ้างชื่อตัวแปรจาก `photos/index.ts:3` และ `docs/SECURITY.md` เท่านั้น |
| GitHub branch protection / Pages | **ไม่พบใน repo** | ไม่ได้ตรวจ |
| AS400 (T21) | มีแค่ตัวอย่าง `tests/fixtures/as400_t21_sample.xlsx` | อ่าน mapping คอลัมน์จาก `index.html` (`AS400_COLS`) |
| ผลงาน Claude Duet (Doc + Design artifact) | **ไม่พบใน repo** (อยู่ใน artifact ของผู้ใช้) | อ่านแบบอ่านอย่างเดียว · ตัวเลขทุกตัวตรวจซ้ำด้วย SQL / โค้ด · ไม่คัดลอกชื่อลูกค้าหรือรหัสสินค้าจริงที่อยู่ในงานนั้น |
| อีเมลรายงานตรวจ Part Master 10 ธ.ค. ที่ Duet อ้าง | **ไม่พบใน repo** | ไม่ได้อ่าน · ใช้ตัวเลขที่นับเองจากฐานข้อมูลแทน (DS-10) |
| Forwarder (อีเมล) | อยู่นอกระบบ | อ่านจากคอมเมนต์ `index.html:2316-2321` |
| วิธีโหลดหน้างานจริง (ซ้อนในตู้ / นอกตู้, สินค้าห้ามซ้อน, payload ที่ใช้จริง) | **ไม่พบใน repo** | แยกเป็น "ข้อสันนิษฐานเพื่อการออกแบบ" และคำถามในหัวข้อ 4 |

## 3. Top 3 สิ่งที่ควรแก้ก่อน

1. **กันข้อมูล Part Master ไม่ครบ / ไม่สอดคล้อง** (BL-03, BL-04, DS-02, DS-10) · ตอนนี้ระบบรับ Model ที่ข้อมูลเป็น 0 ได้ (ฐานข้อมูลจริงมี 96 Model) ได้ Pallet สูง 0 cm หนัก 7 kg และ Save ได้ · Pallet H ไม่ลงตัวกับจำนวนชั้นกล่อง 1,566 จาก 4,364 แถวที่ตรวจได้ (ที่มา: Duet ตรวจซ้ำแล้ว) · ช่อง Net Weight/Pallet ถ้ากรอกตามชื่อจะทำให้ Net พุ่งเป็นหลักหมื่น kg · ด่านตรวจในหน้าเว็บทำได้เลย ส่วนการแก้ข้อมูลจริงต้องได้รับอนุญาต
2. **สถานะ Shipment เดียว + ช่องบังคับก่อน Save** (WF-15, WF-14) · งาน 1 Shipment กระจาย 5 หน้า ไม่มีใครรู้ว่ารอใคร และ 3 จาก 19 แผนบันทึกโดยไม่มีปลายทาง (ที่มา: Duet) · เริ่มจากบังคับช่องจำเป็นก่อน (Effort ต่ำ) แล้วค่อยทำสถานะ 7 ขั้นตาม `04_system_flows.md` หัวข้อ 5
3. **ทำให้น้ำหนักบนเอกสารถูกต้อง** (BL-01, BL-02) · โหมด Pallet ไม่ตรวจ payload ตู้ และ Tare นับ Stack = Y เป็น 1 Skid ทำให้สินค้าชุดเดียวกันได้ Gross ต่างกัน 77 kg (9,313.3 กับ 9,390.3 kg) ตามวิธีซ้อน

**ทำได้ทันทีนอกโค้ด (ไม่ต้องรอ Phase):** เพิกถอน token Cloudflare ที่หลุด (DS-13, `STATUS.md:27`) และเปิด Leaked password protection / ปิดการสมัครเอง (DS-03) · ถัดจาก Top 3: ทำให้ข้อมูลแผนตรวจสอบย้อนหลังได้ (WF-13, WF-01, WF-02, DS-01)

## 4. คำถามปลายเปิดเพื่อยืนยันกฎธุรกิจ

| # | คำถาม | เกี่ยวกับ | ทำไมต้องถาม |
|---|---|---|---|
| Q1 | Stack = Y 1 แถว (2 Skid ซ้อนกัน) ต้องนับ Tare 14 kg และ Physical Pallet 2 ใช่หรือไม่ · เอกสารส่งออกใช้จำนวนอะไร | BL-02 | โค้ดนับ 1 ขัดกับกฎ "7 kg ต่อ Physical Pallet" ใน `README.txt` |
| Q2 | ช่อง Net Weight/Pallet ใน Part Master (AS400 `Q41NTWTP`) คือน้ำหนักต่อชิ้นจริงหรือไม่ · จะเปลี่ยนชื่อช่องหรือแปลงข้อมูล | BL-04 | 21 Model ค่าไม่เท่า Net/PC และป้ายบนจอชวนกรอกผิด |
| Q3 | มีสินค้าที่ห้ามซ้อน หรือรับน้ำหนักด้านบนได้จำกัดหรือไม่ · อนุญาตให้เพิ่มคอลัมน์ใน `part_master` หรือไม่ | BL-05 | ระบบตั้ง Stack = Y และจับคู่ซ้อนให้อัตโนมัติโดยไม่รู้ข้อนี้ |
| Q4 | หน้างานซ้อน Pallet 2 ชั้น "ในตู้" หรือ "นอกตู้แล้วยกเข้า" · ต้องเผื่อระยะเหนือ Pallet กี่ cm | BL-06 | Pallet คู่สูงได้ถึง 269 cm แต่ประตู 40HC 259.7 cm |
| Q5 | CBM ของ Mix Pallet ควรใช้ปริมาตร Pallet ใบที่ใหญ่สุด (ปัจจุบัน) หรือความสูงจริงของ Mix | BL-11 | `README.txt` ระบุว่าเป็นกฎชั่วคราว |
| Q6 | KPI On time เทียบแผนเดิม (ปัจจุบัน) อย่างเดียว หรือเพิ่ม KPI เทียบวันหลัง Slide ที่ลูกค้าตกลง | WF / KPI | แผนที่ Slide แล้วส่งตรงวันใหม่ยังนับ Delay |
| Q7 | Dimension NG ต้องมีการตรวจรอบสองก่อน Approve หรือไม่ · ใครเป็นผู้อนุมัติ | WF-07 | ตอนนี้ NG แล้ว Approve ได้ทันที |
| Q8 | ใครอนุมัติ Cancel / Re-open / Slide ได้ และใช้รหัสเหตุผลชุดใด | WF-01, WF-03, WF-04 | ตอนนี้สิทธิ์เดียวทำได้ทุกอย่างและเหตุผลไม่บังคับ |
| Q9 | Payload ที่ใช้ตรวจ: ค่ามาตรฐาน 28,600 kg (40HC) หรือป้ายตู้จริง · ต้องรวมข้อจำกัดน้ำหนักบนถนนหรือไม่ | BL-01 | กำหนดเกณฑ์ Block |
| Q10 | Actual Qty ต่างจาก Plan เกินกี่ % ต้องขอเหตุผล | BL-09 | กำหนด tolerance |
| Q11 | ลูกค้ากลุ่มใดบังคับรูป 5 ช่องก่อนปิดงาน | WF-05 | ตอนนี้ติ๊กแล้วยังปิดงานได้ |
| Q12 | 45HC: ปิดใช้ หรือลบออกจากรายการ (**ผู้ใช้แจ้งแล้ว: มีแค่ตู้ 20 และ 40 → เอาออกใน v3.76**) | BL-12 | หน้างานมีแค่ 20' และ 40' |
| Q13 | ตาราง `part_master_backup_20261203` และ `part_master_hbackup_20261203` ยังต้องเก็บหรือไม่ | DS-07 | ข้อมูลสำรองค้างใน schema public |
| Q14 | เพิกถอน token Cloudflare ที่หลุดแล้วหรือยัง | DS-13 | `STATUS.md:27` ยังเป็นรายการรอทำ · ตรวจจากโค้ดไม่ได้ |
| Q15 | Pallet H ใน Part Master รวมฐาน Pallet 13 cm แล้วหรือไม่ | DS-10 | **ปิดแล้ว 21/12/2026** · ผู้ใช้ยืนยันว่า Pallet มาตรฐาน 110 × 110 × 13 cm · ข้อมูลจริงบอกว่าค่า Pallet H ใน Master มีทั้ง 2 แบบ: Model ที่ใช้ในแผนจริง 49 Model เป็นแบบรวมฐานแล้ว 41 · แบบความสูงกล่องล้วน 5 · ไม่ลงตัวทั้งสองแบบ 3 · เครื่องคำนวณแยกให้อัตโนมัติอยู่แล้ว (`pmBaseMissing()` บวก 13 cm ให้แบบกล่องล้วน) จึง **ไม่ต้องแก้โค้ด (ยกเลิก v3.80)** · เหลือให้คลังตรวจ 3 Model ที่ไม่ลงตัวทั้งสองแบบ (AVH-SZ600ZS/XNJP, SDV-0019ZSS1/XNRB, SDV-1349ZS/XNRB) และ 706 แถวทั้ง Master ผ่านหน้า Master Health (v3.88) · **แก้ Part Master แล้ว 21/12/2026 ตามคำสั่งผู้ใช้:** 83 แถวที่ Pallet H เป็นความสูงกล่องล้วน (ตามกฎ `pmBaseMissing()`) บวก 13 cm และปรับ Pallet CBM ตาม (81 แถว) · สำรองค่าเดิมใน `part_master_hbackup_20261221` · สคริปต์ + rollback `supabase/data/20261221_pallet_h_add_base*.sql` · ผลคำนวณ 19 แผนจริงไม่เปลี่ยน · ไม่แก้ 10 แถวที่ Pallet H = Carton H (ค่า 99 / 670) |
| Q16 | รับโมเดลสถานะ Shipment กี่ขั้น · ใครเป็น Logistics ในระบบ | WF-15 | **ปิดแล้ว 21/12/2026: 5 ขั้น + Cancel** (`04_system_flows.md` หัวข้อ 5) · ต้องสร้างบัญชี Logistics ก่อน v3.85 |

## 5. วิธีตรวจสอบความถูกต้องของชุดเอกสารนี้

- ทุกการอ้าง `ไฟล์:บรรทัด` ใช้ commit `a5ff282` ถ้า `index.html` เปลี่ยน เลขบรรทัดจะเลื่อน ให้ค้นด้วยชื่อฟังก์ชันที่ระบุคู่กัน
- ตัวเลขตัวอย่างทั้งหมดทำซ้ำได้ด้วย `evidence/run_examples.js`
- Mermaid ทั้ง 6 แผนภาพ (1 ใน 01 และ 5 ใน 04) render ผ่าน Mermaid 11 ใน Chrome
- ตัวเลขทุกตัวที่รับมาจาก Claude Duet ตรวจซ้ำด้วย SQL แบบนับจำนวน (21/12/2026) หรือโค้ดแล้ว ตัวที่ทำซ้ำไม่ได้ระบุไว้ใน `05_compare_duet_merge.md` หัวข้อ 3 และไม่ได้ใช้ในชุดรวม
- Prototype ทดสอบคลิกทุกหน้า ทุก Scenario ทุก Modal ใน Chrome ไม่มี console error
