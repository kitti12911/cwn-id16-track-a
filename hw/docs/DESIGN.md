# Design · BloodCount (ข้อ 9 · แทร็ก A)

**แทร็ก:** A · YOLO11s Fine-tune · FastAPI Micro-batching · NGINX `least_conn` + Passive Failover  
**เลขผู้สอบ:** 16 · **ป้ายเครื่อง (`STUDENT_TAG`):** `hw-16a-j6fpzs` · **Nonce:** `j6fpzs684wbu` · **SEED:** `4230798735`
**อ้างอิง:** [REQUIREMENTS.md](REQUIREMENTS.md) · [USER-STORIES.md](USER-STORIES.md) · โค้ดจริงอยู่ที่
[`hw/app/`](../app/)

เอกสารนี้มี 7 ส่วน: Mermaid 4 ภาพ (1–4) · API contract Dispatcher ↔ NGINX (5) · Outbox และ Dispatcher ของ G3–G6 (6) ·
ข้อกำหนดของเว็บเพื่อการตรวจครบ 5 ส่วน (7)

---

## 1. Architecture (Mermaid 1/4)

ระบบมี 2 ฝั่งคุยกันด้วย HTTP ตรง **ไม่มีโบรกเกอร์ข้อความ** · เครื่องที่เช่าเรียกกลับมาเครื่องเราไม่ได้ Dispatcher
จึงเป็นฝ่ายเรียก NGINX เสมอ · กติกา R1–R4 และ G7 คิดที่เว็บด้วยโค้ดชุดเดียวทั้ง 2 โหมด

```mermaid
flowchart LR
    U["Browser / Playwright"] -->|"HTTP :3430"| WEB

    subgraph LOCAL["Our machine · docker compose"]
        WEB["web · Next.js :3430<br/>pages + API + rules p09.ts"]
        DB[("db · PostgreSQL 16<br/>users · batches · items Outbox<br/>overrides · telemetry")]
        DISP["Dispatcher<br/>inside web · G4 pick · G5 retry"]
        MNGX["nginx :8080<br/>least_conn + failover"]
        M0["mock-ai-0 :8101"]
        M1["mock-ai-1 :8201"]
        LOG1["hw/app/logs/nginx_access.log"]
        WEB <-->|"SQL"| DB
        DISP <-->|"FOR UPDATE SKIP LOCKED"| DB
        MNGX --> M0
        MNGX --> M1
        MNGX --> LOG1
    end

    subgraph GPU["Rented node · 2 GPU · hw-16a-NONCE6"]
        GNGX["NGINX 1.18+ :8080<br/>API key · least_conn · failover"]
        G0["GPU 0 · FastAPI micro-batch<br/>:8101-8104 · CUDA_VISIBLE_DEVICES=0"]
        G1["GPU 1 · FastAPI micro-batch<br/>:8201-8204 · CUDA_VISIBLE_DEVICES=1"]
        LOG2["~/hw/results/serving/nginx_access.log"]
        GNGX --> G0
        GNGX --> G1
        GNGX --> LOG2
    end

    DISP -->|"AI_MODE=mock · Bearer key"| MNGX
    DISP -->|"AI_MODE=gpu · Bearer key"| GNGX
```

| โหมด | `AI_BASE_URL` | upstream |
| --- | --- | --- |
| `AI_MODE=mock` | `http://nginx:8080` | `mock-ai-0:8101` · `mock-ai-1:8201` (ตอบจากชื่อไฟล์) |
| `AI_MODE=gpu` | `http://<IP เครื่องเช่า>:<พอร์ตที่ map กับ 8080>` (ใน `.env` ไม่ commit) | `127.0.0.1:8101–8104` · `127.0.0.1:8201–8204` |

---

## 2. ER Diagram (Mermaid 2/4)

ภาพที่อัปโหลดเก็บใน `items.file_bytes` (bytea) จึงไม่ต้อง mount volume และ `/api/test/reset` ล้างได้ในคำสั่งเดียว

```mermaid
erDiagram
    USERS ||--o{ BATCHES : submits
    USERS ||--o{ ITEMS : owns
    BATCHES ||--|{ ITEMS : contains
    ITEMS ||--o{ OVERRIDES : "corrected by"
    USERS ||--o{ OVERRIDES : writes

    USERS {
        int id PK
        text username UK
        text password_hash
        text role "submitter reviewer admin"
        text unit "U1 U2 or null"
    }
    BATCHES {
        bigint id PK
        int user_id FK
        text unit
        boolean urgent "G3"
        int size "G1 1-30"
        timestamptz received_at
    }
    ITEMS {
        bigint id PK
        bigint batch_id FK
        int user_id FK
        text unit
        boolean urgent
        text item_name "data-item"
        bytea file_bytes
        int file_size "G2"
        text status "QUEUED to final"
        text original_status "model status"
        bigint seq UK "G4 data-seq"
        int attempts "G5 0-3"
        text upstream "X-Upstream"
        text request_id "X-Request-Id"
        jsonb raw "boxes conf_threshold imgsz"
        jsonb answer "rbc wbc plt"
        timestamptz received_at
        date report_date "Asia Bangkok day"
    }
    OVERRIDES {
        bigint id PK
        bigint item_id FK
        text from_status
        text to_status
        text reason "G8 10 chars or more"
        int by_user_id FK
        timestamptz created_at
    }
    DISPATCHER_STATE {
        int id PK "always 1"
        int urgent_streak "G4"
        boolean paused "test API"
    }
    TELEMETRY {
        text upstream PK
        int count "data-count"
        boolean last_ok
        timestamptz last_ok_at "30 s rule"
    }
```

`DISPATCHER_STATE` และ `TELEMETRY` เป็นตารางสถานะของระบบ ไม่มี foreign key กับตารางอื่น

---

## 3. Sequence Diagram (Mermaid 3/4)

```mermaid
sequenceDiagram
    actor S as staff1 U1
    participant W as web :3430
    participant DB as PostgreSQL Outbox
    participant D as Dispatcher
    participant N as NGINX :8080
    participant G as GPU 0 or GPU 1 (mock-ai in mock mode)
    actor R as reviewer1

    S->>W: POST /api/submit files + urgent
    W->>W: G1 size, G3 urgent, G2 type and size
    W->>DB: advisory lock, count P normal QUEUED + PROCESSING
    alt P + n over 200 (normal batch)
        W-->>S: 429 + Retry-After, no row saved
    else accepted
        W->>DB: insert batch + items as QUEUED
        W-->>S: 200 accepted
    end
    loop while not paused
        D->>DB: lock dispatcher_state, pick by G4, SKIP LOCKED
        D->>DB: PROCESSING, seq on first pick, attempts + 1
        D->>N: POST /v1/detect + Bearer key
        N->>G: least_conn
        alt HTTP 200 within 60 s
            G-->>N: boxes conf 0.10 or more
            N-->>D: 200 + X-Request-Id + X-Upstream
            D->>D: answer from boxes, status by R1-R4 and G7
            D->>DB: save raw, answer, status, original_status
        else non-200 or timeout
            N-->>D: error
            D->>DB: retry if attempts below 3, else ERROR
        end
    end
    R->>W: GET /results, override with reason
    W->>DB: insert override, update status, keep original_status
    R->>W: GET /report and /api/report/csv
```

---

## 4. State Diagram ของ 1 รายการ (Mermaid 4/4)

```mermaid
stateDiagram-v2
    [*] --> QUEUED: batch passes G1 G2 G3 G6
    QUEUED --> PROCESSING: picked by G4, seq set on first pick
    PROCESSING --> PROCESSING: failed send and attempts below 3 (G5)
    PROCESSING --> ERROR: third send failed (G5)
    PROCESSING --> INVALID: T is 0 or above 40 (R4)
    PROCESSING --> ALERT: wbc 3 or more, or rbc below 5
    PROCESSING --> WARN: wbc 2, plt 4 or more, or rbc 5 to 7
    PROCESSING --> OK: no rule matched
    OK --> Overridden: reviewer, reason 10 chars or more (G8)
    WARN --> Overridden: reviewer (G8)
    ALERT --> Overridden: reviewer (G8)
    INVALID --> Overridden: reviewer (G8)
    Overridden --> Overridden: another override
    ERROR --> [*]: staff may send the image again
    Overridden --> [*]
```

- `Overridden` = สถานะใหม่ (`OK` · `WARN` · `ALERT` · `INVALID`) ใน `items.status` ส่วน `original_status` คงค่าที่
  Dispatcher ตั้ง
- ลำดับเมื่อเข้าหลายเงื่อนไข (G7): `INVALID` > `ALERT` > `WARN` > `OK`
- รายการที่ค้าง `PROCESSING` ตอนเว็บรีสตาร์ต กลับเป็น `QUEUED` (คง `seq` และ `attempts`) หรือ `ERROR` ถ้าครบ 3 ครั้งแล้ว

---

## 5. API Contract · Dispatcher ↔ NGINX ↔ upstream

ใช้สัญญาเดียวกันทั้งโหมด GPU และโหมดจำลอง

### 5.1 Endpoint

| Method · Path | ผู้ตอบ | Auth | ใช้ทำอะไร |
| --- | --- | --- | --- |
| `POST /v1/detect` | NGINX → upstream (`least_conn`) | `Authorization: Bearer <AI_API_KEY>` | ภาพ 1 ไฟล์ → กรอบของ 3 คลาส |
| `GET /health` | upstream | ไม่ต้อง | ตรวจ process ที่พร้อม |

### 5.2 Request

```http
POST /v1/detect HTTP/1.1
Authorization: Bearer <AI_API_KEY>
X-Item-Name: r11_w1_p2.jpg            (ชื่อไฟล์ encodeURIComponent · โหมดจำลองใช้ · โหมด GPU ไม่สนใจ)
Content-Type: multipart/form-data; boundary=...

file=<JPG หรือ PNG 1 ไฟล์ ≤ 5 MB พร้อมชื่อไฟล์>
```

### 5.3 Response 200

```json
{
  "boxes": [
    {"cls": "RBC", "conf": 0.9134, "xyxy": [12, 40, 70, 98]},
    {"cls": "WBC", "conf": 0.8820, "xyxy": [300, 210, 380, 290]},
    {"cls": "Platelets", "conf": 0.1500, "xyxy": [500, 60, 520, 80]}
  ],
  "conf_threshold": 0.25,
  "imgsz": 640
}
```

- `boxes` = ทุกกรอบที่ `conf` ≥ 0.10 · `conf` ทศนิยม 4 ตำแหน่ง · `xyxy` เป็นพิกเซลของภาพต้นฉบับ · `cls` เป็น `RBC` ·
  `WBC` · `Platelets`
- `conf_threshold` = ค่าเดียวที่เลือกจาก validation และใช้ตลอด (0.10–0.90) ค่าจริง `{{CONF_THRESHOLD}}` จาก
  `train-config.json`
- เว็บคิด `answer` = จำนวนกรอบที่ `conf` ≥ `conf_threshold` ต่อคลาส → `{"rbc": 1, "wbc": 1, "plt": 0}`
  (เทียบเป็นจำนวนเต็ม × 10⁴ เพื่อเลี่ยงทศนิยมคลาดเคลื่อน)

| Header ขากลับ (NGINX ใส่) | ค่า | ผู้เรียกทำอะไร |
| --- | --- | --- |
| `X-Request-Id` | `$request_id` 32 ตัวอักษรฐาน 16 | เก็บใน `items.request_id` ตามที่ได้รับ → `data-request-id` |
| `X-Upstream` | `$upstream_addr` เช่น `127.0.0.1:8201` | เก็บใน `items.upstream` → `data-upstream` และนับใน `telemetry` |

### 5.4 รหัสผิดพลาด

| กรณี | ผล | Dispatcher |
| --- | --- | --- |
| ไม่มีหรือผิด Bearer key | NGINX ตอบ 401 | นับเป็นครั้งที่ล้มเหลว (G5) |
| upstream ตอบ 5xx (`poison` · `fail2` ในโหมดจำลอง) | 5xx | ลองซ้ำจนครบ 3 ครั้ง |
| ไม่ได้คำตอบใน 60 วินาที | Dispatcher ตัดการเชื่อมต่อ | นับเป็นล้มเหลว |
| upstream ล่ม (เชื่อมต่อไม่ได้) | NGINX ส่งต่อ upstream อื่นตาม `proxy_next_upstream` | ไม่เห็น error ถ้า upstream อื่นตอบ |

### 5.5 NGINX (เครื่องเช่า · ค่าจริงรายงานใน `results/serving/SERVING.md`)

```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-16a-j6fpzs';
access_log /root/hw/results/serving/nginx_access.log hw;
error_log  /root/hw/results/serving/nginx_error.log warn;

upstream hw_track_a {
    least_conn;
    server 127.0.0.1:8101 max_fails=1 fail_timeout=10s;   # GPU 0 · 1–4 พอร์ต จำนวนเท่ากับ GPU 1
    server 127.0.0.1:8201 max_fails=1 fail_timeout=10s;   # GPU 1
}
server {
    listen 8080;
    add_header X-Request-Id $request_id always;
    add_header X-Upstream   $upstream_addr always;
    location = /v1/detect {
        # ตรวจ Bearer key ก่อน (ไม่ตรง → 401) · key จริงอยู่นอก repository
        proxy_pass http://hw_track_a;
        proxy_next_upstream error timeout non_idempotent;
    }
}
```

ค่าเริ่มต้นที่วางแผน: 4 process ต่อ GPU · `MAX_BATCH=32` · รอ 5 ms · `max_fails=1 fail_timeout=10s` · ค่าที่ใช้จริง:
`TBD (run)`

---

## 6. Outbox และ Dispatcher (G3 · G4 · G5 · G6)

### 6.1 G3 · ชุดด่วน

- ตรวจใน `validateBatch` (`web/lib/rules/index.ts`) ตามลำดับ G1 → G3 → G2 → G6 ก่อนเปิด transaction บันทึก
- ชุดด่วน (`urgent = true`) ขนาด n รับเมื่อ 1 ≤ n ≤ 5 · n = 6 → HTTP 400 `{rule: "G3"}` แสดงใน `submit-error` ·
  ไม่มีแถวใดถูกบันทึก
- `urgent` เก็บทั้งใน `batches` และทุกแถวของ `items` → `data-urgent="true"`

### 6.2 G4 · ด่วน 4 : ปกติ 1 และ `data-seq`

1. การหยิบ 1 ครั้งเป็น transaction สั้น ๆ ที่ `SELECT … FROM dispatcher_state WHERE id = 1 FOR UPDATE` ก่อน
   การหยิบทุกครั้งจึงเรียงกันแม้มี `DISPATCH_CONCURRENCY` = 8 loop
2. นับ `uq` = ด่วนที่ `QUEUED` · `nq` = ปกติที่ `QUEUED` แล้วเลือกกลุ่ม: หยิบด่วนเมื่อ `uq > 0` และ (`nq = 0` หรือ
   `urgent_streak < 4`) นอกนั้นหยิบปกติ
3. เลือกรายการเก่าสุดของกลุ่ม (`ORDER BY received_at, id`) ด้วย `FOR UPDATE SKIP LOCKED`
4. ตั้ง `PROCESSING` · `seq = nextval('item_seq')` เฉพาะเมื่อ `seq IS NULL` (หยิบครั้งแรก) · อัปเดต `urgent_streak`
   (หยิบด่วน +1 · หยิบปกติ = 0)
5. `POST /api/test/reset` ตั้ง `item_seq` กลับให้ค่าถัดไปเป็น 1 และ `urgent_streak = 0`

ผลที่คาดของ V9 (หยุด → ปกติ 10 → ด่วน 5 + 5 → เปิด): `data-seq` 1–4 ด่วน · 5 ปกติ · 6–9 ด่วน · 10 ปกติ · 11–12 ด่วน ·
13–20 ปกติ

### 6.3 G5 · ลองซ้ำไม่เกิน 3 ครั้ง

- loop เดียวกันส่งซ้ำทันที (เว้น 100 ms) · เขียน `attempts` ก่อนส่งทุกครั้ง (1 → 2 → 3)
- สำเร็จ = HTTP 200 ภายใน 60,000 ms (`isAttemptSuccess`) · ไม่สำเร็จครั้งที่ 3 → `ERROR` · `original_status = ERROR` ·
  `answer = NULL` · ไม่มีครั้งที่ 4
- โหมดจำลอง: NGINX กระจาย 3 ครั้งไป 2 mock จึงนับ `fail2` รวมกันทั้ง 2 ตัว (mock ถามจำนวนจากอีกตัวทาง `/_mock/fail2`)
  ทำให้ครั้งที่ 3 สำเร็จเสมอ
- ผู้ส่งงานส่งภาพเดิมใหม่ได้ เป็นรายการใหม่ที่เริ่มนับ `attempts` จาก 0

### 6.4 G6 · เพดานคิว 200 และ HTTP 429

- ใน transaction ของการส่ง: `SELECT pg_advisory_xact_lock(SUBMIT_LOCK)` → นับ P = รายการ **ปกติ** ที่ `QUEUED` +
  `PROCESSING` ทั้งระบบ → ถ้าชุดปกติและ P + n > 200 ตอบ **429** + header `Retry-After` = max(60, ⌈(P + n − 200) ÷ 8⌉
  × 60) และ rollback (0 แถว)
- ล็อกนี้กันการส่ง 2 ชุดพร้อมกันที่ต่างคนต่างเห็น P เดิม
- ชุดด่วนข้ามการตรวจนี้ทั้งหมด · `telemetry-pending` ใช้สูตร P เดียวกัน

### 6.5 `data-state` ของ `upstream-row`

ตาราง `telemetry` 1 แถวต่อค่า `X-Upstream`: `count` (คำตอบ 200 ตั้งแต่ reset) · `last_ok` · `last_ok_at` · `down`
เมื่อคำขอล่าสุดล้มเหลว หรือไม่มีคำตอบ 200 ใน 30 วินาทีล่าสุดขณะที่ upstream อื่นมี · นอกนั้น `up`

---

## 7. ข้อกำหนดของเว็บเพื่อการตรวจ (ครบ 5 ส่วน)

คัดจาก README โจทย์กลาง หัวข้อ "ข้อกำหนดของเว็บเพื่อการตรวจ" (L725–808) และเติมค่าของข้อนี้

### ส่วนที่ 1 · การเปิดระบบ

```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```

- หลังคำสั่งที่ 3 `GET http://127.0.0.1:3430/api/health` ตอบ 200 `{"status":"ok"}` ภายใน **600 วินาที** โดยไม่แก้ไฟล์ใด
- `.env.example` เป็นโหมดจำลอง: `AI_MODE=mock` · `PROBLEM=09` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` ·
  `BUG_MODE=0` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-16a-j6fpzs`
- service ใน `docker-compose.yml`: `web` · `db` · `nginx` · `mock-ai-0` · `mock-ai-1` (ไม่มีชื่ออื่น)
- NGINX โหมดจำลองใช้ `least_conn` + Failover และ `log_format hw` เขียนล็อกที่ `hw/app/logs/nginx_access.log` (mount
  ออกนอก container)
- ชุด 30 ภาพได้สถานะสุดท้ายครบภายใน 60 วินาที

### ส่วนที่ 2 · บัญชีทดสอบ

รหัสผ่านทุกบัญชี `Hw-test-pass` (เฉพาะโหมดจำลอง)

| ชื่อผู้ใช้ | บทบาท | หน่วยงาน |
| --- | --- | --- |
| `staff1` | ผู้ส่งงาน (นักเทคนิคการแพทย์ หอผู้ป่วยใน) | `U1` |
| `staff2` | ผู้ส่งงาน (นักเทคนิคการแพทย์ แผนกผู้ป่วยนอก) | `U2` |
| `reviewer1` | ผู้ตรวจทาน (หัวหน้าห้องปฏิบัติการ) | ทุกหน่วยงาน |
| `admin1` | ผู้ดูแลระบบ (ไอที) | — |

### ส่วนที่ 3 · ตัวประมวลผลจำลองและ API สำหรับทดสอบ

- `mock-ai-0` (`8101`) และ `mock-ai-1` (`8201`) ใช้ API contract เดียวกับฝั่ง GPU (หัวข้อ 5) · ใช้เวลา `MOCK_DELAY_MS`
  ต่อรายการ
- ผลมาจากชื่อไฟล์ `r<rbc>_w<wbc>_p<plt>` เช่น `r11_w1_p2.jpg` · ต่อท้ายได้ เช่น `r11_w1_p2_a.jpg` · ชื่อแบบอื่น =
  `r12_w1_p1`
- mock ตอบกรอบ `conf` 0.9 ตามจำนวนในชื่อ และเพิ่มกรอบ `conf` < 0.25 อีก 3 กรอบที่ต้องไม่ถูกนับ
- ชื่อมี `poison` → HTTP 500 ทุกครั้ง · มี `fail2` → HTTP 500 ใน 2 ครั้งแรกของรายการนั้น แล้วตอบปกติครั้งที่ 3
- API ทดสอบ (เปิดเมื่อ `ENABLE_TEST_API=1` · ต้องมี header `X-Test-Key: hw-test-key`)

| API | ผล |
| --- | --- |
| `POST /api/test/reset` | ล้างรายการ ผล รายงาน telemetry คงบัญชี · Dispatcher ทำงาน · `data-seq` กลับเป็น 0 |
| `POST /api/test/dispatcher` body `{"paused": true}` หรือ `{"paused": false}` | หยุดหรือเปิด Dispatcher |

### ส่วนที่ 4 · หน้าเว็บและ `data-testid`

| หน้า | เส้นทาง | `data-testid` |
| --- | --- | --- |
| เข้าสู่ระบบ | `/login` | `login-username` · `login-password` · `login-submit` · `login-error` |
| ส่งงาน | `/submit` | `submit-files` (input type=file หลายไฟล์) · `submit-urgent` (checkbox) · `submit-send` · `submit-error` |
| ผล | `/results` | `result-row` (1 แถวต่อ 1 รายการ) · ปุ่ม `override-open` ในแถว (เฉพาะผู้มีสิทธิ์) |
| แก้ผล | กล่องโต้ตอบ | `override-status` (select) · `override-reason` · `override-submit` · `override-error` |
| รายงานรายวัน | `/report` | `report-date` (input type=date) · `report-row` (1 แถวต่อหน่วยงาน) · `report-export-csv` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` · `upstream-row` |
| ทุกหน้า | — | `build-stamp`: `STUDENT_TAG` · `AI_MODE` · commit แบบสั้น · เวลา UTC ของเซิร์ฟเวอร์ (โหมด GPU เพิ่ม instance id ของ Vast.ai) |

| องค์ประกอบ | แอตทริบิวต์ |
| --- | --- |
| `result-row` | `data-item` (ชื่อไฟล์) · `data-unit` · `data-urgent` (`true`/`false`) · `data-status` · `data-original-status` · `data-seq` (ลำดับการหยิบครั้งแรก เริ่ม 1 ว่างเมื่อยังไม่ถูกหยิบ) · `data-attempts` (0–3) · `data-upstream` · `data-request-id` |
| `report-row` | `data-unit` · `data-ok-rate` (เช่น `70.0` หรือ `NA`) · `data-alert` (`red`/`none`) · `data-total` · `data-n-ok` · `data-n-warn` · `data-n-alert` · `data-n-invalid` · `data-n-error` |
| `upstream-row` | `data-upstream` (ค่าเดียวกับ `X-Upstream`) · `data-state` (`up`/`down`) · `data-count` |

- `/results` แสดงทุกรายการที่มีสิทธิ์เห็นในหน้าเดียว ไม่แบ่งหน้า (≥ 300 แถว) รายการใหม่อยู่บน รีเฟรชเองทุก 2 วินาที
- `/report` เปิดมาเป็นวันนี้ตาม Asia/Bangkok · `total` = `OK` + `WARN` + `ALERT` + `INVALID` + `ERROR`
- คำขอที่ถูกปฏิเสธแสดงข้อความใน `submit-error` หรือ `override-error` และไม่บันทึกรายการใดในชุดนั้น · G6 ตอบ HTTP 429 +
  `Retry-After` ที่ API ส่งชุด
- ผู้ไม่มีสิทธิ์ถูกพากลับ `/login` หรือได้ 403

### ส่วนที่ 5 · สิ่งที่ชุดทดสอบของผู้สอนตรวจ (หมวด V · 22 คะแนน · K14)

| รหัส | ทดสอบ | กติกา | Test Case ของเราที่ตรงกัน |
| --- | --- | --- | --- |
| V1 | เปิดระบบ · `/api/health` · ล็อกอิน 4 บัญชี · รหัสผิดเข้าไม่ได้ · ภาพปกติได้ `OK` | — | TC-SYS-1 · TC-AUTH-1 · TC-MOCK-1 |
| V2 | ค่าขอบ R1 | R1 | TC-R1-1 ถึง TC-R1-4 |
| V3 | ค่าขอบ R2 | R2 | TC-R2-1 ถึง TC-R2-3 |
| V4 | ค่าขอบ R3 | R3 | TC-R3-1 ถึง TC-R3-6 |
| V5 | ค่าขอบ R4 | R4 | TC-R4-1 ถึง TC-R4-5 |
| V6 | หลายเงื่อนไข → สถานะสำคัญสุด | G7 | TC-PRI-1 |
| V7 | ชุด 30 / 31 · รายการพอดีขีดจำกัด / เกิน | G1 · G2 | TC-G1-1 · TC-G1-2 · TC-G2-1 · TC-G2-2 |
| V8 | ด่วน 5 รับ · 6 ปฏิเสธ · `data-urgent` | G3 | TC-G3-1 · TC-G3-2 |
| V9 | หยุด → ปกติ 10 + ด่วน 5 + 5 → เปิด → `data-seq` | G4 | TC-G4-1 |
| V10 | `fail2` ได้ผล `data-attempts` 3 · `poison` → `ERROR` 3 | G5 | TC-G5-1 · TC-G5-2 |
| V11 | ค้าง 200 รับ · 201 → 429 + `Retry-After: 60` · ด่วนยังรับ | G6 | TC-G6-1 · TC-G6-2 |
| V12 | แก้ผล: สิทธิ์ · เหตุผล 9 · 10 · 11 · สถานะเดิมอยู่ | G8 | TC-G8-1 · TC-G8-2 |
| V13 | อัตราปกติและสีแดง 3 จุด · ไม่นับ `INVALID` · ตามการแก้ผล · CSV ตรงกับ `report-row` | G9 · G10 · G11 | TC-G9-1 · TC-G10-1 ถึง TC-G10-3 · TC-G11-1 |
| V14 | `staff2` ไม่เห็น `U1` · `admin1` ส่งและแก้ไม่ได้ · `staff1` เปิด `/telemetry` ไม่ได้ | G12 | TC-G12-1 |
| V15 | 30 รายการ → `upstream-row` 2 แถว `data-count` > 0 · ล็อกมี 2 upstream | — | TC-LB-1 |
| V16 | `docker compose stop mock-ai-1` → 10 วินาที → 20 รายการไม่มี `ERROR` | — | TC-FO-1 |
| V17 | `BUG_MODE=1` → ชุดทดสอบไม่ผ่าน ≥ 3 กติกา (R1–R4 · G3–G6) | — | TC-BUG-1 |

การให้คะแนน: V2–V5 ถูก 3 จุดได้ 2 · ผิด 1 จุดได้ 1 · V13 ส่วนละ 1 · ข้ออื่นได้เมื่อผ่านทุกเงื่อนไข · `/api/health`
ไม่ตอบใน 600 วินาที → หมวด V ได้ 0
