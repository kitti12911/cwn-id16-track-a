# DATA-CARD · BloodCount (โจทย์ 09) · `hw-16a-j6fpzs`

- **Dataset:** `roboflow-100/bccd-ouzjz/2` (roboflow) · สัญญาอนุญาต CC BY 4.0
- **การแบ่ง:** Training Set ทั้งหมด 255 ภาพ · Validation Set ทั้งหมด 73 ภาพ · ไม่ใช้ Test Set (36 ภาพ) ในการเทรน เลือก checkpoint หรือเลือก `conf_threshold` (โจทย์ 09 §2)
- **จำนวนรวม:** train 255 · validation 73 · ไฟล์โจทย์กำหนด train 255 · validation 73 → **ตรง**
- **sha256:** ของทุกรายการอยู่ใน `split.json` (sha256 ของไฟล์ภาพต้นฉบับ)

## จำนวนต่อ split

| split | images | `RBC` boxes (images with ≥ 1) | `WBC` boxes (images with ≥ 1) | `Platelets` boxes (images with ≥ 1) |
| --- | ---: | ---: | ---: | ---: |
| train | 255 | 2938 (243) | 263 (252) | 249 (139) |
| validation | 73 | 819 (72) | 72 (71) | 76 (42) |

สถานะจากเฉลยของ validation (กติกา R1–R4 และ G7 ของโจทย์):

| status | OK | WARN | ALERT |
| --- | ---: | ---: | ---: |
| images | 61 | 10 | 2 |

การจับคู่คลาส: `rbc` = `RBC`, `wbc` = `WBC`, `plt` = `Platelets` (นับตาม **ชื่อคลาส** ใน `data.yaml` ไม่ใช่เลขคลาส)
