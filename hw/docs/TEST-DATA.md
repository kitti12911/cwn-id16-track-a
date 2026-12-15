# Test Data · BloodCount (ข้อ 9 · แทร็ก A)

**จุดประสงค์:** ข้อมูลทดสอบที่ให้ผลแน่นอน (deterministic) ครบทุกค่าขอบของ R1–R4 · G7 · รูปแบบจำลอง และกติกากลาง G1–G12
ใช้ในโหมด `AI_MODE=mock` ทั้งตอนทดสอบปกติ และตอน Bug Hunt (`BUG_MODE=1`)
**ป้ายเครื่อง:** `hw-16a-j6fpzs` · รหัส Test Case ตรงกับ [TEST-PLAN.md](../test/TEST-PLAN.md)

---

## 1. รูปแบบชื่อไฟล์ของโหมดจำลอง

- รูปแบบ `^r(\d+)_w(\d+)_p(\d+)(?:_.*)?$` หลังตัดนามสกุล เช่น `r11_w1_p2.jpg` · ต่อท้ายได้ เช่น `r11_w1_p2_a.jpg`
- ชื่อที่ไม่ตรงรูปแบบ → ค่าตั้งต้น `r12_w1_p1` (`OK`)
- mock ตอบกรอบ `conf` 0.9 ตามจำนวนในชื่อ และกรอบ `conf` 0.15 · 0.2499 · 0.10 อีก 3 กรอบที่ต้องไม่ถูกนับ
  (`conf_threshold` 0.25) จึงทดสอบการกรองด้วย `conf_threshold` ไปพร้อมกัน
- คำพิเศษของ G5: `fail2` → HTTP 500 ใน 2 ครั้งแรก แล้วตอบปกติ · `poison` → HTTP 500 ทุกครั้ง
- ภาพทดสอบทุกไฟล์เป็น JPG จริง 640 × 480 (ขนาดเดียวกับ Dataset) สร้างด้วย `hw/app/tests/conformance/gen-fixtures.ts`
  (`PROBLEM=09`) ไฟล์อยู่ใน `fixtures-out/09/cases/` และ `fixtures-out/09/edge/` · ไม่ commit ไฟล์ 5 MB

---

## 2. ค่าขอบของ R1–R4 · G7 · รูปแบบจำลอง (ครบทุกจุดของตารางค่าขอบ 09 L180–190)

| รหัส TC | กติกา | เส้น · ตำแหน่ง | ไฟล์ | `rbc` · `wbc` · `plt` | T | สถานะที่คาด |
| --- | --- | --- | --- | --- | --- | --- |
| TC-R1-1 | R1 | `wbc` = 2 · ต่ำกว่า | `r11_w1_p1.jpg` | 11 · 1 · 1 | 13 | `OK` |
| TC-R1-2 | R1 | `wbc` = 2 · เท่ากับ / `wbc` = 3 · ต่ำกว่า | `r11_w2_p1.jpg` | 11 · 2 · 1 | 14 | `WARN` |
| TC-R1-3 | R1 | `wbc` = 2 · สูงกว่า / `wbc` = 3 · เท่ากับ | `r11_w3_p1.jpg` | 11 · 3 · 1 | 15 | `ALERT` |
| TC-R1-4 | R1 | `wbc` = 3 · สูงกว่า | `r11_w4_p1.jpg` | 11 · 4 · 1 | 16 | `ALERT` |
| TC-R2-1 | R2 | `plt` = 4 · ต่ำกว่า | `r11_w1_p3.jpg` | 11 · 1 · 3 | 15 | `OK` |
| TC-R2-2 | R2 | `plt` = 4 · เท่ากับ | `r11_w1_p4.jpg` | 11 · 1 · 4 | 16 | `WARN` |
| TC-R2-3 | R2 | `plt` = 4 · สูงกว่า | `r11_w1_p5.jpg` | 11 · 1 · 5 | 17 | `WARN` |
| TC-R3-1 | R3 | `rbc` = 5 · ต่ำกว่า | `r4_w1_p1.jpg` | 4 · 1 · 1 | 6 | `ALERT` |
| TC-R3-2 | R3 | `rbc` = 5 · เท่ากับ | `r5_w1_p1.jpg` | 5 · 1 · 1 | 7 | `WARN` |
| TC-R3-3 | R3 | `rbc` = 5 · สูงกว่า | `r6_w1_p1.jpg` | 6 · 1 · 1 | 8 | `WARN` |
| TC-R3-4 | R3 | `rbc` = 8 · ต่ำกว่า | `r7_w1_p1.jpg` | 7 · 1 · 1 | 9 | `WARN` |
| TC-R3-5 | R3 | `rbc` = 8 · เท่ากับ | `r8_w1_p1.jpg` | 8 · 1 · 1 | 10 | `OK` |
| TC-R3-6 | R3 | `rbc` = 8 · สูงกว่า | `r9_w1_p1.jpg` | 9 · 1 · 1 | 11 | `OK` |
| TC-R4-1 | R4 | T = 1 · ต่ำกว่า | `r0_w0_p0.jpg` | 0 · 0 · 0 | 0 | `INVALID` |
| TC-R4-2 | R4 | T = 1 · เท่ากับ | `r0_w1_p0.jpg` | 0 · 1 · 0 | 1 | `ALERT` (R3) |
| TC-R4-3 | R4 | T = 40 · ต่ำกว่า | `r37_w1_p1.jpg` | 37 · 1 · 1 | 39 | `OK` |
| TC-R4-4 | R4 | T = 40 · เท่ากับ | `r38_w1_p1.jpg` | 38 · 1 · 1 | 40 | `OK` |
| TC-R4-5 | R4 | T = 40 · สูงกว่า | `r39_w1_p1.jpg` | 39 · 1 · 1 | 41 | `INVALID` |
| TC-PRI-1 | G7 | R4 `INVALID` + R1 `ALERT` | `r39_w3_p0.jpg` | 39 · 3 · 0 | 42 | `INVALID` |
| TC-MOCK-1 | รูปแบบจำลอง | ชื่อไม่ตรงรูปแบบ → `r12_w1_p1` | `slide.jpg` | 12 · 1 · 1 | 13 | `OK` |

จุดเสริมที่ไม่มีรหัส TC แยก แต่อยู่ในชุด V2–V6 ของเรา (`boundaryCases` ของ `web/problems/p09.ts`):

| กติกา | ไฟล์ | สถานะที่คาด | เหตุผล |
| --- | --- | --- | --- |
| R4 · T = 1 · สูงกว่า (TC-R4-6) | `r0_w1_p1.jpg` (T 2) | `ALERT` | R3 (`rbc` < 5) |
| G7 | `r6_w3_p1.jpg` | `ALERT` | R1 `ALERT` ชนะ R3 `WARN` |
| G7 | `r6_w1_p4.jpg` | `WARN` | R2 `WARN` + R3 `WARN` |
| R2 + G7 | `r11_w3_p4.jpg` | `ALERT` | R2 "อย่างน้อย WARN" ไม่ลดระดับ `ALERT` ของ R1 |

---

## 3. ข้อมูลของกติกากลาง G1–G12

ไฟล์ปกติใช้ `r11_w1_p1_<เลข>.jpg` (`OK`) และ `r11_w2_p1_<เลข>.jpg` (`WARN`) เริ่มทุกกรณีด้วย `POST /api/test/reset`

| กติกา · TC | ข้อมูล | ผลที่คาด |
| --- | --- | --- |
| G1 · TC-G1-1 | ชุดปกติ 30 ไฟล์ `r11_w1_p1_01..30.jpg` | รับ 30 แถว ได้สถานะสุดท้ายครบภายใน 60 วินาที |
| G1 · TC-G1-2 | ชุด 31 ไฟล์ · ชุด 0 ไฟล์ (กดส่งโดยไม่เลือก) | ปฏิเสธทั้ง 2 ชุด `submit-error` แถวเพิ่ม 0 |
| G2 · TC-G2-1 | `slide_max5mb.jpg` = JPG สมบูรณ์เติมศูนย์หลัง EOI ให้ยาว 5,242,880 ไบต์พอดี | รับ ได้ `OK` |
| G2 · TC-G2-2 | (ก) `slide_over5mb.jpg` 5,242,881 ไบต์ ปนกับภาพปกติ 2 ไฟล์ (ข) ไฟล์ข้อความ `not an image` ชื่อ `r11_w1_p1_fake.jpg` ปนกับภาพปกติ | ปฏิเสธทั้งชุดทั้ง 2 กรณี แถวเพิ่ม 0 |
| G3 · TC-G3-1 | ติ๊กด่วน 5 ไฟล์ `r11_w1_p1_u1..u5.jpg` | รับ ทุกแถว `data-urgent="true"` |
| G3 · TC-G3-2 | ติ๊กด่วน 6 ไฟล์ | ปฏิเสธทั้งชุด แถวเพิ่ม 0 |
| G4 · TC-G4-1 | หยุด Dispatcher → ปกติ 10 (`_n01..n10`) → ด่วน 5 (`_u01..u05`) → ด่วน 5 (`_u06..u10`) → เปิด | `data-seq` 1–4 `u01..u04` · 5 `n01` · 6–9 `u05..u08` · 10 `n02` · 11–12 `u09..u10` · 13–20 `n03..n10` · ไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ · ด่วนทุกตัวถูกหยิบก่อนปกติตัวที่ 3 |
| G4 · TC-G4-2 | reset → หยุด → ด่วน 5 + ด่วน 5 (ไม่มีปกติ) → เปิด | `data-seq` 1–10 เป็นด่วนทั้งหมดติดกัน |
| G5 · TC-G5-1 | ชุด `r11_w1_p1_ok.jpg` · `r11_w1_p1_fail2.jpg` | `ok`: `OK` `data-attempts` 1 · `fail2`: `OK` `data-attempts` 3 |
| G5 · TC-G5-2 | ชุด `r11_w1_p1_poison.jpg` + `r11_w1_p1_a.jpg` + `r11_w1_p1_b.jpg` แล้วส่ง `poison` ซ้ำอีกชุด | `poison`: `ERROR` `data-attempts` 3 · อีก 2 ไฟล์ `OK` · ส่งซ้ำได้ เป็นรายการใหม่ |
| G6 · TC-G6-1 | หยุด → ชุดปกติ 30 × 6 + 19 (P = 199) → ชุด 1 (P + n = 200) → ชุด 1 (P + n = 201) | 199 และ 200 รับ · 201 → HTTP 429 `Retry-After: 60` `submit-error` แถวเพิ่ม 0 · `telemetry-pending` = 200 |
| G6 · TC-G6-2 | คิวปกติเต็ม 200 → ชุดด่วน 5 · และผ่าน API ชุดปกติ 9 ไฟล์ (P + n = 209) | ด่วนรับ 5 · ชุด 9 ไฟล์ได้ 429 `Retry-After: 120` |
| G8 · TC-G8-1 | ภาพ `r11_w2_p1.jpg` (`WARN`) `reviewer1` แก้เป็น `OK` ด้วยเหตุผล `123456789` (9) · `1234567890` มีช่องว่างหน้าและหลังอย่างละ 2 ตัว (10 หลังตัดช่องว่าง) · `ภาพเบลอหนัก` (11 code point: ตรวจด้วย `len()` ก่อนใช้) | 9 → `override-error` ยัง `WARN` · 10 และ 11 → `OK` · `data-original-status` = `WARN` |
| G8 · TC-G8-2 | `staff1` เปิด `/results` · เรียก `POST /api/override` ด้วย cookie ของ `staff1` | ไม่เห็น `override-open` · API ตอบ 403 |
| G9 · TC-G9-1 | U1: 7 `OK` + 3 `WARN` + 2 `INVALID` (`r0_w0_p0_x`) + 1 `ERROR` (`poison`) · U2: เฉพาะ 1 `INVALID` + 1 `ERROR` · แล้ว `reviewer1` แก้ `WARN` ของ U1 เป็น `OK` 1 ภาพ | U1 `total` 13 อัตรา 70.0 → หลังแก้ 80.0 · U2 `total` 2 อัตรา `NA` `data-alert="none"` |
| G10 · TC-G10-1 | U1: 51 `OK` + 22 `WARN` | `data-ok-rate` 69.9 · `data-alert="red"` |
| G10 · TC-G10-2 | U1: 7 `OK` + 3 `WARN` | 70.0 · `none` |
| G10 · TC-G10-3 | U1: 47 `OK` + 20 `WARN` | 70.1 · `none` |
| G11 · TC-G11-1 | ข้อมูลของ TC-G9-1 แล้วกด `report-export-csv` | บรรทัดแรก `date,unit,total,ok,warn,alert,invalid,error,ok_rate` · แถว U1 และ U2 ตรงกับ `report-row` ทุกช่อง |
| G12 · TC-G12-1 | `staff1` ส่ง 1 ภาพ · `staff2` ส่ง 1 ภาพ · ล็อกอิน 4 บัญชีแล้วเปิดทุกหน้าโดยตรง | `staff2` ไม่เห็นแถว `U1` · `staff1` เปิด `/telemetry` ไม่ได้ · `admin1` ส่งงาน แก้ผล `/report` ไม่ได้ · `reviewer1` เห็นทั้ง 2 หน่วย |

---

## 4. ระบบ การกระจายงาน และโหมด GPU

| TC | ข้อมูล | ผลที่คาด |
| --- | --- | --- |
| TC-SYS-1 | clone ใหม่ → 3 คำสั่ง → `GET /api/health` · เปิดทุกหน้า | 200 `{"status":"ok"}` ≤ 600 วินาที · `build-stamp` มี `hw-16a-j6fpzs` · `mock` · commit · เวลา UTC |
| TC-AUTH-1 | 4 บัญชีรหัส `Hw-test-pass` · `staff1` รหัส `wrong-pass` | เข้าได้ 4 บัญชี · รหัสผิดเห็น `login-error` |
| TC-UI-1 | ชุดปกติ 30 × 10 = 300 ไฟล์ (`r11_w1_p1_b<ชุด>_<เลข>.jpg`) | `/results` ของ `reviewer1` มี 300 `result-row` ในหน้าเดียว รายการล่าสุดอยู่บน · `/report` เปิดมาเป็นวันนี้ตาม Asia/Bangkok |
| TC-LB-1 | ชุดปกติ 30 ไฟล์ `r11_w1_p1_lb01..30.jpg` | `upstream-row` 2 แถว `data-count` > 0 ทั้งคู่ · `hw/app/logs/nginx_access.log` มี upstream 2 ที่อยู่ และช่องสุดท้าย `hw-16a-j6fpzs` |
| TC-FO-1 | `docker compose stop mock-ai-1` → รอ 10 วินาที → ชุด 20 ไฟล์ `r11_w1_p1_fo01..20.jpg` | ครบ 20 ไม่มี `ERROR` · `upstream-row` ของ `mock-ai-1` เป็น `down` |
| TC-BUG-1 | เปิดเว็บด้วย `BUG_MODE=1` แล้วรันชุด TC ทั้งหมด | ไม่ผ่าน ≥ 3 กติกาในกลุ่ม R1–R4 · G3–G6 (ผลอยู่ใน [BUG-HUNT.md](../test/BUG-HUNT.md)) |
| TC-GPU-1 | โหมด GPU: 10 รายการแรกของ `ORDER` จาก `hidden_eval/` ส่งผ่านเว็บ | ได้สถานะครบ 10 · ทุก `data-request-id` พบใน `results/serving/nginx_access.log` · มี upstream ทั้งกลุ่ม `81xx` และ `82xx` |

## 5. ข้อมูลของระยะ M และ C (ไม่ใช่ Test Case ของเว็บ)

| ชุด | ที่มา | ข้อควรระวัง |
| --- | --- | --- |
| เทรน | `bccd-ouzjz` รุ่น 2 · Training Set 255 ภาพ | ยึดชื่อคลาส `RBC` · `WBC` · `Platelets` ไม่ยึดเลขคลาส |
| Validation | Validation Set 73 ภาพ | ใช้เลือก checkpoint และ `conf_threshold` เท่านั้น |
| ห้ามใช้ | Test Set 36 ภาพ | ไม่อยู่ใน `data.yaml` ที่ใช้เทรน (K6) |
| ชุดวัดผลลับ | `hidden_eval/` 100 ภาพ 640 × 480 (แจกวัน T0) | commit เฉพาะ `manifest.csv` · ส่งตามลำดับ `ORDER` จาก `j6fpzs684wbu` |
