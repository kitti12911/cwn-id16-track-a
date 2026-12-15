# COMPARE · BloodCount (โจทย์ 09) · `hw-16a-j6fpzs`

- base model `yolo11s.pt` · method `finetune` · `conf_threshold` = 0.25 · `image_size` = 640 · `epochs` = 40 · `seed` = 4230798735
- Baseline = `baseline.pt` (จบ epoch 3 ของการเทรนเดียวกัน)

## 1. ตัวชี้วัดบน Validation (M4a)

คำนวณซ้ำจาก `results/train/val_predictions.jsonl` (146 บรรทัด: 73 `baseline` + 73 `trained`) ด้วยสูตรและการปัดของโจทย์ §6 (`ai/eval/metrics.py`) · `answer` เป็น `null` นับเป็นผิด

| ตัวชี้วัด | Baseline | Trained | ส่วนต่าง (Trained − Baseline) |
| --- | ---: | ---: | ---: |
| **`status_agreement`** (ตัวชี้วัดหลัก) | **0.0** | **90.4** | +90.4 |
| `wape_rbc` | 1907.4 | 52.7 | -1854.7 |
| `wape_wbc` | 3045.8 | 2.8 | -3043.0 |
| `wape_plt` | 100.0 | 42.1 | -57.9 |
| `acc_wbc` | 0.0 | 97.3 | +97.3 |

- จำนวนที่ใช้คำนวณ: `baseline`: n 73 · agree 0 · `trained`: n 73 · agree 66
- เกณฑ์ของโจทย์ §7 (วัดบนชุดวัดผลลับโดย `hw_checker`): `status_agreement` ของโมเดลที่เทรน ≥ 70.0 และมากกว่า Baseline ≥ 5.0 · บน validation ได้ 90.4 และส่วนต่าง +90.4

## 2. ชุดวัดผลลับ: ความครบของไฟล์ (ไม่มีเฉลย)

| ไฟล์ | บรรทัด | id ไม่ซ้ำ | id ที่ขาด | answer null | error | GPU 0 / GPU 1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline_predictions.jsonl` | 36 | 36 | 0 | 0 | 0 | 52.8% / 47.2% |
| `predictions.jsonl` | 36 | 36 | 0 | 0 | 0 | 52.8% / 47.2% |

- `manifest.csv`: 36 รายการ · ไฟล์โจทย์กำหนด 36 รายการ · คะแนนบนชุดนี้ `hw_checker` คำนวณจากเฉลยลับ (ผู้สอนแจ้งกลับ)
- บรรทัดที่ `answer` เป็น `null` นับเป็นตอบผิด ไม่ตัดทิ้งและไม่ส่งซ้ำ · K8 ต้องการแต่ละกลุ่ม GPU ≥ 20%

## 3. รายการของชุดวัดผลลับที่โมเดลที่เทรนตอบผิด (M4b · ไม่เกิน 10 รายการ อย่างน้อย 3)

<!-- NOTE: causes below are the picker's first guess. Look at every image on the contact sheet, fix the cause column, swap ids that look right for reserves in m4b.json, then delete this note. -->

เลือกจาก `results/quality/predictions.jsonl` โดยดูภาพทีละรายการ · จัดกลุ่มตามสาเหตุ:

| # | `id` | กลุ่มสาเหตุ | โมเดลที่เทรนตอบ | Baseline ตอบ | สัญญาณที่พบ |
| ---: | --- | --- | --- | --- | --- |
| 1 | `98c6dfe7` | 1. กรอบ conf ใกล้ threshold (±0.05 แล้วสถานะเปลี่ยน) | `rbc11 wbc1 plt0 OK` | `rbc809 wbc44 plt3 INVALID` | flip, baseline differs |
| 2 | `47ec7949` | 1. กรอบ conf ใกล้ threshold (±0.05 แล้วสถานะเปลี่ยน) | `rbc9 wbc1 plt0 OK` | `rbc213 wbc40 plt0 INVALID` | flip, baseline differs |
| 3 | `2c8772b6` | 2. จำแนกคลาสผิดหรือวัตถุซ้อนทับ (ไม่ไวต่อ threshold) | `rbc16 wbc1 plt0 OK` | `rbc291 wbc17 plt0 INVALID` | stable, baseline differs |

สรุปกลุ่มสาเหตุ: กลุ่ม 1 = 2 รายการ · กลุ่ม 2 = 1 รายการ

## 4. Overfitting (M4c) · อ้างตัวเลขจาก `train-log.csv` และ `val-log.csv`

`train_loss` = ค่าเฉลี่ยของทุก step ใน epoch นั้น (`train-log.csv`) · `val_loss` และ `val_metric` จาก `val-log.csv`:

| epoch | train_loss (เฉลี่ย) | val_loss | val_metric | หมายเหตุ |
| ---: | ---: | ---: | ---: | --- |
| 1 | 7.0185 | 8.3942 | 0.2247 |  |
| 4 | 3.3715 | 10.9920 | 0.0211 |  |
| 8 | 3.1163 | 850.5680 | 0.0000 |  |
| 12 | 3.0159 | 3.1235 | 0.9073 |  |
| 16 | 3.0059 | 2.8278 | 0.9169 |  |
| 20 | 2.9766 | 2.8072 | 0.9169 |  |
| 24 | 2.9020 | 2.7585 | 0.9226 |  |
| 27 | 2.8029 | 2.7036 | 0.9373 | val_metric สูงสุด |
| 28 | 2.7457 | 2.6634 | 0.9267 |  |
| 32 | 2.7561 | 2.7640 | 0.9213 |  |
| 36 | 2.6271 | 2.6165 | 0.9352 | val_loss ต่ำสุด |
| 40 | 2.5848 | 2.6224 | 0.9338 |  |

ข้อสรุป: **ไม่พบ Overfitting ชัดเจน**: `val_loss` ต่ำสุด 2.6165 ที่ epoch 36 และ epoch สุดท้าย 40 เป็น 2.6224 (+0.2%, ไม่เกิน 2%) ขณะที่ `train_loss` จาก 7.0185 (epoch 1) เป็น 2.5848 · checkpoint ที่เลือก: best.pt = epoch 36 (highest validation fitness 0.1·mAP50 + 0.9·mAP50-95; Test Set never used)

สิ่งที่ควรทำต่อ:

1. เทียบ checkpoint ของ epoch 36 กับ epoch สุดท้ายบน validation ก่อนเลือก
2. เพิ่มข้อมูลหรือ augmentation ถ้าต้องการตัวชี้วัดสูงขึ้น
