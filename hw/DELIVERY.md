# DELIVERY · BloodCount (ข้อ 9 · แทร็ก A) · รายงานส่งมอบ

> **แม่แบบก่อน T0:** โครงและตาราง trace พร้อมแล้ว · ทุกช่อง `TBD (run)` เติมจาก [TEST-REPORT.md](test/TEST-REPORT.md)
> · `results/serving/summary.json` · `results/train/COMPARE.md` · ข้อสรุปส่งมอบต้องตรงกับ Exit Criteria ใน
> [TEST-PLAN.md](test/TEST-PLAN.md) หัวข้อ 6

**ระบบ:** BloodCount · **ป้ายเครื่อง:** `hw-16a-j6fpzs` · **commit ที่ส่งมอบ:** tag `hw-final` · **วันที่:** `TBD
(run)`

## 1. สรุปผู้บริหาร

- ทำอะไร: เว็บนับเม็ดเลือดแดง เม็ดเลือดขาว และเกล็ดเลือดจากภาพสเมียร์ คัดภาพที่ต้องดูซ้ำด้วยกติกา R1–R4
  ให้หัวหน้าห้องปฏิบัติการแก้ผลและดูรายงานรายวันแยกหน่วย
- โมเดล: YOLO11s Fine-tune บน Training Set 255 ภาพ · เทรน `TBD (run)` นาที `TBD (run)` epoch
- คุณภาพบน validation: `status_agreement` โมเดลที่เทรน `TBD (run)` · Baseline `TBD (run)` (เป้าบนชุดลับ ≥ 70.0 และดีกว่า
  Baseline ≥ 5.0 · ผู้สอนแจ้งค่าชุดลับหลังตรวจ)
- Serving: ความจุ c1 `TBD (run)` · c2 `TBD (run)` · c3 `TBD (run)` ผู้ใช้พร้อมกัน (SLO p95 ≤ 500 ms · error < 1%) ·
  Failover error ช่วง [40, 90) = `TBD (run)`
- ทดสอบ: ผ่าน `TBD (run)` / 47 Test Case · Bug Hunt จับได้ `TBD (run)` / 3
- ค่าเช่า GPU: `TBD (run)` USD ([cost.md](results/cost.md))
- **ข้อสรุป: `TBD (run)` (ส่งมอบได้ / ส่งมอบไม่ได้)** ตามหัวข้อ 5

## 2. ตาราง User Story → Requirement → Test Case → ผล

ครบทุกเรื่องที่เป็น Must (US-01 ถึง US-17) และเรื่อง Should / Could

| User Story | ระดับ | Requirement | Test Case | ผล |
| --- | --- | --- | --- | --- |
| US-01 เข้าสู่ระบบตามบทบาท | Must | FR-01 · FR-10 · G12 | TC-AUTH-1 | TBD (run) |
| US-02 ส่งภาพเป็นชุด 1–30 | Must | FR-02 · FR-03 · G1 | TC-G1-1 · TC-G1-2 | TBD (run) |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | FR-02 · G2 | TC-G2-1 · TC-G2-2 | TBD (run) |
| US-04 ชุดด่วน ≤ 5 | Must | FR-02 · G3 | TC-G3-1 · TC-G3-2 | TBD (run) |
| US-05 ด่วนก่อน 4 : 1 | Must | FR-04 · G4 | TC-G4-1 · TC-G4-2 | TBD (run) |
| US-06 คิวเต็ม 429 | Must | FR-02 · FR-09 · G6 | TC-G6-1 · TC-G6-2 | TBD (run) |
| US-07 ลองซ้ำและ `ERROR` | Must | FR-04 · FR-12 · G5 | TC-G5-1 · TC-G5-2 | TBD (run) |
| US-08 จำนวนแยกชนิดและสถานะ | Must | FR-05 · FR-06 | TC-UI-1 · TC-R1-1 · TC-MOCK-1 | TBD (run) |
| US-09 เม็ดเลือดขาวมาก | Must | FR-05 · R1 | TC-R1-1 ถึง TC-R1-4 | TBD (run) |
| US-10 เกล็ดเลือดจับกลุ่ม | Must | FR-05 · R2 | TC-R2-1 ถึง TC-R2-3 | TBD (run) |
| US-11 เม็ดเลือดแดงน้อย | Must | FR-05 · R3 | TC-R3-1 ถึง TC-R3-6 | TBD (run) |
| US-12 ภาพใช้ไม่ได้ + ลำดับสถานะ | Must | FR-05 · R4 · G7 | TC-R4-1 ถึง TC-R4-5 · TC-PRI-1 | TBD (run) |
| US-13 เห็นเฉพาะหน่วยตัวเอง | Must | FR-06 · FR-10 · G12 | TC-G12-1 | TBD (run) |
| US-14 แก้ผลพร้อมเหตุผล | Must | FR-07 · G8 | TC-G8-1 · TC-G8-2 | TBD (run) |
| US-15 รายงานรายวันและสีแดง | Must | FR-08 · G9 · G10 | TC-G9-1 · TC-G10-1 · TC-G10-2 · TC-G10-3 | TBD (run) |
| US-16 CSV | Must | FR-08 · G11 | TC-G11-1 | TBD (run) |
| US-17 `/telemetry` สำหรับไอที | Must | FR-09 · FR-10 · FR-11 · G12 | TC-G12-1 · TC-LB-1 · TC-FO-1 · TC-SYS-1 | TBD (run) |
| US-18 ตอบเร็วพอ | Should | FR-14 · NFR-01 | TC-GPU-1 + `summary.json` | TBD (run) |
| US-19 แม่นกว่า Baseline | Should | NFR-02 · NFR-08 | `COMPARE.md` · `predictions.jsonl` | TBD (run) |
| US-20 ภาพและ key ไม่รั่ว | Should | NFR-05 · NFR-06 | TC-SYS-1 · ตรวจตัวเองก่อนส่ง | TBD (run) |
| US-21 GPU หยุด 1 กลุ่ม · ลบเครื่อง | Could | NFR-03 · NFR-09 | TC-FO-1 · `failover_timeline.json` · `instances_empty.txt` | TBD (run) |

## 3. ผล Serving (จาก `results/serving/summary.json`)

| แบบ | ความจุ (ผู้ใช้พร้อมกัน) | p95 `latency_ms` ที่ความจุ | throughput (req/s) | error % |
| --- | --- | --- | --- | --- |
| c1 | TBD (run) | TBD (run) | TBD (run) | TBD (run) |
| c2 | TBD (run) | TBD (run) | TBD (run) | TBD (run) |
| c3 | TBD (run) | TBD (run) | TBD (run) | TBD (run) |

Failover: `n_users` `TBD (run)` · error [0, 30) `TBD` · [30, 40) `TBD` · [40, 90) `TBD` · ผ่าน `TBD (run)` · รายละเอียด
[SERVING.md](results/serving/SERVING.md)

## 4. สิ่งที่ยังไม่ผ่านหรือยังเสี่ยง

| เรื่อง | ผลกระทบ | แผน |
| --- | --- | --- |
| TBD (run) | | |

## 5. ข้อสรุปตาม Exit Criteria

| รหัส | เกณฑ์ | ผลจริง | ผ่าน |
| --- | --- | --- | --- |
| EC-1 | Test Case ขั้นต่ำของโจทย์ 20 / 20 | TBD (run) | TBD |
| EC-2 | Test Case โหมดจำลอง ≥ 95% และไม่มี "เว็บผิด" ระดับ H | TBD (run) | TBD |
| EC-3 | ชุดตรวจ V1–V17 17 / 17 | TBD (run) | TBD |
| EC-4 | Bug Hunt 3 / 3 | TBD (run) | TBD |
| EC-5 | TC-GPU-1 10 / 10 และ `request_id` 10 / 10 | TBD (run) | TBD |
| EC-6 | GIF 49 / 49 ภายในเพดานขนาด | TBD (run) | TBD |
| EC-7 | ข้อรุนแรงสูงของ PLAN-REVIEW แก้ 100% | TBD (run) | TBD |

**ข้อสรุป:** `TBD (run)` · ส่งมอบได้เมื่อ EC-1 ถึง EC-7 ผ่านทุกข้อ ถ้ามีข้อไม่ผ่าน ให้เขียนว่า "ส่งมอบไม่ได้"
พร้อมข้อที่ไม่ผ่าน
