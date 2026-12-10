# CLC – Container Loading Calculator (Pioneer Manufacturing)

กฎการทำงานของ AI ในโปรเจกต์นี้ — อ่านไฟล์นี้และ `STATUS.md` ก่อนเริ่มงานทุก session

## ระบบ
- Web app: https://ptm-warehouse.github.io/CLC-WH-Loading-Calculator/ (GitHub Pages)
- Repo: `ptm-warehouse/CLC-WH-Loading-Calculator`
- Supabase project "CLC Warehouse": `takwoycaniiaesepbmss` (Postgres / Auth / Realtime / RLS, Edge Functions TS)
- Front end: Vanilla JS ไฟล์เดียว `index.html` + Service Worker (`sw.js`, PWA)
- Test: jsdom, `npm test` = รัน `node tests/*.test.js` ต่อกัน (รันทีละไฟล์ได้; `palletpattern` speed test รันแยก)

## กฎที่ห้ามละเมิด
1. ทุกการแก้แอป = **เวอร์ชันใหม่** (ถัดจากเวอร์ชันล่าสุดใน `package.json`) บน **branch ของตัวเอง**
   - อัปเดต `package.json` (version + เพิ่มเทสต์ใน script `test`), `sw.js` (`VERSION`), `README.md` (หัวข้อเวอร์ชัน)
   - งานเอกสารล้วน (ไม่แตะแอป) ไม่ต้องขึ้นเวอร์ชัน
2. รัน `npm test` ก่อนเปิด PR ทุกครั้ง
3. เปิด **PR ใหม่ทุกครั้ง** เข้า `main` โดยตรง (ห้ามอิง branch ของ PR อื่น — เคยพลาดมาแล้วที่ PR #54)
4. **ห้าม merge เอง** ผู้ใช้เป็นคน merge
5. **ห้ามแก้ Part Master ใน production** โดยไม่ได้รับอนุญาตชัดเจนจากผู้ใช้ (อ่านได้ แก้ไม่ได้)
6. ระบบภาษา EN / JA ถูกลบแล้ว (v3.41) — ข้อความบนหน้าจอเป็น Standard (ไทย + ศัพท์อังกฤษ) อย่างเดียว ไม่ต้องเพิ่มแถวแปล
7. Commit และ PR ลงท้ายด้วยบรรทัด attribution ตามที่ระบบกำหนดใน session นั้น

## วิธีรายงานผู้ใช้
- รายงานเป็น **ภาษาไทย** สั้น ตรงประเด็น: ทำอะไร ผลเป็นตัวเลข ข้อจำกัด/ผลกระทบ
- หลัง merge เตือนให้กด **Ctrl+Shift+R** แล้วกด "↻ Recalculate from Master"
- ถ้าวินิจฉัยพลาดหรือทดลองแล้วไม่ได้ผล ให้บอกตรง ๆ และบอกว่าถอดอะไรออก

## แนวทางงาน Logic จัดวาง (Mix / Pinwheel / Pallet เศษ)
- กฎ Pallet: 110×110 cm, ฐาน 13 cm (`MIX_BASE_H`), เป้า 125±5, สูงสุด 130 (`MIX_MAX_H`), ยื่นได้ ≤6 cm (`MIX_OVER`), ตู้ 40HC พื้น 20 ตำแหน่ง
- ก่อนบอกว่า "ดีขึ้น" ต้องวัด **ก่อน/หลัง** กับ Order จริงของผู้ใช้ (Slip, ภาพหน้าจอ) และ Order สุ่มอย่างน้อย 40 ชุดว่าไม่มีชุดที่แย่ลงหรือ Pallet เกิน 130 cm และยอดทุก Model ต้องครบ
- ต้องการแยก Model ชัดเจนให้ใช้ Manual Pallet (ไม่มีสวิตช์ในระบบ)
- ฟังก์ชันหลัก: `mixSizeGroups`, `regroupAutoMix`, `mixPackGroup`, `mixSplitPallets`, `autoSplitMixGroups`, `planStacking`, `autoStackOnOverflow`, `fillRemainderOnOverflow`

## เมื่อมีข้อมูลน่าสงสัยใน Part Master
รายงานให้ผู้ใช้ตัดสินใจ อย่าแก้เอง (ดู `STATUS.md` รายการข้อมูลที่รอคลัง)
