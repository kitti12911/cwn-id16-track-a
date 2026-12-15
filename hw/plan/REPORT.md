# REPORT · BloodCount (ข้อ 9) · แผนเทียบของจริง

**run:** `id16a-20261215-170049` (รันครั้งแรก 17:00 · resume 2 ครั้ง หลังแก้ blocks.json) · โฟลเดอร์ run ที่คัดลอกมา: [`hw/agent-team/`](../agent-team/) (`board.md` · `state.json` · `ledger.jsonl` · คำตอบดิบ `out/` `msgs/`)

## 1. ตารางบล็อก (แผน vs จริง)

| บล็อก | สกิล | บัญชีแผน | บัญชีจริง | นาทีแผน | นาทีจริง | tokens (ไม่รวม cache read) | input · output | ครั้งที่รัน | รอบ (`review`) | ประวัติ | สถานะ | ไฟล์ผล |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B01 | `cyolo` | cyolo1 | cyolo1 | 7.5 | 0.8 | 15,886 | 135,454 · 1,441 | 1 | 1 รอบ | — | ok | `SKELETON.md` |
| B02 | `review` | yolo2, cyolo1 | cyolo1, yolo1 | 1.7 | 15.1 | 379,902 | 5,803,646 · 49,114 | 2 | 2 รอบ + 1 รอบ | ครั้ง 1: not_approved | ok | `ADAPTER-09-CHECK.md` |
| B03 | `yolo` | yolo1 | yolo2 | 6.9 | 1.1 | 41,520 | 370,271 · 5,577 | 1 | 1 รอบ | — | ok | `BUGMODE.md` |
| B04 | `cyolo` | cyolo1 | cyolo1 | 18.7 | 1.6 | 37,166 | 326,646 · 4,176 | 1 | 1 รอบ | — | ok | `tests/e2e/FIXTURES.md` |
| B05 | `yolo` | yolo1 | yolo2 | 13.8 | 3.8 | 72,210 | 977,367 · 8,909 | 1 | 1 รอบ | ครั้ง 1: รอบล็อกก่อนหน้า (blocked) | ok | `tests/e2e/min.spec.ts` |
| B06 | `yolo` | yolo2 | yolo1, yolo2 | 13.8 | 15.7 | 54,332 | 446,914 · 3,329 | 2 | 1 รอบ | ครั้ง 1: timeout | ok | `tests/e2e/rules.spec.ts` |
| B07 | `debate` | yolo1, cyolo1, yolo2 | cyolo1, yolo1, yolo2 | 9.0 | 4.4 | 159,240 | 943,428 · 22,010 | 1 | 1 รอบ (2 คำตอบ + ผู้ตัดสิน) | — | ok | `decisions/train-settings.md` |
| B08 | `yolo` | yolo1 | yolo1, yolo2 | 6.9 | 8.7 | 132,231 | 1,997,589 · 24,178 | 2 | 1 รอบ | ครั้ง 1: error | ok | `ai/box/RUNBOOK-16a.md` |
| B09 | `cyolo` | cyolo1 | cyolo1 | 18.7 | 1.7 | 39,300 | 538,235 · 2,958 | 1 | 1 รอบ | — | ok | `SERVING-CHECK.md` |
| B10 | `cyolo` | cyolo1 | cyolo1 | 7.5 | 0.7 | 20,258 | 161,373 · 1,539 | 1 | 1 รอบ | — | ok | `README.md` |
| B11 | `review` | yolo1, cyolo1 | cyolo1, yolo1 | 0.8 | 16.7 | 494,486 | 7,594,849 · 85,864 | 2 | 2 รอบ + 1 รอบ | ครั้ง 1: blocked; ครั้ง 2: not_approved | ok | `SECURITY-CHECK.md` |
| B12 | `yolo` | yolo2 | yolo2 | 13.8 | 36.1 | 108,796 | 3,221,420 · 19,472 | 1 | 1 รอบ | ครั้ง 1–2: รอบล็อกก่อนหน้า (blocked) | ok | `TEST.md` |

- **นาทีจริง** = เวลาที่ agent ทำงานจริงรวมทุกครั้ง (ผลรวม `duration_s` ใน `ledger.jsonl` ของบล็อกนั้น · บล็อก `review` รวมเวลาผู้ทำและผู้ตรวจ) · ไม่รวมเวลารอคิว
- **ครั้งที่รัน** = จำนวนครั้งที่ team.py เริ่มบล็อกนี้ (รันแรก + resume) · **รอบ** = จำนวนรอบ ทำ → ตรวจ ของแต่ละครั้ง (จาก `ledger.jsonl` · `state.json` เก็บเฉพาะครั้งล่าสุด)
- tokens รวมทุกบล็อก (ไม่รวม cache read) = **1,555,327** = ผลรวมจาก `ledger.jsonl` (26 บรรทัด)
- เวลารวม: แผน **62.8 นาที** (wall clock ตาม Gantt แผน) · agent ทำงานจริงรวม **106.2 นาที** · wall clock ตั้งแต่เริ่มถึงจบ ดู [gantt-actual.png](gantt-actual.png) · บล็อกเสร็จ **12 / 12**
- รหัสบล็อกใน `agent-team/state.json` ตรงกับ `plan/blocks.json` ทุกตัว: **ใช่** (B01–B12)

## 2. Gantt จริง

![Gantt จริง](gantt-actual.png)

![แผนเทียบจริง](compare.png)

## 3. บล็อกที่คลาดจากแผนมากที่สุด

**บล็อก:** `B12` · นาทีแผน 13.8 → นาทีจริง 36.1 (ต่าง 22.3 นาที) · 1 ครั้ง

สาเหตุ: แผนคิด B12 เป็นงาน L ทั่วไป 13.8 นาที แต่จริงคือรันทุกชุดทดสอบเต็ม: vitest 296 · pytest 271 · conformance V1–V17 (3.3 นาที) · BUG_MODE=1 ผ่าน compose override · e2e 47 TC (5.8 นาที) และ TC-BUG-1 รันทั้งชุดซ้ำด้วย BUG_MODE=1 (6.0 นาที) ทุกขั้นที่เปิดพอร์ตต้องรอล็อก `/workspace/plans/.ports.lock` ร่วมกับทีมของอีกข้อที่รัน B12 พร้อมกัน · และ B12 เริ่มได้หลัง resume ครั้งที่ 2 เท่านั้น เพราะ B11 ไม่ผ่าน review ในครั้งที่ 1–2

สิ่งที่แก้ระหว่างทาง (ทั้ง run): ครั้งที่ 1: B02 ไม่ได้ APPROVED ใน 2 รอบ (ผู้ตรวจ Codex เจอกรณีใหม่ทุกรอบ เช่น r1000) · B08 ตายโดยไม่มี output (pattern `pgrep -f` ในสคริปต์ไปตรงกับพรอมต์ของ agent เอง) · B06 timeout 900 วินาที เพราะทั้ง 2 ข้อใช้ compose project ชื่อ `app` ชนพอร์ต 3430 กัน → แก้ blocks.json: กติการ่วม (COMPOSE_PROJECT_NAME=id16a · `flock` ล็อกพอร์ต · ห้าม kill/pkill) · ตัดสินกรณี r1000 · เกณฑ์ APPROVE ที่จบได้ · timeout ยาวขึ้น · resume ครั้งที่ 1 · B11 ไม่ผ่าน 2 รอบ (K6 ไม่ fail-closed · K8 ปัดเศษ · gzip บนเครื่องเช่าก่อน recorder hash) → ตัดสิน 4 ข้อใน blocks.json · resume ครั้งที่ 2 · ทุกบล็อกผ่าน

สิ่งที่เปลี่ยนในแผนครั้งถัดไป: เพิ่มขนาด B12 เป็นงาน integrate ที่มี e2e จริง (ประมาณ 35 นาที) · ใส่ค่า k ใหม่ใน `calib.json` (yolo 0.453 · review 0.21 · cyolo 0.091 · debate 0.348) · บล็อก `review` ใส่การตัดสินกรณีขอบและเกณฑ์ APPROVE ตั้งแต่แรก · ใส่กติการ่วม (พอร์ต · compose project · ห้าม kill) ตั้งแต่แผนแรกเมื่อรันหลายทีมในเครื่องเดียว
