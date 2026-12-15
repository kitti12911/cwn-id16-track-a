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
| commit | `dev` (`GIT_COMMIT=dev` ใน `app/.env` · `build-stamp` แสดง `hw-16a-j6fpzs · mock · dev` · โฟลเดอร์นี้ไม่ใช่ git repository) |
| Test Case ที่รัน | `47` (4.1 = 21 ข้อ · 4.2 = 26 ข้อ · ไม่รวม TC-BUG-1 และ TC-GPU-1) · worker เดียว · 5.7 นาที (เริ่ม 2026-12-15T14:25:02Z) |
| ผ่าน / ไม่ผ่าน | `47` / `0` (`stats`: expected 47 · unexpected 0 · flaky 0 · skipped 0) |
| ไฟล์ผล | `test/evidence/bughunt/results.json` · `test/evidence/bughunt/run.log` (`47 passed (5.7m)`) |

เทียบกับ `BUG_MODE=0` (`test/evidence/results.json` เริ่ม 2026-12-15T13:56:12Z): 48 ข้อ ผ่าน 48 ไม่ผ่าน 0 (47 ข้อเดียวกัน +
TC-BUG-1) · ไม่มีข้อใดที่ผลต่างกันระหว่าง 2 โหมด

## 2. ข้อที่ไม่ผ่านเมื่อ `BUG_MODE=1` (ผ่านเมื่อ `BUG_MODE=0`)

| Test Case | กติกาที่สงสัย | ค่าขอบที่ผิด (ผลที่คาด → ผลจริง) | หลักฐาน |
| --- | --- | --- | --- |
| — (ไม่มี) | — | ทั้ง 47 ข้อได้ผลตามที่คาด · ไม่มีข้อความ error ใน `results.json` | `test/evidence/bughunt/` (ไม่มี GIF เพราะไม่มีข้อที่ไม่ผ่าน) |

**ข้อสังเกต (ผลนี้น่าจะไม่ได้รันกับเว็บที่เปิด `BUG_MODE=1` จริง):**

1. TC-BUG-1 ใน `test/evidence/results.json` (รอบ `BUG_MODE=0` · เริ่ม 14:01:58Z) สลับ web เป็น `BUG_MODE=1` ด้วย compose
   override แล้วรันชุดเดียวกัน 47 ข้อ ได้ **44 ผ่าน · 3 ไม่ผ่าน** · `rules failing: G3 G4 G6 (3)`:
   - `TC-G3-2` (G3): ชุดด่วน 6 ภาพ คาด `submit-error` แถวเพิ่ม 0 → จริง `urgent 6 accepted (HTTP 200)`
   - `TC-G4-1` (G4): คาดไม่มีด่วนติดกันเกิน 4 ขณะมีปกติรอ ลำดับตาม TEST-DATA → จริง `U/N by data-seq` (ลำดับด่วน/ปกติตาม
     `data-seq` ไม่ตรง)
   - `TC-G6-1` (G6): P + n = 201 คาด HTTP 429 `Retry-After: 60` → จริง `P + n = 201 accepted (HTTP 200)`
2. ทั้ง 3 ข้อเป็นค่าขอบแบบกำหนดแน่นอน (ไม่ขึ้นกับเวลา) ถ้าเว็บเปิด `BUG_MODE=1` จริงในรอบ bughunt ก็ควรไม่ผ่านเหมือนกัน
3. `app/.env` แก้ล่าสุด 2026-12-15T13:55:58Z (ก่อนรอบ bughunt) และมี `BUG_MODE=0` · web ถูกสร้างใหม่ 14:30:50Z หลังรอบ
   bughunt จบ (14:30:44Z) · ไม่มีหลักฐานใน `bughunt/` ว่า web ตอนรันมี `BUG_MODE=1`
4. ควรรันขั้น 1–3 ใหม่ (ยืนยันด้วย `docker inspect id16a-web-1` ว่ามี `BUG_MODE=1` ก่อนรัน) แล้วแทนที่ไฟล์ใน `bughunt/`
   ตัวเลขในส่วน 1–3 ของไฟล์นี้ยึดตาม `test/evidence/bughunt/results.json` ที่มีอยู่ตอนนี้

## 3. สรุป

**จับได้ `0` ข้อจาก 3** · Test Case ที่จับได้: `ไม่มี` (ตาม `test/evidence/bughunt/results.json`: 47 ผ่าน 0 ไม่ผ่าน)

กติกาที่สงสัยว่าเสีย: ไม่มีจากรอบ bughunt · หลักฐานแยกจาก TC-BUG-1 (รอบ `BUG_MODE=0`) ชี้ G3 · G4 · G6 (TC-G3-2 ·
TC-G4-1 · TC-G6-1) ซึ่งไม่นับในส่วนนี้เพราะไม่ใช่ไฟล์ผลของ D5

## 4. เทียบกับ BUGS-SECRET.md (เปิดหลังเขียนส่วน 1–3)

| บั๊กลับ | จับได้ไหม | Test Case ที่จับ | ถ้าจับไม่ได้: สาเหตุ · Test Case ที่ควรเพิ่ม |
| --- | --- | --- | --- |
| BUG-G3 (`urgentBatchMax` 5 → 6 · ชุดด่วน 6 ภาพถูกรับ) | ไม่ได้ (รอบ bughunt: TC-G3-2 ผ่าน) | — (ข้อที่ควรจับ: TC-G3-2) | สาเหตุ: ไม่ใช่ช่องโหว่ของชุดทดสอบ แต่รอบ bughunt ไม่ได้รันกับเว็บที่เปิด `BUG_MODE=1` (ดูข้อสังเกตส่วน 2) · TC-G3-2 ตรงค่าขอบพอดีของบั๊กนี้และไม่ผ่านจริงเมื่อ TC-BUG-1 สลับเป็น `BUG_MODE=1` (`urgent 6 accepted (HTTP 200)`) · Test Case ที่ควรเพิ่ม: ไม่ต้องเพิ่มค่าขอบ ให้เพิ่มขั้นตรวจก่อนรัน D5 ว่า `docker inspect id16a-web-1` มี `BUG_MODE=1` แล้วรันขั้น 1–3 ใหม่ |
| BUG-G4 (`urgentRunMax` 4 → 5 · ด่วนติดกัน 5 ขณะมีปกติรอ) | ไม่ได้ (รอบ bughunt: TC-G4-1 ผ่าน) | — (ข้อที่ควรจับ: TC-G4-1) | สาเหตุ: ไม่ใช่ช่องโหว่ของชุดทดสอบ แต่รอบ bughunt ไม่ได้รันกับเว็บที่เปิด `BUG_MODE=1` (ดูข้อสังเกตส่วน 2) · TC-G4-1 ตรงค่าขอบพอดีของบั๊กนี้และไม่ผ่านจริงเมื่อ TC-BUG-1 สลับเป็น `BUG_MODE=1` (`U/N by data-seq`) · Test Case ที่ควรเพิ่ม: ไม่ต้องเพิ่มค่าขอบ ให้เพิ่มขั้นตรวจก่อนรัน D5 ว่า `docker inspect id16a-web-1` มี `BUG_MODE=1` แล้วรันขั้น 1–3 ใหม่ · ถ้าจะเสริม: ข้อความ error ของ TC-G4-1 ควรพิมพ์ลำดับ U/N จริงตาม `data-seq` (เช่น `UUUUUN…`) เพื่อชี้ค่าขอบได้ทันที |
| BUG-G6 (`queueCapAccept` 200 → 201 · P + n = 201 ถูกรับ) | ไม่ได้ (รอบ bughunt: TC-G6-1 ผ่าน) | — (ข้อที่ควรจับ: TC-G6-1) | สาเหตุ: ไม่ใช่ช่องโหว่ของชุดทดสอบ แต่รอบ bughunt ไม่ได้รันกับเว็บที่เปิด `BUG_MODE=1` (ดูข้อสังเกตส่วน 2) · TC-G6-1 ตรงค่าขอบพอดีของบั๊กนี้และไม่ผ่านจริงเมื่อ TC-BUG-1 สลับเป็น `BUG_MODE=1` (`P + n = 201 accepted (HTTP 200)`) · Test Case ที่ควรเพิ่ม: ไม่ต้องเพิ่มค่าขอบ ให้เพิ่มขั้นตรวจก่อนรัน D5 ว่า `docker inspect id16a-web-1` มี `BUG_MODE=1` แล้วรันขั้น 1–3 ใหม่ |

สรุปการเทียบ: กติกาที่ BUGS-SECRET เลือก (G3 · G4 · G6) และ Test Case ที่ควรจับ (TC-G3-2 · TC-G4-1 · TC-G6-1) ตรงกับ 3
ข้อที่ TC-BUG-1 ใน `test/evidence/results.json` จับได้ทุกข้อ (`rules failing: G3 G4 G6 (3)`) · แต่ไฟล์ผลของ D5
`test/evidence/bughunt/results.json` มี 47 ผ่าน 0 ไม่ผ่าน จึงนับว่าจับได้ 0 จาก 3 จนกว่าจะรันรอบ bughunt ใหม่กับเว็บที่เปิด
`BUG_MODE=1` จริง

caught 0/3: none
