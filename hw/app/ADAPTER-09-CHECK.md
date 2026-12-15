# ADAPTER-09-CHECK · BloodCount (block B02)

Audit of `web/problems/p09.ts` and `ai/problems/p09.py` against `ref/problems/09_bloodcount.md` (§2, §4, §5, §6, §8, §9),
the repo `hw/docs/TEST-DATA.md` §1–§2 and `hw/docs/BUGS-SECRET.md`. "L" = line of the problem file.

## Settled decision (owner, after run 1) · answer schema 0–999 and mock names

Counts are integers 0–999 by the §4 answer schema (L145–149). So a mock file name with **any count above 999**
(e.g. `r1000_w1_p1.jpg`, `r11_w1000_p1.jpg`, `r11_w1_p1000_a.jpg`) is **not a valid mock name in both adapters** and is
handled like any other non-mock name (L163: other name = `r12_w1_p1` → `OK`). 999 is the last valid count
(`r999_w1_p1.jpg` → 999·1·1 → `INVALID` by R4 T 1001). This overrides the literal `\d+` of TEST-DATA L11
(review round 2 asked to keep 1000 boxes; the owner settled it the other way). A raw model output with > 999 boxes
of a class cannot be converted → `answer` null → `ERROR` (brief L470); unreachable with YOLO `max_det` 300.

Boundary tests for the decision, one per side:
- web: `p09.test.ts` › `SCHEMA-1 rbc = 999 at (T 1001, R4)` (valid) and `SCHEMA-2 rbc = 1000 above → r12_w1_p1` (not a mock name)
- python: `test_p09_rules.py::test_mock_name_schema_0_999[MOCK-999 rbc = 999 at (valid)]` and
  `[MOCK-1000 rbc = 1000 above (not a mock name)]`, plus `test_mock_names_match_web_parse_and_mock_raw`
  (Python `mock_counts` == web `parseMockName`, and Python `to_answer(web mockRaw)` == same counts, for every name)

## Changes (real differences only)

| # | File | Was | Now | Source |
| --- | --- | --- | --- | --- |
| 1 | `ai/problems/p09.py:14` | `HIDDEN_COUNT = 100` | `36` | L107 "ชุดวัดผลลับ 36 ภาพ" · `ref/t0_kit/README.md` L24 `hidden_eval_p09_bloodcount.zip` 36 ภาพ (only used in COMPARE.md text) |
| 2 | `web/problems/p09.ts` BOUNDARY | 24 rows | + `r6_w1_p4` → `WARN` · `r11_w3_p4` → `ALERT` (26 rows) | TEST-DATA §2 extra points (L51–53 of TEST-DATA) |
| 3 | `web/tests/unit/problems.test.ts` (09 TABLE) | 23 rows | + the 2 rows above + 4 SCHEMA rows (length check) | same · L147–149 |
| 4 | `web/problems/p09.ts:20–37` | mock `r1000_w1_p1.jpg` → `rbc: 1000`; `toAnswer` had no upper limit | `COUNT_MAX = 999`: a mock name with any count > 999 is "another name" → `r12_w1_p1`; `toAnswer` returns `null` when a count is > 999 (→ `ERROR`) | L147–149 answer schema 0–999 · L162–163 other name = `r12_w1_p1` · brief L470 (cannot be converted → `answer` null, counted wrong) |
| 5 | `ai/problems/p09.py:17, 59–60` | `to_answer` allowed counts > 999 | same `COUNT_MAX = 999` → `None` (same as web, checked by `test_answers.py` parity) | same |
| 6 | `web/problems/p09.ts` BOUNDARY | 26 rows | + 4 SCHEMA rows (`r999_w1_p1` → `INVALID`, `r1000_w1_p1` · `r11_w1000_p1` · `r11_w1_p1000` → `OK`) = 30 | L147–149 |
| 7 | `ai/problems/p09.py:26–39` (run 2) | no mock-name rule on the Python side | `mock_counts(name)` = web `parseMockName` (same regex, ASCII digits, JS `$`/`.` semantics, same `baseName`, count > 999 → `r12_w1_p1`) so the owner decision holds in both adapters | L160–163 · L147–149 · owner decision |

No change needed: R1–R4/G7 logic, mock format/default, 3 sub-threshold boxes, `conf ≥ conf_threshold`, class-name mapping,
metrics, SLO, red threshold. BUG_MODE bugs are G3/G4/G6 only (`web/lib/rules/bugs.ts`), so p09 `rules()` correctly ignores `bug`
(every boundary test runs with bug = false and true).

## Rule → problem file line → code → test

Web tests: `web/tests/unit/p09.test.ts` (new, `09 BloodCount · TEST-DATA §2 boundary rows › <name>`) and
`web/tests/unit/problems.test.ts` (`09 BloodCount …`). Python: `ai/tests/test_p09_rules.py` (new), `test_answers.py`, `test_metrics.py`.

| Rule | L | Code | Tests |
| --- | --- | --- | --- |
| class map `rbc/wbc/plt` = `RBC/WBC/Platelets` by NAME | 109–115, 140 | p09.ts:7–14 · p09.py:16, 120–132 | `red threshold 70.0 · meta` · `test_constants_match_problem_file` · `test_label_truth_maps_by_class_name` |
| answer = boxes with `conf ≥ conf_threshold` | 141 | p09.ts:33–37 (`countBoxesAnswer`) · p09.py:42–61 | `§4 answer = boxes with conf ≥ conf_threshold` · `test_to_answer_counts_conf_at_threshold` · `test_answers.py` 09 rows |
| mock `r<rbc>_w<wbc>_p<plt>`, suffix ok, else `r12_w1_p1` | 160–163 | p09.ts:17–30 · p09.py:26–39 | `mock name format…` · `TC-MOCK-1 bad name → r12_w1_p1` · `test_mock_name_schema_0_999[TC-MOCK-1 slide.jpg · suffix allowed]` · `test_mock_names_match_web_parse_and_mock_raw` |
| answer schema `rbc`·`wbc`·`plt` integer 0–999 | 147–149 · brief L470 | p09.ts:21, 28, 35 · p09.py:17, 37, 59–60 | rows SCHEMA-1…4 (mock) · `test_mock_name_schema_0_999[MOCK-999 …/MOCK-1000 …]` · `SCHEMA-5…8` toAnswer · `SCHEMA-6 answer null → ERROR` · `a suffix does not bypass the limit` · `test_to_answer_schema_0_999[SCHEMA-5…8]` · `test_status_at_schema_max_is_invalid` |
| mock 3 uncounted boxes 0.15 · 0.2499 · 0.10 | TEST-DATA L13 | p09.ts:59–61 | `mock adds exactly 3 uncounted boxes…` · every row asserts the counted answer |
| R1 `wbc` = 2 → WARN · ≥ 3 → ALERT | 169–170 | p09.ts:78–79 · p09.py:71–74 | rows TC-R1-1…4 |
| R2 `plt` ≥ 4 → at least WARN | 171 | p09.ts:80 · p09.py:75–76 | rows TC-R2-1…3 · `G7 R2 "at least WARN" keeps R1 ALERT` |
| R3 5 ≤ `rbc` ≤ 7 → WARN · < 5 → ALERT | 172–173 | p09.ts:81–82 · p09.py:77–80 | rows TC-R3-1…6 |
| R4 T = 0 or T > 40 → INVALID | 174 | p09.ts:83 · p09.py:81–82 | rows TC-R4-1…6 |
| none → OK | 176 | `worstStatus` default `OK` · p09.py:70 | TC-R1-1, TC-R3-5 … |
| G7 INVALID > ALERT > WARN > OK | 190 | p09.ts:84 · p09.py:83–85 | TC-PRI-1 · `G7 R1 ALERT beats R3 WARN` · `G7 R2 WARN + R3 WARN` · `G7 R2 "at least WARN"…` |
| null answer → ERROR (G5 path) | brief L470 | `statusFor` | `mock raw: counted boxes…` (`ERROR`) · `p09.status(None) is None` |
| G10 red: ok_rate < 70.0 | 192 | p09.ts:135 · p09.py:15 | `red threshold 70.0 · meta` · `test_constants_match_problem_file` |
| §6 status_agreement / wape_* / acc_wbc, 1 dp, null = mismatch + 0 counts | 196–215 | ai/eval/metrics.py:124–146 | `test_p09_hand_example` (50.0 · 7.1 · 20.0 · 42.9 · 75.0) · `test_p09_null_answer_disagrees_and_counts_zero` · `test_metrics_wape_rounds_half_up` |
| §2 Train 255 · Val 73 · hidden 36 | 102–107 | p09.py:14, 96 | `test_constants_match_problem_file` |
| §3 yolo11s.pt · baseline epoch 3 · ≥ 10 epochs | 127–132 | p09.py:92–98 | `test_constants_match_problem_file` |
| §8 SLO p95 ≤ 500 ms · error < 1 % | 231–232 | p09.py:18 | `test_constants_match_problem_file` |

## Boundary rows (one test each; web name = pytest id)

| TC | L | File | rbc·wbc·plt | Expect | vitest (`p09.test.ts`) | pytest (`test_boundary_row[...]`) |
| --- | --- | --- | --- | --- | --- | --- |
| TC-R1-1 | 182, 240 | r11_w1_p1 | 11·1·1 | OK | `TC-R1-1 wbc = 2 below` | `TC-R1-1` |
| TC-R1-2 | 182–183, 240 | r11_w2_p1 | 11·2·1 | WARN | `TC-R1-2 wbc = 2 at / wbc = 3 below` | `TC-R1-2` |
| TC-R1-3 | 182–183, 240 | r11_w3_p1 | 11·3·1 | ALERT | `TC-R1-3 wbc = 2 above / wbc = 3 at` | `TC-R1-3` |
| TC-R1-4 | 183, 240 | r11_w4_p1 | 11·4·1 | ALERT | `TC-R1-4 wbc = 3 above` | `TC-R1-4` |
| TC-R2-1 | 184, 241 | r11_w1_p3 | 11·1·3 | OK | `TC-R2-1 plt = 4 below` | `TC-R2-1` |
| TC-R2-2 | 184, 241 | r11_w1_p4 | 11·1·4 | WARN | `TC-R2-2 plt = 4 at` | `TC-R2-2` |
| TC-R2-3 | 184, 241 | r11_w1_p5 | 11·1·5 | WARN | `TC-R2-3 plt = 4 above` | `TC-R2-3` |
| TC-R3-1 | 186, 242 | r4_w1_p1 | 4·1·1 | ALERT | `TC-R3-1 rbc = 5 below` | `TC-R3-1` |
| TC-R3-2 | 186, 242 | r5_w1_p1 | 5·1·1 | WARN | `TC-R3-2 rbc = 5 at` | `TC-R3-2` |
| TC-R3-3 | 186, 242 | r6_w1_p1 | 6·1·1 | WARN | `TC-R3-3 rbc = 5 above` | `TC-R3-3` |
| TC-R3-4 | 185, 242 | r7_w1_p1 | 7·1·1 | WARN | `TC-R3-4 rbc = 8 below` | `TC-R3-4` |
| TC-R3-5 | 185, 242 | r8_w1_p1 | 8·1·1 | OK | `TC-R3-5 rbc = 8 at` | `TC-R3-5` |
| TC-R3-6 | 185, 242 | r9_w1_p1 | 9·1·1 | OK | `TC-R3-6 rbc = 8 above` | `TC-R3-6` |
| TC-R4-1 | 188, 243 | r0_w0_p0 | 0·0·0 | INVALID | `TC-R4-1 T = 1 below (T 0)` | `TC-R4-1` |
| TC-R4-2 | 188, 243 | r0_w1_p0 | 0·1·0 | ALERT | `TC-R4-2 T = 1 at (T 1, R3)` | `TC-R4-2` |
| TC-R4-3 | 187, 243 | r37_w1_p1 | 37·1·1 | OK | `TC-R4-3 T = 40 below (T 39)` | `TC-R4-3` |
| TC-R4-4 | 187, 243 | r38_w1_p1 | 38·1·1 | OK | `TC-R4-4 T = 40 at (T 40)` | `TC-R4-4` |
| TC-R4-5 | 187, 243 | r39_w1_p1 | 39·1·1 | INVALID | `TC-R4-5 T = 40 above (T 41)` | `TC-R4-5` |
| TC-R4-6 | 188 | r0_w1_p1 | 0·1·1 | ALERT | `TC-R4-6 T = 1 above (T 2, R3)` | `TC-R4-6` |
| TC-PRI-1 | 190, 244 | r39_w3_p0 | 39·3·0 | INVALID | `TC-PRI-1 R4 INVALID beats R1 ALERT (T 42)` | `TC-PRI-1` |
| G7 | 190 | r6_w3_p1 | 6·3·1 | ALERT | `G7 R1 ALERT beats R3 WARN` | `G7-r6_w3_p1` |
| G7 | TEST-DATA L52 | r6_w1_p4 | 6·1·4 | WARN | `G7 R2 WARN + R3 WARN` | `G7-r6_w1_p4` |
| R2 + G7 | 171, TEST-DATA L53 | r11_w3_p4 | 11·3·4 | ALERT | `G7 R2 "at least WARN" keeps R1 ALERT` | `G7-r11_w3_p4` |
| TC-MOCK-1 | 163, 245 | slide.jpg | 12·1·1 | OK | `TC-MOCK-1 bad name → r12_w1_p1` | `TC-MOCK-1` |
| SCHEMA-1 | 147, 174 | r999_w1_p1 | 999·1·1 | INVALID | `SCHEMA-1 rbc = 999 at (T 1001, R4)` | `test_mock_name_schema_0_999[MOCK-999 rbc = 999 at (valid)]` · `test_status_at_schema_max_is_invalid` |
| SCHEMA-2 | 147, 163 | r1000_w1_p1 | 12·1·1 | OK | `SCHEMA-2 rbc = 1000 above → r12_w1_p1` | `test_mock_name_schema_0_999[MOCK-1000 rbc = 1000 above (not a mock name)]` |
| SCHEMA-3 | 148, 163 | r11_w1000_p1 | 12·1·1 | OK | `SCHEMA-3 wbc = 1000 above → r12_w1_p1` | `test_mock_name_schema_0_999[MOCK-1000 wbc]` |
| SCHEMA-4 | 149, 163 | r11_w1_p1000 (`_a`) | 12·1·1 | OK | `SCHEMA-4 plt = 1000 above → r12_w1_p1` · `a suffix does not bypass the limit` | `test_mock_name_schema_0_999[MOCK-1000 plt suffix]` |
| SCHEMA-5 | 147 | raw 999 RBC boxes | 999·0·0 | (answer) | `SCHEMA-5 999 RBC boxes at` | `test_to_answer_schema_0_999[SCHEMA-5]` |
| SCHEMA-6 | 147, brief 470 | raw 1000 RBC boxes | null | ERROR | `SCHEMA-6 1000 RBC boxes above` · `SCHEMA-6 answer null → ERROR` | `test_to_answer_schema_0_999[SCHEMA-6]` |
| SCHEMA-7 | 148, brief 470 | raw 1000 WBC boxes | null | ERROR | `SCHEMA-7 1000 WBC boxes above` | `test_to_answer_schema_0_999[SCHEMA-7]` |
| SCHEMA-8 | 149, brief 470 | raw 1000 Platelets boxes | null | ERROR | `SCHEMA-8 1000 Platelets boxes above` | `test_to_answer_schema_0_999[SCHEMA-8]` |

Each vitest row runs mock → JSON → toAnswer → statusFor with `bug` false and true, and asserts the counted answer.
`every row is in p09.boundaryCases with the same status` ties the table to the adapter.

## Runs (2026-12-15, run 2 after the owner decision)

- `cd web && npx vitest run` → 7 files, **296 passed**. `npx tsc --noEmit` clean.
- `flock /workspace/plans/.ports.lock … python3 -m pytest -q ai/tests` (full suite, then `docker compose -p id16a down -v`
  in the same lock) → **253 passed, 5 skipped** (245 + 8 new in `test_p09_rules.py`: 7 mock-name rows + web parity).
  The `test_serve_cluster.py` startup failures seen once by the reviewer (port contention under parallel load) did not occur.

## Open notes (not fixed here, outside app/ or other blocks)

- Repo `hw/docs/TEST-DATA.md` §5 L105 says `hidden_eval/` **100** ภาพ; problem file L107 and t0_kit say **36**. The repo doc should be fixed by its owner.
- Repo `hw/docs/TEST-DATA.md` §1 L11 regex `\d+` should note the owner decision (count > 999 = not a mock name → `r12_w1_p1`); doc owner.

## Later (edge cases the problem file and TEST-DATA do not name; not blockers)

- Leading zeros `r0999_w1_p1` → 999 (valid, same in both adapters, covered by the parity test); `r00…01000` → not a mock name.
- Non-ASCII digits (`r๑_w1_p1`) are not digits for the mock (JS `\d` is ASCII; Python uses `[0-9]`).
- Upper-case `R11_W1_P1.jpg` is not a mock name (regex is case-sensitive, as TEST-DATA L11) → `r12_w1_p1`.
- Upper-case / long extensions (`.JPG`, `.jpeg`) are cut by `baseName`; double extensions (`a.tar.jpg`) keep `a.tar`.
- Raw boxes with an unknown class name are ignored (not counted, answer still valid); a box with a non-numeric `conf` → `null`.
- Hidden-set truth with > 999 boxes of a class is impossible for BCCD (max RBC 25) and is not checked.
