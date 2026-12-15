# D1 · D4 · D5 · คำตอบของ AI (ข้อ 16a)

## D1 · สำรวจ (`yolo1`) · คำตอบสุดท้ายของ agent ทุกตัวอักษร

I filled all 24 rows of `test/EXPLORATION.md` and every one matches its expected result, so there are no mismatches. I didn't change the "ผลที่คาด" column, the date now reads 15 ธ.ค. 2569, and the `{{COMMIT}}` placeholder is still there because you only asked me to fill the date.

The summary table has one row saying all 24 rows match, plus three low-severity notes (none of them breaks a rule):
- **F-1 (CH-2):** when the queue is full (HTTP 429), the error message on `/submit` says "ลองใหม่ใน N วินาที" twice. The API message already contains it and the page adds it again from `retryAfter`.
- **F-2 (CH-3):** after two overrides, `/results` and `/api/results` show only the latest one. The full two-row history exists only in the `overrides` table, which I read straight from the database.
- **F-3 (CH-5):** I couldn't truly stop `mock-ai-1` halfway through a 30-image batch. In two of three tries the stop took about 10.6 s and the batch finished first.
  - In the third try the container was already down when the batch started. All 30 came back `OK` with no `ERROR`, 4 items were rerouted to the other upstream (about 5.2 s each), and `mock-ai-1` showed `down` about 6 s later.
  - The row records this rather than a stop in the middle of the batch.
  - On CH-5 row 3: the first 10 images after restarting `mock-ai-1` all went to the other upstream, so it stayed `down`. It went back to `up` only on a second 10-image batch about 10 s later, which I added.

Two things to know:
- A slip in one of my commands created an empty file `app/h.sh`. I deleted it, so the app folder is as it was.
- The test database still holds the data from my last runs. I didn't reset it at the end.

`mock-ai-1` is running again, all five containers are up, and all browser sessions are closed.

rows filled 24/24, mismatches 0

## D4 · Playwright

ผลรายข้อและ GIF: [test/TEST-REPORT.md](../../test/TEST-REPORT.md) · ผลดิบ [test/evidence/results.json](../../test/evidence/results.json) · [run.log](../../test/evidence/run.log)

## D5 · Bug Hunt (`yolo2`) · คำตอบสุดท้ายของ agent ทุกตัวอักษร




  1) [chromium] › rules.spec.ts:472:5 › TC-G3-2 urgent batch of 6 rejected · submit-error · no rows 

    Error: urgent 6 accepted (HTTP 200)

    expect(received).toBe(expected) // Object.is equality

    Expected: false
    Received: true

      474 |   try {
      475 |     const r = await submitBatch(s.page, imgs(range(1, 6).map((i) => `r11_w1_p1_u${i}.jpg`)), true);
    > 476 |     expect(r.accepted, `urgent 6 accepted (HTTP ${r.status})`).toBe(false);
          |                                                                ^
      477 |     expect(r.error, 'submit-error').not.toBe('');
      478 |     await sleep(1000);
      479 |     expect((await resultRows(s.page)).length, 'rows after the rejected urgent batch').toBe(0);
        at /workspace/plans/repo-16a/hw/test/e2e/rules.spec.ts:476:64

    attachment #1: screenshot (image/png) ──────────────────────────────────────────────────────────
    test-results/rules-TC-G3-2-urgent-batch-15d35-ed-·-submit-error-·-no-rows-chromium/test-failed-1.png
    ────────────────────────────────────────────────────────────────────────────────────────────────

    Error Context: test-results/rules-TC-G3-2-urgent-batch-15d35-ed-·-submit-error-·-no-rows-chromium/error-context.md

    attachment #3: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/rules-TC-G3-2-urgent-batch-15d35-ed-·-submit-error-·-no-rows-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/rules-TC-G3-2-urgent-batch-15d35-ed-·-submit-error-·-no-rows-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  2) [chromium] › rules.spec.ts:492:5 › TC-G4-1 urgent 4 : normal 1 by data-seq (paused → normal 10 → urgent 5 → urgent 5 → resume) 

    Error: U/N by data-seq

    expect(received).toBe(expected) // Object.is equality

    Expected: "UUUUNUUUUNUUNNNNNNNN"
    Received: "UUUUUNUUUUUNNNNNNNNN"

      509 |     const pattern = order.map((x) => (x.urgent === 'true' ? 'U' : 'N')).join('');
      510 |     note(`pick order: ${pattern}`);
    > 511 |     expect(pattern, 'U/N by data-seq').toBe('UUUUNUUUUNUUNNNNNNNN');
          |                                        ^
      512 |     const short = (x: Row) => x.item.replace(/^r11_w1_p1_|\.jpg$/g, '');
      513 |     expect(order.map(short), 'items by data-seq (TEST-DATA)').toEqual([
      514 |       'u01', 'u02', 'u03', 'u04', 'n01', 'u05', 'u06', 'u07', 'u08', 'n02', 'u09', 'u10',
        at /workspace/plans/repo-16a/hw/test/e2e/rules.spec.ts:511:40

    attachment #1: screenshot (image/png) ──────────────────────────────────────────────────────────
    test-results/rules-TC-G4-1-urgent-4-nor-77479-gent-5-→-urgent-5-→-resume--chromium/test-failed-1.png
    ────────────────────────────────────────────────────────────────────────────────────────────────

    Error Context: test-results/rules-TC-G4-1-urgent-4-nor-77479-gent-5-→-urgent-5-→-resume--chromium/error-context.md

    attachment #3: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/rules-TC-G4-1-urgent-4-nor-77479-gent-5-→-urgent-5-→-resume--chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/rules-TC-G4-1-urgent-4-nor-77479-gent-5-→-urgent-5-→-resume--chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  3) [chromium] › rules.spec.ts:598:5 › TC-G6-1 P + n = 199 and 200 accepted · 201 → 429 Retry-After 60 · telemetry-pending 200 

    Error: P + n = 201 accepted (HTTP 200)

    expect(received).toBe(expected) // Object.is equality

    Expected: false
    Received: true

      611 |     expect(r200.accepted, `P + n = 200: HTTP ${r200.status} ${r200.error}`).toBe(true);
      612 |     const r201 = await submitBatch(s.page, [img('r11_w1_p1_21.jpg')]);
    > 613 |     expect(r201.accepted, `P + n = 201 accepted (HTTP ${r201.status})`).toBe(false);
          |                                                                         ^
      614 |     expect(r201.status, 'P + n = 201 HTTP').toBe(429);
      615 |     expect(r201.retryAfter, 'Retry-After').toBe('60');
      616 |     expect(r201.error, 'submit-error').not.toBe('');
        at /workspace/plans/repo-16a/hw/test/e2e/rules.spec.ts:613:73

    attachment #1: screenshot (image/png) ──────────────────────────────────────────────────────────
    test-results/rules-TC-G6-1-P-n-199-and--bc9b5--60-·-telemetry-pending-200-chromium/test-failed-1.png
    ────────────────────────────────────────────────────────────────────────────────────────────────

    Error Context: test-results/rules-TC-G6-1-P-n-199-and--bc9b5--60-·-telemetry-pending-200-chromium/error-context.md

    attachment #3: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/rules-TC-G6-1-P-n-199-and--bc9b5--60-·-telemetry-pending-200-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/rules-TC-G6-1-P-n-199-and--bc9b5--60-·-telemetry-pending-200-chromium/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

    [chromium] › rules.spec.ts:472:5 › TC-G3-2 urgent batch of 6 rejected · submit-error · no rows ─
    [chromium] › rules.spec.ts:492:5 › TC-G4-1 urgent 4 : normal 1 by data-seq (paused → normal 10 → urgent 5 → urgent 5 → resume) 
    [chromium] › rules.spec.ts:598:5 › TC-G6-1 P + n = 199 and 200 accepted · 201 → 429 Retry-After 60 · telemetry-pending 200 
I filled in `test/BUG-HUNT.md` in Thai, and it's the only file I changed. I wrote and saved sections 1–3 from the result files before opening `docs/BUGS-SECRET.md`.

**Results (sections 1–3)**
- **With `BUG_MODE=1`:** 47 Test Cases ran, 44 passed and 3 failed (`stats`: expected 44, unexpected 3). Commit `80080d8`.
- **With `BUG_MODE=0`:** `test/evidence/results.json` has 48 Test Cases (the same 47 plus TC-BUG-1), and all 48 passed.
- **TC-G3-2 (rule G3, urgent batch of at most 5):** an urgent batch of 6 should be rejected, but it was accepted with HTTP 200.
- **TC-G4-1 (rule G4, at most 4 urgent picks in a row while a normal item waits):** the order by `data-seq` should be `UUUUNUUUUNUUNNNNNNNN`, but it was `UUUUUNUUUUUNNNNNNNNN`, so 5 urgent items went in a row.
- **TC-G6-1 (rule G6, queue cap P + n ≤ 200):** 199 and 200 were accepted as expected. At 201 it should return 429 with `Retry-After: 60`, but it was accepted with HTTP 200.

**Comparison with the secret file (section 4):** all three secret bugs match. Each one is an off-by-one in `web/lib/rules/bugs.ts`: `urgentBatchMax` is 6, `urgentRunMax` is 5 and `queueCapAccept` is 201. No bug was missed, so there's no "cause / Test Case to add" to fill in. I added an optional note: the secret file says an urgent batch of 7 is still rejected and P + n = 202 still gets 429, but no Test Case checks those values directly.

**Gaps I noted in the file:**
- The `BUG_MODE=0` results come from a run at 13:56Z, which is *before* the `BUG_MODE=1` run at 14:43Z. So template step 4 (switch back to `BUG_MODE=0` and rerun to confirm) wasn't actually done.
- There are no GIFs of the failing tests in `test/evidence/bughunt/`. The failure screenshots exist only under `test-results/`, as `run.log` shows.
- In the secret file, item 3 of its check list still says `TBD (run)`. I left it alone because I was only allowed to edit `BUG-HUNT.md`.

caught 3/3: TC-G3-2 · TC-G4-1 · TC-G6-1

## หมายเหตุ · D5 รอบแรกใช้ไม่ได้

รอบแรก (15 ธ.ค. 21:30) สคริปต์ตั้ง `BUG_MODE=1` ผ่าน shell แต่ container `web` อ่านค่าจาก `.env` (`env_file`) เว็บจึงยังเป็น `BUG_MODE=0` และ agent รายงานว่าจับได้ 0/3 พร้อมชี้สาเหตุนี้เอง (บรรทัดแรกของ D5 ใน `agent-team/d1d5/ledger.jsonl`) · แก้สคริปต์ให้ตั้งใน `.env` และตรวจ `printenv BUG_MODE` ใน container ก่อนรัน แล้วรันใหม่ทั้งหมด ผลข้างบนคือรอบที่ถูกต้อง
