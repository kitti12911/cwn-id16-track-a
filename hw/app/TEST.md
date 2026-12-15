# TEST · BloodCount (problem 09, track A, `hw-16a-j6fpzs`) · B12 integrate + test

yolo2 ran this on 2026-12-15 (UTC+7, 20:14–20:50) inside the shared agent container. Docker is the host engine (client
29.9.1, Compose v5.6.0). Every compose command used `COMPOSE_PROJECT_NAME=id16a` / `-p id16a`. Every step that binds a
port ran inside `flock /workspace/plans/.ports.lock` and ended with `docker compose -p id16a down -v` in the same lock.
The real compose stack ran (web · db · nginx · mock-ai-0 · mock-ai-1); no local processes stood in for it. Each number
below is copied from the command output.

Tools: Node 22.23.3 · npm 12.2.0 · Python 3.12.3 · pytest 9.2.0 · vitest 2.1.9 · Playwright 1.64.0.
`.env` = `.env.example` (`diff -q` printed `.env == .env.example`): `PROBLEM=09`, `STUDENT_TAG=hw-16a-j6fpzs`,
`AI_MODE=mock`, `BUG_MODE=0`, `MOCK_DELAY_MS=200`, `DISPATCH_CONCURRENCY=8`.

## Summary

| Check | Result |
| --- | --- |
| Port 3430 free before each `up` | free on the first check every time (no wait) |
| `docker compose -p id16a build --no-cache` | **exit 0, 49 s** |
| `docker compose -p id16a up -d --build` → `/api/health` | **200 `{"status":"ok"}` after 13 s** (step A) · 12 s (B1) · 12 s (B2) · limit 600 s |
| vitest (`web/`) | **296 passed** (7 files), 2.37 s |
| `tsc --noEmit`: web · conformance · e2e specs | **0 errors** all three |
| pytest (`ai/tests`, full, under lock) | **271 passed, 5 skipped**, 1 warning, 54.89 s |
| Dashboard (`dashboard/`, `npm test`) | **7/7 pass**, exit 0 |
| Conformance `PROBLEM=09` (`tests/conformance`) | **18 passed, 1 skipped** (3.3 m) · V1–V17 pass · V18 skipped (problem 06 only) |
| V17 (`BUG_MODE=1` via compose override) | `rules failing with BUG_MODE=1: G3 G4 G6` → pass (≥ 3) |
| e2e `tests/e2e` (min + rules, TC-BUG-1 excluded) | **47/47 passed** (5.8 m): 21 TEST-PLAN 4.1 + 26 TEST-PLAN 4.2 |
| e2e TC-BUG-1 (`BUG_MODE=1`, same runner over 4.1–4.2) | **passed** (6.0 m): 47 TCs · 44 passed · 3 failed = G3 G4 G6 |
| `ai/box/*.sh` `bash -n` · `run_16a.sh plan` (dry run) | ok · exit 0 |
| After the last step | 0 id16a containers, 0 id16a volumes |

**EC-1** (4.1 = 20/20, plus TC-MOCK-1 = 21/21) ✔ · **EC-2** (mock TCs ≥ 46/48): 48/48 (47 + TC-BUG-1) ✔ · **EC-3**
V1–V17 = 17/17 ✔ · **EC-4** BUG_MODE 3/3 rules ✔. TC-GPU-1 / EC-5 need the GPU box, so they were not run here.

**Fixes:** none were needed. No test showed a real bug, so no other block's files changed. B12 wrote only this file.

## Step A · compose up + conformance + dashboard (one locked step, 197 s conformance)

```text
port 3430 free (check 1)
.env == .env.example
health={"status":"ok"} total_s=13
db Up 7 seconds (healthy) · mock-ai-0 Up 8 seconds · mock-ai-1 Up 7 seconds · nginx Up 7 seconds · web Up 2 seconds
[conformance] PROBLEM=09 fixtures → /workspace/plans/id16a/app/tests/conformance/fixtures-out/09
Running 19 tests using 1 worker
[conformance] problem 09 BloodCount · track A · image · http://127.0.0.1:3430
  ✓   1 V1 health · 4 logins · wrong password · normal item OK (18.9s)
  ✓   2 V2 R1 edge values (adapter boundaryCases) (3.1s)
  ✓   3 V3 R2 edge values (adapter boundaryCases) (3.0s)
  ✓   4 V4 R3 edge values (adapter boundaryCases) (3.0s)
  ✓   5 V5 R4 edge values (adapter boundaryCases) (3.0s)
  ✓   6 V6 G7 several conditions → most important status (3.1s)
  ✓   7 V7 G1 batch 30 / 31 · G2 item at the limit / over (6.9s)
  ✓   8 V8 G3 urgent 5 accepted · 6 rejected · data-urgent (4.8s)
  ✓   9 V9 G4 urgent 4 : normal 1 by data-seq (5.8s)
  ✓  10 V10 G5 fail2 → 3 attempts OK · poison → ERROR 3 attempts (7.2s)
  ✓  11 V11 G6 200 pending accepted · 201 → 429 Retry-After 60 · urgent accepted (8.6s)
  ✓  12 V12 G8 override: reviewer only · reason 9 / 10 / 11 · original status kept (9.1s)
  ✓  13 V13 (1) G9 G10 ok_rate and red at 3 edge values · INVALID / ERROR not counted · follows override (15.8s)
  ✓  14 V13 (2) G11 CSV columns and numbers match report-row (8.4s)
  ✓  15 V14 G12 staff2 cannot see U1 · admin1 cannot submit / override · staff1 cannot open /telemetry (12.8s)
  ✓  16 V15 30 items → 2 upstream-rows with data-count > 0 · nginx_access.log has 2 upstreams (8.0s)
  ✓  17 V16 docker compose stop mock-ai-1 → 20 items all final, none ERROR (23.5s)
  -  18 V18 batch-summary: counts per status + top 3 summaries (06 TC-SUM-1)
[V17] rules failing with BUG_MODE=1: G3 G4 G6
  ✓  19 V17 BUG_MODE=1 → at least 3 rules (R1–R4, G3–G6) fail (48.9s)
  1 skipped
  18 passed (3.3m)
conformance exit=0 secs=197
dashboard: # tests 7 · # pass 7 · # fail 0 · duration_ms 90161 → exit=0
Volume id16a_dbdata Removed · Network id16a_default Removed
```

The skip is V18, which belongs to problem 06 only (the test skips itself for other problems); it is not a failure.

## Step B1 · e2e TEST-PLAN 4.1 + 4.2 (347 s)

`cd tests/e2e && PW_VIDEO=off ./node_modules/.bin/playwright test --grep-invert 'TC-BUG-1'` after a fresh `up`
(health 12 s). Video was off to keep the locked step short. GIF evidence needs a later recorded run (default
`PW_VIDEO`).

```text
  ✓   1 TC-R1-1 rbc 11 · plt 1 · wbc = 1 · r11_w1_p1.jpg → OK (5.9s)
  ✓   2 TC-R1-2 wbc = 2 · r11_w2_p1.jpg → WARN (5.5s)
  ✓   3 TC-R1-3 wbc = 3 · r11_w3_p1.jpg → ALERT (5.4s)
  ✓   4 TC-R1-4 wbc = 4 · r11_w4_p1.jpg → ALERT (5.4s)
  ✓   5 TC-R2-1 rbc 11 · wbc 1 · plt = 3 · r11_w1_p3.jpg → OK (5.4s)
  ✓   6 TC-R2-2 plt = 4 · r11_w1_p4.jpg → WARN (5.4s)
  ✓   7 TC-R2-3 plt = 5 · r11_w1_p5.jpg → WARN (5.4s)
  ✓   8 TC-R3-1 wbc 1 · plt 1 · rbc = 4 · r4_w1_p1.jpg → ALERT (5.5s)
  ✓   9 TC-R3-2 rbc = 5 · r5_w1_p1.jpg → WARN (5.4s)
  ✓  10 TC-R3-3 rbc = 6 · r6_w1_p1.jpg → WARN (5.5s)
  ✓  11 TC-R3-4 rbc = 7 · r7_w1_p1.jpg → WARN (5.4s)
  ✓  12 TC-R3-5 rbc = 8 · r8_w1_p1.jpg → OK (5.4s)
  ✓  13 TC-R3-6 rbc = 9 · r9_w1_p1.jpg → OK (5.4s)
  ✓  14 TC-R4-1 T = 0 · r0_w0_p0.jpg → INVALID (5.4s)
  ✓  15 TC-R4-2 T = 1 → ALERT (R3) · r0_w1_p0.jpg → ALERT (5.4s)
  ✓  16 TC-R4-3 T = 39 · r37_w1_p1.jpg → OK (5.4s)
  ✓  17 TC-R4-4 T = 40 · r38_w1_p1.jpg → OK (5.4s)
  ✓  18 TC-R4-5 T = 41 · r39_w1_p1.jpg → INVALID (5.4s)
  ✓  19 TC-R4-6 T = 2 (above T = 1) → ALERT (R3) · r0_w1_p1.jpg → ALERT (5.3s)
  ✓  20 TC-PRI-1 T 42 + wbc 3 → INVALID (G7) · r39_w3_p0.jpg → INVALID (5.4s)
  ✓  21 TC-MOCK-1 name not in the mock format → OK (default r12_w1_p1) · slide.jpg → OK (5.4s)
  ✓  22 TC-SYS-1 health 200 {"status":"ok"} · build-stamp on every page (tag · mock · commit · UTC) (8.7s)
  ✓  23 TC-AUTH-1 4 accounts log in · wrong password → login-error, no session (12.2s)
  ✓  24 TC-UI-1 300 result-rows on one page, newest batch on top · report-date = today Asia/Bangkok (15.3s)
  ✓  25 TC-G1-1 normal batch of 30 accepted · 30 rows final within 60 s (4.4s)
  ✓  26 TC-G1-2 batch of 31 and batch of 0 rejected · submit-error · no rows (3.3s)
  ✓  27 TC-G2-1 image of exactly 5 MB (5,242,880 bytes) accepted → OK (3.6s)
  ✓  28 TC-G2-2 one image 1 byte over 5 MB / one text file → whole batch rejected · no rows (4.1s)
  ✓  29 TC-G3-1 urgent batch of 5 accepted · every row data-urgent="true" (3.1s)
  ✓  30 TC-G3-2 urgent batch of 6 rejected · submit-error · no rows (4.1s)
  ✓  31 TC-G4-1 urgent 4 : normal 1 by data-seq (paused → normal 10 → urgent 5 → urgent 5 → resume) (5.7s)
  ✓  32 TC-G4-2 no normal waiting → urgent picked back to back (data-seq 1–10 all urgent) (4.9s)
  ✓  33 TC-G5-1 fail2 → OK after 3 attempts · ok → 1 attempt (7.1s)
  ✓  34 TC-G5-2 poison → ERROR after 3 attempts · rest of the batch done · resubmit = new item (5.9s)
  ✓  35 TC-G6-1 P + n = 199 and 200 accepted · 201 → 429 Retry-After 60 · telemetry-pending 200 (8.4s)
  ✓  36 TC-G6-2 queue full (pending 200) → urgent 5 still accepted · normal 9 → 429 Retry-After 120 (5.1s)
  ✓  37 TC-G8-1 override reason 9 → override-error · 10 · 11 → OK · data-original-status WARN (8.3s)
  ✓  38 TC-G8-2 staff1 cannot override: no override-open · POST /api/override → 403 (4.4s)
  ✓  39 TC-G9-1 ok_rate: INVALID / ERROR not counted · NA · follows override (U1 70.0 → 80.0 · U2 NA none) (9.1s)
  ✓  40 TC-G9-2 half up at the midpoint: 277 OK + 123 WARN = 69.25 % → 69.3 · red (17.4s)
  ✓  41 TC-G10-1 0.1 below the threshold: 51 OK + 22 WARN → 69.9 · red (7.9s)
  ✓  42 TC-G10-2 at the threshold: 7 OK + 3 WARN → 70.0 · none (5.4s)
  ✓  43 TC-G10-3 0.1 above the threshold: 47 OK + 20 WARN → 70.1 · none (6.8s)
  ✓  44 TC-G11-1 CSV header date,unit,total,ok,warn,alert,invalid,error,ok_rate · every cell = report-row (7.4s)
  ✓  45 TC-G12-1 roles: staff2 no U1 · staff1 no /telemetry · admin1 no submit / override / report · reviewer1 both units (11.2s)
  ✓  46 TC-LB-1 30 items → 2 upstream-rows data-count > 0 · nginx_access.log has 2 upstreams, last field = STUDENT_TAG (7.8s)
  ✓  47 TC-FO-1 stop mock-ai-1 → 20 + 1 items final, no ERROR · /telemetry mock-ai-1 down · mock-ai-0 up (48.5s)
  47 passed (5.8m)
e2e(no BUG-1) exit=0 secs=347
```

TC-G1-1: 30 rows final in 4.4 s for the whole test, against a 60 s limit. TC-FO-1 stopped and restarted only
`id16a`'s `mock-ai-1`.

## Step B2 · TC-BUG-1 (358 s)

`playwright test -g 'TC-BUG-1'` after a fresh `up` (health 12 s). The test recreated `web` with `BUG_MODE=1` (compose
override, `-p id16a`), ran the same config over every 4.1–4.2 TC except BUG-1/GPU-1, then put `web` back to
`BUG_MODE=0`.

```text
[TC-BUG-1]
BUG_MODE=1 · 47 Test Cases · 44 passed · 3 failed
rules failing (R1–R4 · G3–G6): G3 G4 G6 (3)
TC-G3-2 failed: Error: urgent 6 accepted (HTTP 200)
TC-G4-1 failed: Error: U/N by data-seq
TC-G6-1 failed: Error: P + n = 201 accepted (HTTP 200)
  ✓  1 TC-BUG-1 BUG_MODE=1 → same runner over 4.1–4.2 (not BUG-1, GPU-1) → ≥ 3 rules of R1–R4 · G3–G6 fail (5.9m)
  1 passed (6.0m)
e2e BUG-1 exit=0 secs=358
```

This matches BUGS-SECRET.md (BUG-G3 · BUG-G4 · BUG-G6) exactly. All other rules still passed under `BUG_MODE=1`.

## Step C · pytest (`ai/tests`, full suite under lock)

```text
271 passed, 5 skipped, 1 warning in 54.89s
pytest exit=0 secs=55
```

Skips (`-rs`), because these GPU-box packages are not installed in this container:
`test_train.py:122` `datasets` · `test_train.py:313` `ultralytics` · `test_train.py:387` `peft` ×3. The warning is
Starlette's `httpx` deprecation from `fastapi.testclient`. `test_serve_cluster.py`, which the board reported as flaky
under load, passed in this run.

## Unit and type checks (no ports, no lock)

```text
web$ npx vitest run      →  Test Files  7 passed (7) · Tests  296 passed (296) · Duration 2.37s
web$ npx tsc --noEmit    →  exit 0
tests/conformance$ npx tsc --noEmit -p .   →  exit 0
tests/e2e$ tsc --noEmit --strict … min.spec.ts rules.spec.ts   →  exit 0
```

## nginx log (mock mode, from `logs/nginx_access.log`, format SPEC §4)

```text
b62f7f564baa817246879170d933f728|1797341846.981|172.18.0.2:8101|0.202|0.202|200|POST|/v1/detect|hw-16a-j6fpzs
6696bb1d1ef79dc2a22904fc4593a4d9|1797341821.767|172.18.0.4:8201, 172.18.0.2:8101|5.004, 0.202|5.206|200|POST|/v1/detect|hw-16a-j6fpzs
```

The last field is `STUDENT_TAG`. The mock upstreams are `:8101` (mock-ai-0) and `:8201` (mock-ai-1). The second line
is a failover retry during TC-FO-1/V16.

## Open items (not test failures; for the owner)

1. **Train settings conflict:** `ai/box/run_16a.sh` follows `decisions/train-settings.md` (40 epochs, nbs 64,
   max-minutes 47), not the B07 judge pick (200 epochs, nbs 32, max-minutes 50). The dry run shows
   `--epochs 40 --nbs 64 --max-minutes 47`. The owner must pick one. Only `TRAIN_ARGS`/`TRAIN_MAX_MIN` change.
2. **Hidden set count:** repo `docs/TEST-DATA.md` L105 and REQUIREMENTS NFR-02 say 100 hidden images. The problem
   file L107 and the T0 kit say 36, and the code uses 36 (`HIDDEN_COUNT`). The docs are outside `app/`.
3. **Not run here:** TC-GPU-1 / EC-5 (needs the 2× RTX 4090 box) and the GIF evidence (EC-6). For GIFs, re-run the
   e2e and conformance suites with video on, then `dashboard/tc_gifs.mjs`.
