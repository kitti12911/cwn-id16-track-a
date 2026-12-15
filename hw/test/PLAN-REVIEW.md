# Plan Review · ตรวจไขว้ Test Plan ด้วย CLI อีกค่าย (ขั้น D3)

| เรื่อง | ค่า |
| --- | --- |
| เอกสารที่ตรวจ | [TEST-PLAN.md](TEST-PLAN.md) รุ่นที่ส่งตรวจ sha256 `ff1ca247e71d6de1…` (ก่อนแก้) · commit `80080d8` (commit แรกที่มีไฟล์นี้ เป็นฉบับแก้ตามผลตรวจแล้ว) |
| ผู้เขียน Test Plan | Claude Code · บัญชี Claude ของผู้สอบ (แอป Claude Code บนเครื่อง · Opus 5.5) (ค่าย Anthropic) |
| ผู้ตรวจ | Codex CLI · บัญชี `cyolo1` (ค่าย OpenAI) · โมเดล `gpt-6.1-terra` effort `xhigh` |
| หลักฐานว่าต่างค่าย | บรรทัดใน `hw/agent-team/ledger.jsonl`: run `r20261215-164614-pnb` node `d3_review_16a` (`"account": "cyolo1", "cli": "codex"`) · สำเนาใน `hw/agent-team/d3-review/` (บัญชีและ CLI ของผู้เขียนกับผู้ตรวจ) |
| วันที่ | 15 ธันวาคม 2569 16:46–16:47 (UTC+7) |

## พรอมต์ที่ส่งให้ผู้ตรวจ

```text
You review a Test Plan written by another AI. Files: hw/test/TEST-PLAN.md, hw/docs/REQUIREMENTS.md,
hw/docs/TEST-DATA.md, and the problem file 09_bloodcount.md (sections 5 and 9) plus the brief's
G1-G12 table and V1-V17 table. Problem file: /workspace/plans/cwn-base/app/ref/problems/09_bloodcount.md · brief:
/workspace/plans/cwn-base/app/ref/brief.md (teacher's README, 15 Dec version). Read only: do not edit any file. Check:
1. every minimum Test Case of section 9 is present with the exact input and expected status;
2. every FR and every BR (G1-G12, R1-R4) has at least one Test Case;
3. every expected result matches the problem file and the brief (boundary values, Retry-After, ok_rate rounding);
4. exit criteria are numeric and measurable;
5. steps are runnable in mock mode and each Test Case can produce a GIF of at most 20 s.
Reply as a table: id | severity (high/medium/low) | Test Case or section | problem | fix.
High = a wrong expected result, a missing required Test Case, or a FR/BR with no Test Case.
```

## ผลการตรวจ

| # | ความรุนแรง | ส่วนที่เกี่ยว | ปัญหาที่ผู้ตรวจพบ | การแก้ (commit) | สถานะ |
| --- | --- | --- | --- | --- | --- |
| 1 | สูง | §4.1 R4 · V5 | จุด T = 2 (`r0_w1_p1`) ของตารางขอบเขตไม่มี TC | เพิ่ม TC-R4-6 (`r0_w1_p1.jpg` → `ALERT`) · TEST-DATA อ้าง TC-R4-6 | แก้แล้ว |
| 2 | สูง | TC-G8-1 | `ภาพเบลอนับซ้ำ` ยาว 13 code point ไม่ใช่ 11 | เปลี่ยนเป็น `ภาพเบลอหนัก` (11 ตรวจด้วย `len()`) | แก้แล้ว |
| 3 | สูง | TC-FO-1 | หยุด 10 วินาทีไม่รับประกันสถานะ `down` ตามนิยามของโจทย์ | ส่งอีก 1 ภาพที่วินาทีที่ ≥ 31 หลังหยุด แล้วตรวจ `mock-ai-1` `down` · `mock-ai-2` `up` | แก้แล้ว |
| 4 | กลาง | G9 ปัดเศษ | ไม่มีกรณีกึ่งกลางที่แยกปัดครึ่งขึ้นจากปัดคู่ | เพิ่ม TC-G9-2: 277 OK + 123 WARN → 69.3 `red` | แก้แล้ว |
| 5 | กลาง | TC-BUG-1 | รันตัวเองซ้ำ · ไม่ระบุวิธีบันทึก | ยกเว้น TC-BUG-1 เอง · ใช้ runner ของ D4 · GIF สรุปผล ≤ 20 วินาที | แก้แล้ว |
| 6 | กลาง | §2 · §7 | ไม่ระบุ header `X-Test-Key` และยังไม่มี `hw/app` ในโฟลเดอร์นี้ | `hw/app` มาจากชุดโค้ดกลาง (`cwn-base/app`) ตอนประกอบ repo · header และคำสั่งรันอยู่ในชุดทดสอบ Playwright ของ D4 | ไม่แก้ในแผน: ทำในขั้น D4 |
| 7 | กลาง | TC-GPU-1 | ต้องใช้โหมด GPU ไม่ใช่โหมดจำลอง | ตั้งใจไว้: TC-GPU-1 แยกจาก EC-2 อยู่แล้ว และมี GIF `gpu-e2e.gif` ของระยะ C1 | ไม่แก้: ออกแบบไว้แล้ว |
| 8 | ต่ำ | EC-6 | `du` วัดความยาว GIF ไม่ได้ | นับชื่อไฟล์ · `stat` ต่อไฟล์ · `ffprobe` วัดความยาว · `du` วัดรวม | แก้แล้ว |

## สรุป

- ข้อรุนแรงสูง: **3** ข้อ · แก้แล้ว **3** ข้อ (เท่ากันตาม EC-7)
- ข้อกลางและต่ำที่ไม่แก้ในแผน: เหตุผลอยู่ในคอลัมน์ "การแก้" ของแต่ละข้อ (ส่วนใหญ่ทำในขั้น D4 ตอนมีเว็บและ runner)
- คำตอบเต็มของผู้ตรวจ: `hw/results/answers/D3-plan-review.md`
