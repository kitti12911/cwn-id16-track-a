// TEST-PLAN 4.1 · the minimum Test Cases (21 rows) of 09 BloodCount (problem file §9), one test per TC id, mock mode.
// Data: tests/e2e/fixtures-out from gen-fixtures.ts (FIXTURES.md · TEST-DATA.md §1–§2).
//
// Every test starts with POST /api/test/reset (X-Test-Key). Method of TEST-PLAN 4.1: staff1 sends 1 image per batch
// through /submit → reviewer1 opens /results → waits for the result-row whose data-item is the file name to reach a
// final status → checks data-status, data-original-status (machine status = the same, no override) and the rbc · wbc ·
// plt shown in the row (FR-06). Both browser contexts record video (helpers.openLogin: 960 × 540 webm, attached as
// `video`), and the recorded window of each test is held to ≤ 20 s (TEST-PLAN §2 · EC-6).
//
// Env: BASE_URL · TEST_KEY · HW_APP_DIR (see ../conformance/helpers.ts)

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { APP_DIR, closeAll, login, readRows, resetAll, submitBatch, waitFinal, type Session } from '../../app/tests/conformance/helpers';
import type { Item } from '../../app/tests/conformance/fixtures';

const FIX = path.join(__dirname, 'fixtures-out');
/** TEST-PLAN §2: each GIF ≤ 20 s of recorded time */
const MAX_RECORDED_MS = 20_000;

interface Case {
  id: string;
  what: string;
  file: string;
  status: 'OK' | 'WARN' | 'ALERT' | 'INVALID';
  counts: { rbc: number; wbc: number; plt: number };
}

// TEST-PLAN 4.1 (expected values exactly as the table · counts from the mock name, slide.jpg = r12_w1_p1)
const CASES: Case[] = [
  { id: 'TC-R1-1', what: 'rbc 11 · plt 1 · wbc = 1', file: 'r11_w1_p1.jpg', status: 'OK', counts: { rbc: 11, wbc: 1, plt: 1 } },
  { id: 'TC-R1-2', what: 'wbc = 2', file: 'r11_w2_p1.jpg', status: 'WARN', counts: { rbc: 11, wbc: 2, plt: 1 } },
  { id: 'TC-R1-3', what: 'wbc = 3', file: 'r11_w3_p1.jpg', status: 'ALERT', counts: { rbc: 11, wbc: 3, plt: 1 } },
  { id: 'TC-R1-4', what: 'wbc = 4', file: 'r11_w4_p1.jpg', status: 'ALERT', counts: { rbc: 11, wbc: 4, plt: 1 } },
  { id: 'TC-R2-1', what: 'rbc 11 · wbc 1 · plt = 3', file: 'r11_w1_p3.jpg', status: 'OK', counts: { rbc: 11, wbc: 1, plt: 3 } },
  { id: 'TC-R2-2', what: 'plt = 4', file: 'r11_w1_p4.jpg', status: 'WARN', counts: { rbc: 11, wbc: 1, plt: 4 } },
  { id: 'TC-R2-3', what: 'plt = 5', file: 'r11_w1_p5.jpg', status: 'WARN', counts: { rbc: 11, wbc: 1, plt: 5 } },
  { id: 'TC-R3-1', what: 'wbc 1 · plt 1 · rbc = 4', file: 'r4_w1_p1.jpg', status: 'ALERT', counts: { rbc: 4, wbc: 1, plt: 1 } },
  { id: 'TC-R3-2', what: 'rbc = 5', file: 'r5_w1_p1.jpg', status: 'WARN', counts: { rbc: 5, wbc: 1, plt: 1 } },
  { id: 'TC-R3-3', what: 'rbc = 6', file: 'r6_w1_p1.jpg', status: 'WARN', counts: { rbc: 6, wbc: 1, plt: 1 } },
  { id: 'TC-R3-4', what: 'rbc = 7', file: 'r7_w1_p1.jpg', status: 'WARN', counts: { rbc: 7, wbc: 1, plt: 1 } },
  { id: 'TC-R3-5', what: 'rbc = 8', file: 'r8_w1_p1.jpg', status: 'OK', counts: { rbc: 8, wbc: 1, plt: 1 } },
  { id: 'TC-R3-6', what: 'rbc = 9', file: 'r9_w1_p1.jpg', status: 'OK', counts: { rbc: 9, wbc: 1, plt: 1 } },
  { id: 'TC-R4-1', what: 'T = 0', file: 'r0_w0_p0.jpg', status: 'INVALID', counts: { rbc: 0, wbc: 0, plt: 0 } },
  { id: 'TC-R4-2', what: 'T = 1 → ALERT (R3)', file: 'r0_w1_p0.jpg', status: 'ALERT', counts: { rbc: 0, wbc: 1, plt: 0 } },
  { id: 'TC-R4-3', what: 'T = 39', file: 'r37_w1_p1.jpg', status: 'OK', counts: { rbc: 37, wbc: 1, plt: 1 } },
  { id: 'TC-R4-4', what: 'T = 40', file: 'r38_w1_p1.jpg', status: 'OK', counts: { rbc: 38, wbc: 1, plt: 1 } },
  { id: 'TC-R4-5', what: 'T = 41', file: 'r39_w1_p1.jpg', status: 'INVALID', counts: { rbc: 39, wbc: 1, plt: 1 } },
  { id: 'TC-R4-6', what: 'T = 2 (above T = 1) → ALERT (R3)', file: 'r0_w1_p1.jpg', status: 'ALERT', counts: { rbc: 0, wbc: 1, plt: 1 } },
  { id: 'TC-PRI-1', what: 'T 42 + wbc 3 → INVALID (G7)', file: 'r39_w3_p0.jpg', status: 'INVALID', counts: { rbc: 39, wbc: 3, plt: 0 } },
  { id: 'TC-MOCK-1', what: 'name not in the mock format → OK (default r12_w1_p1)', file: 'slide.jpg', status: 'OK', counts: { rbc: 12, wbc: 1, plt: 1 } },
];

function ensureFixtures(): void {
  if (CASES.every((c) => existsSync(path.join(FIX, c.file)))) return;
  const tsx = path.join(APP_DIR, 'tests', 'conformance', 'node_modules', '.bin', 'tsx');
  execFileSync(tsx, [path.join(__dirname, 'gen-fixtures.ts')], { cwd: APP_DIR, stdio: 'inherit', timeout: 300_000 });
}

const img = (name: string): Item => ({
  key: name,
  label: name,
  file: { name, mimeType: 'image/jpeg', buffer: readFileSync(path.join(FIX, name)) },
});

/** rbc · wbc · plt shown in the row's answer cell (JSON text, e.g. {"rbc":11,"wbc":1,"plt":1}) */
async function rowCounts(page: Page, item: string): Promise<Record<string, number | null>> {
  const text = (await page.locator(`[data-testid="result-row"][data-item="${item}"]`).first().textContent()) ?? '';
  const num = (k: string) => {
    const m = new RegExp(`"${k}"\\s*:\\s*(\\d+)`).exec(text);
    return m ? Number(m[1]) : null;
  };
  return { rbc: num('rbc'), wbc: num('wbc'), plt: num('plt') };
}

test.beforeAll(() => {
  ensureFixtures();
});

test.beforeEach(async ({ request }) => {
  await resetAll(request);
});

for (const c of CASES) {
  test(`${c.id} ${c.what} · ${c.file} → ${c.status}`, async ({ browser }) => {
    let staff: Session | undefined;
    let reviewer: Session | undefined;
    const started = Date.now();
    try {
      // staff1 sends a batch of 1 image
      staff = await login(browser, 'staff1');
      const sent = await submitBatch(staff.page, [img(c.file)]);
      expect(sent.accepted, `submit ${c.file}: HTTP ${sent.status} ${sent.error}`).toBe(true);
      await closeAll(staff);
      staff = undefined;

      // reviewer1 checks the row on /results
      reviewer = await login(browser, 'reviewer1');
      const rows = await waitFinal(reviewer.page, 1, 15_000, (r) => r.item === c.file);
      expect(rows).toHaveLength(1);
      const row = rows[0];
      expect(row.unit).toBe('U1');
      expect(row.status).toBe(c.status);
      expect(row.originalStatus).toBe(c.status);
      expect(await rowCounts(reviewer.page, c.file)).toEqual(c.counts);
      // the row as the reviewer sees it at the end of the GIF
      await reviewer.page.locator(`[data-testid="result-row"][data-item="${c.file}"]`).first().scrollIntoViewIfNeeded();
      expect((await readRows(reviewer.page)).filter((r) => r.item === c.file)).toHaveLength(1);
    } finally {
      await closeAll(staff, reviewer);
    }
    const recorded = Date.now() - started;
    test.info().annotations.push({ type: 'recorded_ms', description: String(recorded) });
    expect(recorded, 'recorded time of this TC (TEST-PLAN §2: GIF ≤ 20 s)').toBeLessThanOrEqual(MAX_RECORDED_MS);
  });
}
