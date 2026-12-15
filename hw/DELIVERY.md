# DELIVERY · BloodCount (ข้อ 9 · แทร็ก A) · รายงานส่งมอบ

> เติมจากผลจริง: [TEST-REPORT.md](test/TEST-REPORT.md) · `results/serving/summary.json` · `results/train/COMPARE.md` · `results/cost.md` · ผลชุดตรวจ `test/evidence/conformance.json` · ข้อสรุปตาม Exit Criteria ใน [TEST-PLAN.md](test/TEST-PLAN.md) หัวข้อ 6

**ระบบ:** BloodCount · **ป้ายเครื่อง:** `hw-16a-j6fpzs` · **commit ที่ส่งมอบ:** tag `hw-final` · **วันที่:** 16 ธ.ค. 2569 (รันบน GPU จริง 15 ธ.ค. 2569 UTC)

## 1. สรุปผู้บริหาร

- ทำอะไร: เว็บนับเม็ดเลือดแดง เม็ดเลือดขาว และเกล็ดเลือดจากภาพสเมียร์ คัดภาพที่ต้องดูซ้ำด้วยกติกา R1–R4
  ให้หัวหน้าห้องปฏิบัติการแก้ผลและดูรายงานรายวันแยกหน่วย
- โมเดล: YOLO11s Fine-tune บน Training Set 255 ภาพ · เทรน 1.6 นาที 40 epoch (เลือก epoch 36)
- คุณภาพบน validation: `status_agreement` โมเดลที่เทรน **90.4** · Baseline 0.0 (เป้าบนชุดลับ ≥ 70.0 และดีกว่า
  Baseline ≥ 5.0 · ผู้สอนแจ้งค่าชุดลับหลังตรวจ)
- Serving: ความจุ c1 32 · c2 64 · c3 ≥ 256 (ระดับสูงสุดที่วัด) ผู้ใช้พร้อมกัน (SLO p95 ≤ 500 ms · error < 1%) ·
  Failover error ช่วง [40, 90) = 0 จาก 28982 คำขอ → **ผ่าน**
- ทดสอบ: ผ่าน 49 / 49 Test Case (48 โหมดจำลอง + TC-GPU-1 บน GPU จริง) · Bug Hunt จับได้ 3 / 3
- ค่าเช่า GPU: 0.82 USD ([cost.md](results/cost.md))
- **ข้อสรุป: ส่งมอบได้** ตามหัวข้อ 5 (EC-1 ถึง EC-7 ผ่านทุกข้อ)

## 2. ตาราง User Story → Requirement → Test Case → ผล

ครบทุกเรื่องที่เป็น Must (US-01 ถึง US-17) และเรื่อง Should / Could

| User Story | ระดับ | Requirement | Test Case | ผล |
| --- | --- | --- | --- | --- |
| US-01 เข้าสู่ระบบตามบทบาท | Must | FR-01 · FR-10 · G12 | TC-AUTH-1 | ผ่าน |
| US-02 ส่งภาพเป็นชุด 1–30 | Must | FR-02 · FR-03 · G1 | TC-G1-1 · TC-G1-2 | ผ่าน |
| US-03 ตรวจชนิดและขนาดไฟล์ | Must | FR-02 · G2 | TC-G2-1 · TC-G2-2 | ผ่าน |
| US-04 ชุดด่วน ≤ 5 | Must | FR-02 · G3 | TC-G3-1 · TC-G3-2 | ผ่าน |
| US-05 ด่วนก่อน 4 : 1 | Must | FR-04 · G4 | TC-G4-1 · TC-G4-2 | ผ่าน |
| US-06 คิวเต็ม 429 | Must | FR-02 · FR-09 · G6 | TC-G6-1 · TC-G6-2 | ผ่าน |
| US-07 ลองซ้ำและ `ERROR` | Must | FR-04 · FR-12 · G5 | TC-G5-1 · TC-G5-2 | ผ่าน |
| US-08 จำนวนแยกชนิดและสถานะ | Must | FR-05 · FR-06 | TC-UI-1 · TC-R1-1 · TC-MOCK-1 | ผ่าน |
| US-09 เม็ดเลือดขาวมาก | Must | FR-05 · R1 | TC-R1-1 ถึง TC-R1-4 | ผ่าน |
| US-10 เกล็ดเลือดจับกลุ่ม | Must | FR-05 · R2 | TC-R2-1 ถึง TC-R2-3 | ผ่าน |
| US-11 เม็ดเลือดแดงน้อย | Must | FR-05 · R3 | TC-R3-1 ถึง TC-R3-6 | ผ่าน |
| US-12 ภาพใช้ไม่ได้ + ลำดับสถานะ | Must | FR-05 · R4 · G7 | TC-R4-1 ถึง TC-R4-5 · TC-PRI-1 | ผ่าน |
| US-13 เห็นเฉพาะหน่วยตัวเอง | Must | FR-06 · FR-10 · G12 | TC-G12-1 | ผ่าน |
| US-14 แก้ผลพร้อมเหตุผล | Must | FR-07 · G8 | TC-G8-1 · TC-G8-2 | ผ่าน |
| US-15 รายงานรายวันและสีแดง | Must | FR-08 · G9 · G10 | TC-G9-1 · TC-G10-1 · TC-G10-2 · TC-G10-3 | ผ่าน |
| US-16 CSV | Must | FR-08 · G11 | TC-G11-1 | ผ่าน |
| US-17 `/telemetry` สำหรับไอที | Must | FR-09 · FR-10 · FR-11 · G12 | TC-G12-1 · TC-LB-1 · TC-FO-1 · TC-SYS-1 | ผ่าน |
| US-18 ตอบเร็วพอ | Should | FR-14 · NFR-01 | TC-GPU-1 + `summary.json` | ผ่าน · TC-GPU-1 ผ่าน · p95 ที่ความจุ c1 384 ms · c3 141 ms (SLO ≤ 500 ms) |
| US-19 แม่นกว่า Baseline | Should | NFR-02 · NFR-08 | `COMPARE.md` · `predictions.jsonl` | ผ่านบน validation · `status_agreement` 90.4 เทียบ Baseline 0.0 (ชุดลับรอผู้สอน) |
| US-20 ภาพและ key ไม่รั่ว | Should | NFR-05 · NFR-06 | TC-SYS-1 · ตรวจตัวเองก่อนส่ง | ผ่าน · TC-SYS-1 ผ่าน · ค้นหา key / token ใน repo ไม่พบ |
| US-21 GPU หยุด 1 กลุ่ม · ลบเครื่อง | Could | NFR-03 · NFR-09 | TC-FO-1 · `failover_timeline.json` · `instances_empty.txt` | ผ่าน · error [40, 90) = 0 · ลบเครื่องแล้ว (`instances_empty.txt`) |

## 3. ผล Serving (จาก `results/serving/summary.json`)

| แบบ | ความจุ (ผู้ใช้พร้อมกัน) | p95 `latency_ms` ที่ความจุ | throughput (req/s) | error % |
| --- | --- | --- | --- | --- |
| c1 | 32 | 384 | 88.4 | 0.0 |
| c2 | 64 | 450 | 216.0 | 0.0 |
| c3 | ≥ 256 | 141 | 994.1 | 0.0 |

"≥" = ผ่าน SLO ทุกระดับที่วัด ความจุจริงอาจสูงกว่านี้

Failover: `n_users` 128 · error [0, 30) 0 · [30, 40) 0 · [40, 90) 0 / 28,982 · ผ่าน **ใช่** · รายละเอียด
[SERVING.md](results/serving/SERVING.md)

## 4. สิ่งที่ยังไม่ผ่านหรือยังเสี่ยง

| เรื่อง | ผลกระทบ | แผน |
| --- | --- | --- |
| ค่าบนชุดวัดผลลับยังไม่รู้ | validation มีเพียง 73 ภาพ ค่าจริงอาจต่ำกว่า 90.4 | ผู้สอนแจ้งค่าหลังตรวจ · ถ้าต่ำกว่าเป้า ดูกลุ่มสาเหตุใน COMPARE.md ส่วนภาพที่ตอบผิด |
| ความจุ c1 ต่ำ (32) | GPU เดียวไม่พอเมื่อผู้ใช้ ≥ 48 (p95 557 ms) | ใช้ c3 (2 GPU · หลาย process) ในงานจริง · ความจุ ≥ 256 |
| Baseline = epoch 3 ได้ 0.0 | ส่วนต่างกับ Baseline ดูใหญ่เกินจริง | อ่านคู่กับค่าโมเดลที่เทรนเอง (90.4) ไม่ใช่ส่วนต่างอย่างเดียว |

## 5. ข้อสรุปตาม Exit Criteria

| รหัส | เกณฑ์ | ผลจริง | ผ่าน |
| --- | --- | --- | --- |
| EC-1 | Test Case ขั้นต่ำของโจทย์ 20 / 20 | 20 / 20 (TEST-REPORT) | ผ่าน |
| EC-2 | Test Case โหมดจำลอง ≥ 95% และไม่มี "เว็บผิด" ระดับ H | 48 / 48 = 100% · ไม่ผ่าน 0 | ผ่าน |
| EC-3 | ชุดตรวจ V1–V17 17 / 17 | V1–V17 ผ่าน 17 / 17 (`conformance.json`: passed 18 · failed 0 · skipped 1 = V18 ของข้อ 06) | ผ่าน |
| EC-4 | Bug Hunt 3 / 3 | 3 / 3 (G3 G4 G6 · BUG-HUNT.md) | ผ่าน |
| EC-5 | TC-GPU-1 10 / 10 และ `request_id` 10 / 10 | สถานะ 10 / 10 · `request_id` 10 / 10 · ทั้ง 2 กลุ่ม GPU (E2E.md) | ผ่าน |
| EC-6 | GIF 49 / 49 ภายในเพดานขนาด | 49 / 49 · ไฟล์ละ < 3 MB · ≤ 20.0 วินาที (ffprobe) · รวม < 90 MB | ผ่าน |
| EC-7 | ข้อรุนแรงสูงของ PLAN-REVIEW แก้ 100% | 3 / 3 ข้อ (100%) | ผ่าน |

**ข้อสรุป: ส่งมอบได้** (EC-1 ถึง EC-7 ผ่าน 7 / 7) · ส่งมอบได้เมื่อ EC-1 ถึง EC-7 ผ่านทุกข้อ ถ้ามีข้อไม่ผ่าน ให้เขียนว่า "ส่งมอบไม่ได้"
พร้อมข้อที่ไม่ผ่าน
