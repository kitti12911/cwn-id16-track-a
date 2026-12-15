# Bug Hunt · `BUG_MODE=1` (ขั้น D5)

**ขั้นตอน:** ผู้รัน (บัญชี `yolo2 (Claude Code CLI)`) ไม่เปิด `docs/BUGS-SECRET.md` ก่อนเขียนผลส่วน 1–3 ของไฟล์นี้

1. ใน `hw/app/.env` ตั้ง `BUG_MODE=1` แล้ว `docker compose up -d --build web`
2. รัน Test Case ทั้งหมดของ [TEST-PLAN.md](TEST-PLAN.md) หัวข้อ 4.1–4.2 (ยกเว้น TC-GPU-1) ด้วย `npx playwright test
   --reporter=list,json`
3. เก็บผลดิบใน `test/evidence/bughunt/`: `results.json` (Playwright JSON) · `run.log` · GIF ของข้อที่ไม่ผ่าน
4. คืน `BUG_MODE=0` แล้วรันซ้ำเพื่อยืนยันว่าข้อเดิมกลับมาผ่าน

## 1. ผลรัน

| เรื่อง | ค่า |
| --- | --- |
| commit | `80080d8` (โค้ดใน `hw/app/` ไม่มีการแก้ค้างหลัง commit นี้) |
| Test Case ที่รัน | 47 (หัวข้อ 4.1–4.2 ทั้งหมด ยกเว้น TC-BUG-1 และ TC-GPU-1) · รันเมื่อ 2026-12-15T14:43:59Z · 344.4 วินาที |
| ผ่าน / ไม่ผ่าน | 44 / 3 (`stats`: expected 44 · unexpected 3 · flaky 0 · skipped 0) |
| ไฟล์ผล | `test/evidence/bughunt/results.json` · `test/evidence/bughunt/run.log` |
| เทียบ `BUG_MODE=0` | `test/evidence/results.json`: 48 Test Case (47 ข้อเดียวกัน + TC-BUG-1) ผ่าน 48 / ไม่ผ่าน 0 · รันเมื่อ 2026-12-15T13:56:12Z (รันก่อนรอบ `BUG_MODE=1` ไม่ใช่รอบรันซ้ำหลังคืนค่า) |

## 2. ข้อที่ไม่ผ่านเมื่อ `BUG_MODE=1` (ผ่านเมื่อ `BUG_MODE=0`)

| Test Case | กติกาที่สงสัย | ค่าขอบที่ผิด (ผลที่คาด → ผลจริง) | หลักฐาน |
| --- | --- | --- | --- |
| TC-G3-2 | G3 ชุดด่วนไม่เกิน 5 รายการ | ชุดด่วน 6 ภาพ: คาดปฏิเสธทั้งชุด (`submit-error` · แถวเพิ่ม 0) → จริง **รับ (HTTP 200)** (`urgent 6 accepted (HTTP 200)` · Expected `false` Received `true`) · ส่วน TC-G3-1 (ด่วน 5 → รับ) ยังผ่าน แสดงว่าเพดานชุดด่วนถูกขยับขึ้นเกิน 5 | `test/evidence/bughunt/run.log` บรรทัด 33 · 53–78 · `results.json` |
| TC-G4-1 | G4 ด่วนติดกันไม่เกิน 4 ขณะมีปกติรอ | ลำดับ U/N ตาม `data-seq` 1–20: คาด `UUUUNUUUUNUUNNNNNNNN` → จริง **`UUUUUNUUUUUNNNNNNNNN`** คือหยิบด่วนติดกัน 5 รายการก่อนปกติ ทั้งที่มีปกติรอ (ด่วนติดกัน 4 แล้วถัดไปยังเป็นด่วน) · TC-G4-2 (ไม่มีปกติรอ → ด่วนติดกันได้) ยังผ่าน | `test/evidence/bughunt/run.log` บรรทัด 34 · 85–110 · `results.json` |
| TC-G6-1 | G6 เพดาน P + n ≤ 200 → เกินตอบ 429 | P + n = 199 → รับ และ 200 → รับ (ผ่านตามคาด) · **P + n = 201**: คาด HTTP 429 `Retry-After: 60` → จริง **รับ (HTTP 200)** (`P + n = 201 accepted (HTTP 200)` · Expected `false` Received `true`) แสดงว่าเส้นเพดานเลื่อนเกิน 200 อย่างน้อย 1 · TC-G6-2 (คิวเต็ม P = 200: ด่วน 5 ยังรับ · ปกติ 9 คือ P + n = 209 → 429 `Retry-After: 120`) ยังผ่าน | `test/evidence/bughunt/run.log` บรรทัด 38 · 117–142 · `results.json` |

ทั้ง 3 ข้อผ่านใน `test/evidence/results.json` (`BUG_MODE=0`) · Test Case อื่นอีก 44 ข้อผ่านทั้งสองโหมด (R1–R4 · G1 · G2 · G5 · G7–G12 ·
LB · FO · SYS · AUTH · UI ไม่พบความต่าง) · ภาพหน้าจอตอนล้มอยู่ที่ `test-results/…/test-failed-1.png` ตามที่ `run.log` อ้าง
แต่ไม่ได้คัดลอกเข้า `test/evidence/bughunt/` และไม่มี GIF ของข้อที่ไม่ผ่านในโฟลเดอร์นี้

## 3. สรุป

**จับได้ 3 ข้อจาก 3** · Test Case ที่จับได้: `TC-G3-2` (G3) · `TC-G4-1` (G4) · `TC-G6-1` (G6)

กติกาที่ไม่ผ่านใน `BUG_MODE=1` คือ G3 · G4 · G6 (3 กติกาในกลุ่ม R1–R4 · G3–G6) ซึ่งตรงกับเกณฑ์ TC-BUG-1 (ไม่ผ่าน ≥ 3 กติกา) ·
กติกา R1–R4 และ G5 ไม่พบความผิด

## 4. เทียบกับ BUGS-SECRET.md (เปิดหลังเขียนส่วน 1–3)

| บั๊กลับ | จับได้ไหม | Test Case ที่จับ | ถ้าจับไม่ได้: สาเหตุ · Test Case ที่ควรเพิ่ม |
| --- | --- | --- | --- |
| BUG-G3 | จับได้ | TC-G3-2 | — · ผลจริงตรงกับที่ลับระบุ: `urgentBatchMax` = 6 ชุดด่วน 6 ภาพจึงได้ HTTP 200 แทน `submit-error` (TC-G3-1 ด่วน 5 → รับ ยังผ่าน) |
| BUG-G4 | จับได้ | TC-G4-1 | — · ผลจริง `UUUUUNUUUUUNNNNNNNNN` ตรงกับที่ลับระบุ (ด่วน 1–5 · ปกติ 6 · ด่วน 7–11 · ปกติ 12 …) จาก `urgentRunMax` = 5 · TC-G4-2 (ไม่มีปกติรอ) ยังผ่านตามที่ลับบอกว่าค่าข้างเคียงยังถูก |
| BUG-G6 | จับได้ | TC-G6-1 | — · ผลจริงตรงกับที่ลับระบุ: `queueCapAccept` = 201 ทำให้ P + n = 201 ได้ HTTP 200 แทน 429 `Retry-After: 60` (199 · 200 → รับ ยังผ่าน · TC-G6-2 ที่ P + n = 209 ยังผ่าน) |

ไม่มีบั๊กลับที่จับไม่ได้ จึงไม่ต้องเพิ่ม Test Case เพื่อปิดช่องโหว่ · ตัวเลขตรงกับไฟล์ผล: `BUG_MODE=1` 47 ข้อ ผ่าน 44 ไม่ผ่าน 3
(`test/evidence/bughunt/results.json`) · `BUG_MODE=0` 48 ข้อ ผ่าน 48 (`test/evidence/results.json`) · ข้อสังเกตเพิ่ม (ไม่บังคับ):
ค่าข้างเคียงด้านบนที่ลับระบุว่ายังถูก (ชุดด่วน 7 → ปฏิเสธ · P + n = 202 → 429) ยังไม่มี Test Case ตรวจโดยตรง

caught 3/3: TC-G3-2 · TC-G4-1 · TC-G6-1

## 5. ขั้น 4 · คืน `BUG_MODE=0` แล้วรันซ้ำ (ยืนยัน)

รันชุดเดียวกันทั้งหมดหลัง Bug Hunt ด้วย `BUG_MODE=0` เมื่อ 2026-12-15 15:10 UTC: ผ่าน **48** ไม่ผ่าน **0** (รวม TC-G3-2 · TC-G4-1 · TC-G6-1 ที่กลับมาผ่าน) · ผลดิบ [test/evidence/results.json](evidence/results.json) · [run.log](evidence/run.log) · รายข้อใน [TEST-REPORT.md](TEST-REPORT.md)
