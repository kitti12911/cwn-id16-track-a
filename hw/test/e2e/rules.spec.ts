// TEST-PLAN 4.2 · rule and system Test Cases of 09 BloodCount (mock mode), one test per TC id (TC-GPU-1 runs on the
// GPU box, not here). Data: tests/e2e/fixtures-out from gen-fixtures.ts (FIXTURES.md · TEST-DATA.md).
//
// Every test starts with POST /api/test/reset (X-Test-Key). Long setup (100s of items, the FO-1 waits, the BUG-1
// runner) goes through the HTTP API in contexts that record no video; only the check phase opens a recorded browser
// context (helpers.openLogin: 960 × 540 webm, attached as `video`), so each GIF window stays ≤ 20 s
// (dashboard/tc_gifs.mjs --results tests/e2e/test-results/results.json).
//
// TC-FO-1 and TC-BUG-1 follow PLAN-REVIEW (D3) items 3 and 5:
//   FO-1  docker compose stop mock-ai-1 → 20 items final → at ≥ 31 s after the stop 1 more item (mock-ai-0 answered in
//         the last 30 s) → /telemetry: mock-ai-1 down, mock-ai-0 up (TEST-PLAN says "mock-ai-2": the compose services
//         are mock-ai-0 / mock-ai-1, brief L758). Only the compose project started from THIS app/ directory is touched.
//   BUG-1 web recreated with BUG_MODE=1 → the same runner (this Playwright config) runs every TC of 4.1–4.2 except
//         TC-BUG-1 and TC-GPU-1 → ≥ 3 rules of R1–R4 · G3–G6 must fail; the GIF shows the runner summary only.
//
// Env: BASE_URL · TEST_KEY · HW_APP_DIR · NGINX_ACCESS_LOG (see ../conformance/helpers.ts) ·
//      E2E_COMPOSE_PROJECT / COMPOSE_PROJECT_NAME (compose project of this app, e.g. id16a; default: found from the
//      container labels) ·
//      TC_BUG_MODE = switch (default: recreate web with BUG_MODE=1, then back) | external (web already runs with
//                    BUG_MODE=1) | skip

import { execFile, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, request as pwRequest, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import {
  type Row,
  type Session,
  type UserName,
  APP_DIR,
  BASE_URL,
  FINAL,
  PASSWORD,
  STUDENT_TAG,
  bangkokToday,
  closeAll,
  fillLogin,
  health,
  isDenied,
  login,
  nginxLogSince,
  openLogin,
  readRows,
  reportCsvText,
  reportRows,
  resetAll,
  resultRows,
  setPaused,
  sleep,
  submitBatch,
  testIdText,
  upstreamRows,
  waitFinal,
  waitHealthy,
} from '../../app/tests/conformance/helpers';
import type { Item } from '../../app/tests/conformance/fixtures';

const FIX = path.join(__dirname, 'fixtures-out');
const RUN = Date.now().toString(36);
const CHILD = process.env.E2E_BUG_CHILD === '1';

/** STUDENT_TAG of the running stack (.env), else the one in .env.example */
const TAG =
  STUDENT_TAG ||
  (/^STUDENT_TAG=(.*)$/m.exec(existsSync(path.join(APP_DIR, '.env.example')) ? readFileSync(path.join(APP_DIR, '.env.example'), 'utf8') : '')?.[1] ?? '').trim();

/** track A mock ports (DESIGN §2): mock-ai-0 → 8101 · mock-ai-1 → 8201 */
const MOCK_PORT = { 'mock-ai-0': 8101, 'mock-ai-1': 8201 } as const;

function note(description: string): void {
  test.info().annotations.push({ type: 'note', description });
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const two = (n: number) => String(n).padStart(2, '0');

// ---------------------------------------------------------------------------------------------------------------
// Fixtures

function ensureFixtures(): void {
  if (existsSync(path.join(FIX, 'r11_w1_p1_fo20.jpg')) && existsSync(path.join(FIX, 'slide_over5mb.jpg'))) return;
  const tsx = path.join(APP_DIR, 'tests', 'conformance', 'node_modules', '.bin', 'tsx');
  execFileSync(tsx, [path.join(__dirname, 'gen-fixtures.ts')], { cwd: APP_DIR, stdio: 'inherit', timeout: 300_000 });
}

const bufCache = new Map<string, Buffer>();
function fileBuf(name: string): Buffer {
  let b = bufCache.get(name);
  if (!b) {
    b = readFileSync(path.join(FIX, name));
    bufCache.set(name, b);
  }
  return b;
}

/** one fixture file as a submit item (data-item = file name) */
const img = (name: string): Item => ({ key: name, label: name, file: { name, mimeType: 'image/jpeg', buffer: fileBuf(name) } });
const imgs = (names: string[]) => names.map(img);

const okNames = (from: number, to: number) => range(from, to).map((i) => `r11_w1_p1_${two(i)}.jpg`);
const warnNames = (from: number, to: number) => range(from, to).map((i) => `r11_w2_p1_${two(i)}.jpg`);
/** n names cycling over the numbered fixtures (OK: _01…_31 · WARN: _01…_30) */
const cycle = (kind: 'OK' | 'WARN', n: number) =>
  range(1, n).map((i) => (kind === 'OK' ? `r11_w1_p1_${two(((i - 1) % 31) + 1)}.jpg` : `r11_w2_p1_${two(((i - 1) % 30) + 1)}.jpg`));

// ---------------------------------------------------------------------------------------------------------------
// HTTP API sessions (setup without video)

interface Api {
  user: UserName;
  ctx: APIRequestContext;
}

async function apiLogin(user: UserName): Promise<Api> {
  const ctx = await pwRequest.newContext({ baseURL: BASE_URL });
  const r = await ctx.post('/api/auth/login', { data: { username: user, password: PASSWORD } });
  if (!r.ok()) throw new Error(`API login ${user} → ${r.status()}`);
  return { user, ctx };
}

async function disposeAll(...apis: (Api | undefined)[]): Promise<void> {
  for (const a of apis) await a?.ctx.dispose().catch(() => undefined);
}

interface ApiSubmit {
  status: number;
  retryAfter: string | null;
  body: { ok?: boolean; rule?: string; error?: string; count?: number } | null;
}

async function apiSubmit(api: Api, names: string[], urgent = false): Promise<ApiSubmit> {
  const form = new FormData();
  for (const n of names) form.append('files', new Blob([new Uint8Array(fileBuf(n))], { type: 'image/jpeg' }), n);
  if (urgent) form.append('urgent', 'on');
  const r = await api.ctx.post('/api/submit', { multipart: form, timeout: 120_000 });
  return { status: r.status(), retryAfter: r.headers()['retry-after'] ?? null, body: await r.json().catch(() => null) };
}

async function apiSubmitOk(api: Api, names: string[], urgent = false): Promise<void> {
  const r = await apiSubmit(api, names, urgent);
  if (r.status !== 200) throw new Error(`setup batch of ${names.length} (${api.user}) → HTTP ${r.status} ${r.body?.error ?? ''}`);
}

interface ApiRow {
  id: number;
  item: string;
  unit: string;
  urgent: boolean;
  status: string;
  originalStatus: string | null;
  seq: number | null;
  attempts: number;
}

async function apiRows(api: Api): Promise<ApiRow[]> {
  const r = await api.ctx.get('/api/results');
  if (!r.ok()) throw new Error(`GET /api/results (${api.user}) → ${r.status()}`);
  return ((await r.json()) as { rows: ApiRow[] }).rows;
}

/** poll /api/results until ≥ n rows, all final */
async function apiWaitFinal(api: Api, n: number, timeoutMs = 120_000): Promise<ApiRow[]> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const rows = await apiRows(api);
    if (rows.length >= n && rows.every((r) => FINAL.includes(r.status))) return rows;
    if (Date.now() > end) {
      const open = rows.filter((r) => !FINAL.includes(r.status)).length;
      throw new Error(`waited ${timeoutMs / 1000} s: ${rows.length}/${n} rows, ${open} not final`);
    }
    await sleep(1000);
  }
}

async function apiPending(admin: Api): Promise<number> {
  const r = await admin.ctx.get('/api/telemetry');
  if (!r.ok()) throw new Error(`GET /api/telemetry → ${r.status()}`);
  return Number(((await r.json()) as { pending: number }).pending);
}

/** submit names in batches of ≤ 30, waiting before each batch until P + n ≤ 200 so G6 never rejects (dispatcher on) */
async function apiFill(api: Api, admin: Api, names: string[]): Promise<void> {
  for (let i = 0; i < names.length; i += 30) {
    const batch = names.slice(i, i + 30);
    const end = Date.now() + 120_000;
    while ((await apiPending(admin)) + batch.length > 200) {
      if (Date.now() > end) throw new Error('queue did not drain below 200 in 120 s');
      await sleep(300);
    }
    await apiSubmitOk(api, batch);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// UI helpers (recorded)

async function submitNothing(page: Page): Promise<{ status: number; error: string }> {
  await page.goto('/submit');
  const respP = page
    .waitForResponse((r) => r.url().includes('/api/submit') && r.request().method() === 'POST', { timeout: 15_000 })
    .catch(() => null);
  await page.getByTestId('submit-send').click();
  await expect(page.getByTestId('submit-error')).toHaveText(/\S/, { timeout: 15_000 });
  const resp = await respP;
  return { status: resp?.status() ?? 0, error: await testIdText(page, 'submit-error') };
}

/** reviewer override through the dialog of the first row matching rowSel; result row after ≤ 10 s */
async function overrideUi(page: Page, rowSel: string, status: string, reason: string): Promise<{ error: string; row: Row | null }> {
  await page.goto('/results');
  const row = page.locator(`[data-testid="result-row"]${rowSel}`).first();
  const item = await row.getAttribute('data-item');
  const unit = await row.getAttribute('data-unit');
  const id = await row.getAttribute('data-request-id');
  await row.getByTestId('override-open').click();
  await page.getByTestId('override-status').selectOption(status);
  await page.getByTestId('override-reason').fill(reason);
  await page.getByTestId('override-submit').click();
  const same = (r: Row) => r.item === item && r.unit === unit && (!id || r.requestId === id);
  const end = Date.now() + 10_000;
  let error = '';
  while (Date.now() < end) {
    await sleep(400);
    error = await testIdText(page, 'override-error');
    if (error) break;
    if ((await readRows(page)).find(same)?.status === status) break;
  }
  await sleep(600);
  const rows = await resultRows(page);
  return { error, row: rows.find(same) ?? null };
}

const reportOf = async (page: Page, unit: string) => (await reportRows(page)).find((r) => r.unit === unit);

// ---------------------------------------------------------------------------------------------------------------
// docker compose of THIS app only (the project whose containers were started from APP_DIR)

function thisProject(): string {
  const named = process.env.E2E_COMPOSE_PROJECT || process.env.COMPOSE_PROJECT_NAME;
  if (named) return named;
  const dirs = new Set([path.resolve(APP_DIR)]);
  try {
    dirs.add(realpathSync(APP_DIR));
  } catch {
    /* keep the resolved path */
  }
  const out = execFileSync(
    'docker',
    ['ps', '-a', '--format', '{{.Label "com.docker.compose.project"}}|{{.Label "com.docker.compose.project.working_dir"}}|{{.Label "com.docker.compose.service"}}'],
    { encoding: 'utf8' },
  );
  const mine = out
    .split('\n')
    .map((l) => l.split('|'))
    .filter((f) => f.length === 3 && dirs.has(f[1]));
  const projects = [...new Set(mine.map((f) => f[0]))];
  if (projects.length !== 1)
    throw new Error(`need exactly 1 compose project started from ${APP_DIR}, found ${projects.length} (${projects.join(' ')}); set E2E_COMPOSE_PROJECT`);
  const services = new Set(mine.map((f) => f[2]));
  for (const s of ['web', 'mock-ai-0', 'mock-ai-1'])
    if (!services.has(s)) throw new Error(`compose project ${projects[0]} has no ${s} container`);
  return projects[0];
}

function composeHere(args: string[], extraFiles: string[] = []): string {
  const files = ['docker-compose.yml', ...extraFiles].flatMap((f) => ['-f', path.resolve(APP_DIR, f)]);
  return execFileSync('docker', ['compose', '-p', thisProject(), '--project-directory', APP_DIR, ...files, ...args], {
    cwd: APP_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 900_000,
  });
}

/** clear the mocks' fail2 counters (POST /_mock/reset on both, from inside the web container) */
function resetMockFail2(): void {
  const js =
    `Promise.all([${Object.entries(MOCK_PORT).map(([h, p]) => `fetch('http://${h}:${p}/_mock/reset',{method:'POST'})`).join(',')}])` +
    `.then(r=>process.exit(r.every(x=>x.ok)?0:1),()=>process.exit(1))`;
  composeHere(['exec', '-T', 'web', 'node', '-e', js]);
}

// ---------------------------------------------------------------------------------------------------------------

test.beforeAll(() => {
  ensureFixtures();
});

test.beforeEach(async ({ request }) => {
  await resetAll(request);
});

// ---------------------------------------------------------------------------------------------------------------
// System · login · one page

test('TC-SYS-1 health 200 {"status":"ok"} · build-stamp on every page (tag · mock · commit · UTC)', async ({ browser, request }) => {
  await waitHealthy(request, 600_000);
  const h = await health(request);
  expect(h.status, '/api/health').toBe(200);
  expect(h.body).toEqual(expect.objectContaining({ status: 'ok' }));
  expect(TAG, 'STUDENT_TAG').toMatch(/^hw-16a-[a-z0-9]{6}$/);

  const checkStamp = async (page: Page, where: string) => {
    const stamp = await testIdText(page, 'build-stamp');
    const parts = stamp.split(' · ').map((s) => s.trim());
    expect(parts[0], `${where}: build-stamp "${stamp}" tag`).toBe(TAG);
    expect(parts[1], `${where}: build-stamp mode`).toBe('mock');
    expect(parts[2] ?? '', `${where}: build-stamp commit`).toMatch(/^\S+$/);
    expect(stamp, `${where}: build-stamp UTC time`).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC/);
  };
  const anon = await openLogin(browser);
  try {
    await checkStamp(anon.page, '/login');
  } finally {
    await anon.context.close();
  }
  const pages: [UserName, string[]][] = [
    ['staff1', ['/', '/submit', '/results']],
    ['reviewer1', ['/results', '/report']],
    ['admin1', ['/telemetry']],
  ];
  for (const [user, paths] of pages) {
    const s = await login(browser, user);
    try {
      for (const p of paths) {
        await s.page.goto(p);
        await checkStamp(s.page, `${user} ${p}`);
      }
    } finally {
      await closeAll(s);
    }
  }
});

test('TC-AUTH-1 4 accounts log in · wrong password → login-error, no session', async ({ browser }) => {
  for (const user of ['staff1', 'staff2', 'reviewer1', 'admin1'] as const) {
    const s = await login(browser, user);
    try {
      expect(new URL(s.page.url()).pathname, `${user} left /login`).not.toMatch(/^\/login/);
      const me = await s.context.request.get('/api/auth/me');
      expect(me.status(), `${user} /api/auth/me`).toBe(200);
      expect(JSON.stringify(await me.json())).toContain(user);
    } finally {
      await closeAll(s);
    }
  }
  const { context, page } = await openLogin(browser);
  try {
    await fillLogin(page, 'staff1', 'wrong-pass');
    await expect(page.getByTestId('login-error')).toHaveText(/\S/);
    expect(new URL(page.url()).pathname).toMatch(/^\/login/);
    expect((await context.cookies()).filter((c) => /session/i.test(c.name)).map((c) => c.name), 'session cookie').toEqual([]);
    expect((await context.request.get('/api/auth/me')).status(), '/api/auth/me after a wrong password').toBe(401);
    const d = await isDenied(page, '/results');
    expect(d.denied, `/results after a wrong password: ${d.how}`).toBe(true);
  } finally {
    await context.close();
  }
});

test('TC-UI-1 300 result-rows on one page, newest batch on top · report-date = today Asia/Bangkok', async ({ browser }) => {
  test.setTimeout(600_000);
  const staff = await apiLogin('staff1');
  const admin = await apiLogin('admin1');
  const revApi = await apiLogin('reviewer1');
  let rev: Session | undefined;
  try {
    for (const b of range(1, 10)) {
      const names = range(1, 30).map((i) => `r11_w1_p1_b${b}_${two(i)}.jpg`);
      await apiFill(staff, admin, names);
    }
    await apiWaitFinal(revApi, 300, 300_000);

    rev = await login(browser, 'reviewer1');
    await rev.page.goto('/results');
    await expect(rev.page.getByTestId('result-row')).toHaveCount(300, { timeout: 30_000 });
    const top = await rev.page.getByTestId('result-row').first().getAttribute('data-item');
    expect(top, 'top row comes from the latest batch (b10)').toMatch(/^r11_w1_p1_b10_\d{2}\.jpg$/);
    await rev.page.getByTestId('result-row').last().scrollIntoViewIfNeeded();
    await rev.page.goto('/report');
    await expect(rev.page.getByTestId('report-date')).toHaveValue(bangkokToday());
  } finally {
    await closeAll(rev);
    await disposeAll(staff, admin, revApi);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G1 · G2 · G3 batches

test('TC-G1-1 normal batch of 30 accepted · 30 rows final within 60 s', async ({ browser }) => {
  const s = await login(browser, 'staff1');
  try {
    const items = imgs(okNames(1, 30));
    const t0 = Date.now();
    const r = await submitBatch(s.page, items);
    expect(r.accepted, `batch of 30: HTTP ${r.status} ${r.error}`).toBe(true);
    const rows = await waitFinal(s.page, 30, 60_000);
    const secs = (Date.now() - t0) / 1000;
    note(`30 rows final after ${secs.toFixed(1)} s`);
    expect(rows.length).toBe(30);
    expect(secs, 'seconds to final status').toBeLessThanOrEqual(60);
    expect(rows.filter((x) => x.status !== 'OK').map((x) => `${x.item}=${x.status}`)).toEqual([]);
  } finally {
    await closeAll(s);
  }
});

test('TC-G1-2 batch of 31 and batch of 0 rejected · submit-error · no rows', async ({ browser }) => {
  const s = await login(browser, 'staff1');
  try {
    const r31 = await submitBatch(s.page, imgs(okNames(1, 31)));
    expect(r31.accepted, `batch of 31 accepted (HTTP ${r31.status})`).toBe(false);
    expect(r31.error, 'submit-error for 31').not.toBe('');
    const r0 = await submitNothing(s.page);
    note(`31 → HTTP ${r31.status} · 0 → HTTP ${r0.status}`);
    expect(r0.error, 'submit-error for 0 files').not.toBe('');
    expect(r0.status === 0 || r0.status >= 400, `0 files → HTTP ${r0.status}`).toBe(true);
    expect((await resultRows(s.page)).length, 'rows after both rejected batches').toBe(0);
  } finally {
    await closeAll(s);
  }
});

test('TC-G2-1 image of exactly 5 MB (5,242,880 bytes) accepted → OK', async ({ browser }) => {
  expect(statSync(path.join(FIX, 'slide_max5mb.jpg')).size).toBe(5_242_880);
  const s = await login(browser, 'staff1');
  try {
    const r = await submitBatch(s.page, [img('slide_max5mb.jpg')]);
    expect(r.accepted, `5 MB image: HTTP ${r.status} ${r.error}`).toBe(true);
    const rows = await waitFinal(s.page, 1, 60_000);
    expect(rows.map((x) => [x.item, x.status])).toEqual([['slide_max5mb.jpg', 'OK']]);
  } finally {
    await closeAll(s);
  }
});

test('TC-G2-2 one image 1 byte over 5 MB / one text file → whole batch rejected · no rows', async ({ browser }) => {
  expect(statSync(path.join(FIX, 'slide_over5mb.jpg')).size).toBe(5_242_881);
  const s = await login(browser, 'staff1');
  try {
    const a = await submitBatch(s.page, imgs(['slide_over5mb.jpg', ...okNames(1, 2)]));
    expect(a.accepted, `(a) over 5 MB accepted (HTTP ${a.status})`).toBe(false);
    expect(a.error, '(a) submit-error').not.toBe('');
    const b = await submitBatch(s.page, imgs(['r11_w1_p1_fake.jpg', ...okNames(1, 2)]));
    expect(b.accepted, `(b) text file accepted (HTTP ${b.status})`).toBe(false);
    expect(b.error, '(b) submit-error').not.toBe('');
    expect((await resultRows(s.page)).length, 'rows after both rejected batches').toBe(0);
  } finally {
    await closeAll(s);
  }
});

test('TC-G3-1 urgent batch of 5 accepted · every row data-urgent="true"', async ({ browser }) => {
  const s = await login(browser, 'staff1');
  try {
    const names = range(1, 5).map((i) => `r11_w1_p1_u${i}.jpg`);
    const r = await submitBatch(s.page, imgs(names), true);
    expect(r.accepted, `urgent 5: HTTP ${r.status} ${r.error}`).toBe(true);
    const rows = await waitFinal(s.page, 5, 60_000);
    expect(rows.length).toBe(5);
    expect(rows.map((x) => x.urgent)).toEqual(Array(5).fill('true'));
    expect(rows.map((x) => x.item).sort()).toEqual(names);
  } finally {
    await closeAll(s);
  }
});

test('TC-G3-2 urgent batch of 6 rejected · submit-error · no rows', async ({ browser }) => {
  const s = await login(browser, 'staff1');
  try {
    const r = await submitBatch(s.page, imgs(range(1, 6).map((i) => `r11_w1_p1_u${i}.jpg`)), true);
    expect(r.accepted, `urgent 6 accepted (HTTP ${r.status})`).toBe(false);
    expect(r.error, 'submit-error').not.toBe('');
    await sleep(1000);
    expect((await resultRows(s.page)).length, 'rows after the rejected urgent batch').toBe(0);
  } finally {
    await closeAll(s);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G4 pick order

function seqOrder(rows: Row[]): Row[] {
  return [...rows].sort((a, b) => Number(a.seq) - Number(b.seq));
}

test('TC-G4-1 urgent 4 : normal 1 by data-seq (paused → normal 10 → urgent 5 → urgent 5 → resume)', async ({ browser, request }) => {
  await setPaused(request, true);
  const s = await login(browser, 'staff1');
  try {
    const n = range(1, 10).map((i) => `r11_w1_p1_n${two(i)}.jpg`);
    const u = range(1, 10).map((i) => `r11_w1_p1_u${two(i)}.jpg`);
    for (const [names, urgent] of [[n, false], [u.slice(0, 5), true], [u.slice(5), true]] as const) {
      const r = await submitBatch(s.page, imgs([...names]), urgent);
      expect(r.accepted, `batch ${names[0]}…: HTTP ${r.status} ${r.error}`).toBe(true);
    }
    const queued = await resultRows(s.page);
    expect(queued.length, 'rows while paused').toBe(20);
    expect(queued.filter((x) => x.seq !== '').length, 'items picked while paused').toBe(0);
    await setPaused(request, false);
    const rows = await waitFinal(s.page, 20, 90_000);
    const order = seqOrder(rows);
    expect(order.map((x) => x.seq)).toEqual(range(1, 20).map(String));
    const pattern = order.map((x) => (x.urgent === 'true' ? 'U' : 'N')).join('');
    note(`pick order: ${pattern}`);
    expect(pattern, 'U/N by data-seq').toBe('UUUUNUUUUNUUNNNNNNNN');
    const short = (x: Row) => x.item.replace(/^r11_w1_p1_|\.jpg$/g, '');
    expect(order.map(short), 'items by data-seq (TEST-DATA)').toEqual([
      'u01', 'u02', 'u03', 'u04', 'n01', 'u05', 'u06', 'u07', 'u08', 'n02', 'u09', 'u10',
      'n03', 'n04', 'n05', 'n06', 'n07', 'n08', 'n09', 'n10',
    ]);
  } finally {
    await setPaused(request, false).catch(() => undefined);
    await closeAll(s);
  }
});

test('TC-G4-2 no normal waiting → urgent picked back to back (data-seq 1–10 all urgent)', async ({ browser, request }) => {
  await setPaused(request, true);
  const s = await login(browser, 'staff1');
  try {
    const u = range(1, 10).map((i) => `r11_w1_p1_u${two(i)}.jpg`);
    for (const names of [u.slice(0, 5), u.slice(5)]) {
      const r = await submitBatch(s.page, imgs(names), true);
      expect(r.accepted, `urgent batch: HTTP ${r.status} ${r.error}`).toBe(true);
    }
    await setPaused(request, false);
    const order = seqOrder(await waitFinal(s.page, 10, 90_000));
    expect(order.map((x) => x.seq)).toEqual(range(1, 10).map(String));
    expect(order.map((x) => x.urgent)).toEqual(Array(10).fill('true'));
  } finally {
    await setPaused(request, false).catch(() => undefined);
    await closeAll(s);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G5 retries

test('TC-G5-1 fail2 → OK after 3 attempts · ok → 1 attempt', async ({ browser }) => {
  test.setTimeout(240_000);
  let fail2 = 'r11_w1_p1_fail2.jpg';
  try {
    resetMockFail2(); // the mocks count fail2 per file name since they started
  } catch (e) {
    // no docker access: a name the mocks have not seen yet (still `fail2`, same counts)
    fail2 = `r11_w1_p1_fail2_${RUN}.jpg`;
    bufCache.set(fail2, fileBuf('r11_w1_p1_fail2.jpg'));
    note(`mock fail2 reset unavailable (${(e as Error).message.split('\n')[0]}); used ${fail2}`);
  }
  const s = await login(browser, 'staff1');
  try {
    const r = await submitBatch(s.page, imgs(['r11_w1_p1_ok.jpg', fail2]));
    expect(r.accepted, `HTTP ${r.status} ${r.error}`).toBe(true);
    await waitFinal(s.page, 2, 180_000);
    await sleep(2000); // a 4th attempt would show here
    const rows = await resultRows(s.page);
    const by = (k: string) => rows.find((x) => x.item === k);
    expect([by(fail2)?.status, by(fail2)?.attempts], 'fail2: status · data-attempts').toEqual(['OK', '3']);
    expect([by('r11_w1_p1_ok.jpg')?.status, by('r11_w1_p1_ok.jpg')?.attempts], 'ok: status · data-attempts').toEqual(['OK', '1']);
  } finally {
    await closeAll(s);
  }
});

test('TC-G5-2 poison → ERROR after 3 attempts · rest of the batch done · resubmit = new item', async ({ browser }) => {
  test.setTimeout(300_000);
  const s = await login(browser, 'staff1');
  try {
    const r = await submitBatch(s.page, imgs(['r11_w1_p1_poison.jpg', 'r11_w1_p1_a.jpg', 'r11_w1_p1_b.jpg']));
    expect(r.accepted, `HTTP ${r.status} ${r.error}`).toBe(true);
    let rows = await waitFinal(s.page, 3, 180_000);
    const by = (k: string) => rows.filter((x) => x.item === k);
    expect(by('r11_w1_p1_poison.jpg').map((x) => [x.status, x.attempts])).toEqual([['ERROR', '3']]);
    expect(by('r11_w1_p1_a.jpg').map((x) => x.status)).toEqual(['OK']);
    expect(by('r11_w1_p1_b.jpg').map((x) => x.status)).toEqual(['OK']);

    const again = await submitBatch(s.page, [img('r11_w1_p1_poison.jpg')]);
    expect(again.accepted, `poison resubmitted: HTTP ${again.status} ${again.error}`).toBe(true);
    rows = await waitFinal(s.page, 4, 180_000);
    const poison = by('r11_w1_p1_poison.jpg');
    expect(poison.length, 'poison rows after the resubmit').toBe(2);
    expect(new Set(poison.map((x) => x.requestId)).size, 'resubmit is a new item').toBe(2);
    expect(poison.map((x) => [x.status, x.attempts])).toEqual([['ERROR', '3'], ['ERROR', '3']]);
  } finally {
    await closeAll(s);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G6 queue cap

test('TC-G6-1 P + n = 199 and 200 accepted · 201 → 429 Retry-After 60 · telemetry-pending 200', async ({ browser, request }) => {
  test.setTimeout(300_000);
  await setPaused(request, true);
  const api = await apiLogin('staff1');
  let s: Session | undefined;
  let adm: Session | undefined;
  try {
    for (let b = 0; b < 6; b++) await apiSubmitOk(api, okNames(1, 30)); // P = 180

    s = await login(browser, 'staff1');
    const r199 = await submitBatch(s.page, imgs(okNames(1, 19)));
    expect(r199.accepted, `P + n = 199: HTTP ${r199.status} ${r199.error}`).toBe(true);
    const r200 = await submitBatch(s.page, [img('r11_w1_p1_20.jpg')]);
    expect(r200.accepted, `P + n = 200: HTTP ${r200.status} ${r200.error}`).toBe(true);
    const r201 = await submitBatch(s.page, [img('r11_w1_p1_21.jpg')]);
    expect(r201.accepted, `P + n = 201 accepted (HTTP ${r201.status})`).toBe(false);
    expect(r201.status, 'P + n = 201 HTTP').toBe(429);
    expect(r201.retryAfter, 'Retry-After').toBe('60');
    expect(r201.error, 'submit-error').not.toBe('');
    expect((await apiRows(api)).length, 'rows (201st item not saved)').toBe(200);

    adm = await login(browser, 'admin1');
    const t = await upstreamRows(adm.page);
    expect(t.pending.replace(/\D/g, ''), 'telemetry-pending').toBe('200');
  } finally {
    await setPaused(request, false).catch(() => undefined);
    await closeAll(s, adm);
    await disposeAll(api);
  }
});

test('TC-G6-2 queue full (pending 200) → urgent 5 still accepted · normal 9 → 429 Retry-After 120', async ({ browser, request }) => {
  test.setTimeout(300_000);
  await setPaused(request, true);
  const api = await apiLogin('staff1');
  let s: Session | undefined;
  try {
    for (let b = 0; b < 6; b++) await apiSubmitOk(api, okNames(1, 30));
    await apiSubmitOk(api, okNames(1, 20)); // P = 200

    s = await login(browser, 'staff1');
    const urgent = range(1, 5).map((i) => `r11_w1_p1_u${i}.jpg`);
    const ru = await submitBatch(s.page, imgs(urgent), true);
    expect(ru.accepted, `urgent 5 at P = 200: HTTP ${ru.status} ${ru.error}`).toBe(true);
    const r9 = await apiSubmit(api, okNames(1, 9));
    note(`normal 9 at P = 200 → HTTP ${r9.status} Retry-After ${r9.retryAfter}`);
    expect(r9.status, 'normal 9 (P + n = 209)').toBe(429);
    expect(r9.retryAfter, 'Retry-After').toBe('120');
    const rows = await resultRows(s.page);
    expect(rows.length, 'rows = 200 normal + 5 urgent').toBe(205);
    expect(rows.filter((x) => x.urgent === 'true').map((x) => x.item).sort()).toEqual(urgent);
  } finally {
    await setPaused(request, false).catch(() => undefined);
    await closeAll(s);
    await disposeAll(api);
    await resetAll(request).catch(() => undefined);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G8 override

test('TC-G8-1 override reason 9 → override-error · 10 · 11 → OK · data-original-status WARN', async ({ browser }) => {
  const api = await apiLogin('staff1');
  let rev: Session | undefined;
  try {
    await apiSubmitOk(api, ['r11_w2_p1.jpg']);
    const [row] = await apiWaitFinal(api, 1, 60_000);
    expect(row.status, 'r11_w2_p1.jpg before override').toBe('WARN');

    const r9 = '123456789';
    const r10 = '  1234567890  ';
    const r11 = 'ภาพเบลอหนัก';
    expect([[...r9].length, [...r10.trim()].length, [...r11].length], 'reason lengths (code points after trim)').toEqual([9, 10, 11]);
    rev = await login(browser, 'reviewer1');
    const sel = '[data-item="r11_w2_p1.jpg"]';
    const o9 = await overrideUi(rev.page, sel, 'OK', r9);
    expect(o9.error, 'reason of 9 → override-error').not.toBe('');
    expect(o9.row?.status, 'status after the rejected override').toBe('WARN');
    const o10 = await overrideUi(rev.page, sel, 'OK', r10);
    expect(o10.error, 'reason of 10 rejected').toBe('');
    expect([o10.row?.status, o10.row?.originalStatus]).toEqual(['OK', 'WARN']);
    const o11 = await overrideUi(rev.page, sel, 'OK', r11);
    expect(o11.error, 'reason of 11 rejected').toBe('');
    expect([o11.row?.status, o11.row?.originalStatus]).toEqual(['OK', 'WARN']);
  } finally {
    await closeAll(rev);
    await disposeAll(api);
  }
});

test('TC-G8-2 staff1 cannot override: no override-open · POST /api/override → 403', async ({ browser }) => {
  const api = await apiLogin('staff1');
  let s: Session | undefined;
  try {
    await apiSubmitOk(api, ['r11_w2_p1.jpg']);
    const [row] = await apiWaitFinal(api, 1, 60_000);
    s = await login(browser, 'staff1');
    await s.page.goto('/results');
    await expect(s.page.getByTestId('result-row')).toHaveCount(1);
    expect(await s.page.getByTestId('override-open').count(), 'override-open for staff1').toBe(0);
    const r = await s.context.request.post('/api/override', {
      data: { itemId: row.id, status: 'OK', reason: 'ผู้ส่งงานลองแก้ผลเอง' },
      headers: { origin: BASE_URL, referer: `${BASE_URL}/results` },
    });
    expect(r.status(), 'POST /api/override as staff1').toBe(403);
    expect((await apiRows(api))[0].status, 'status unchanged').toBe('WARN');
  } finally {
    await closeAll(s);
    await disposeAll(api);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G9 · G10 · G11 report

/** TEST-DATA G9: U1 7 OK + 3 WARN + 2 INVALID + 1 ERROR · U2 1 INVALID + 1 ERROR (all final) */
async function seedG9(): Promise<void> {
  const s1 = await apiLogin('staff1');
  const s2 = await apiLogin('staff2');
  const rv = await apiLogin('reviewer1');
  try {
    await apiSubmitOk(s1, [...okNames(1, 7), ...warnNames(1, 3), 'r0_w0_p0_x.jpg', 'r0_w0_p0_x.jpg', 'r11_w1_p1_poison.jpg']);
    await apiSubmitOk(s2, ['r0_w0_p0_x.jpg', 'r11_w1_p1_poison.jpg']);
    await apiWaitFinal(rv, 15, 180_000);
  } finally {
    await disposeAll(s1, s2, rv);
  }
}

/** U1 (staff1) with ok OK + warn WARN, all final */
async function seedU1(ok: number, warn: number): Promise<void> {
  const s1 = await apiLogin('staff1');
  const ad = await apiLogin('admin1');
  try {
    await apiFill(s1, ad, [...cycle('OK', ok), ...cycle('WARN', warn)]);
    await apiWaitFinal(s1, ok + warn, 300_000);
  } finally {
    await disposeAll(s1, ad);
  }
}

test('TC-G9-1 ok_rate: INVALID / ERROR not counted · NA · follows override (U1 70.0 → 80.0 · U2 NA none)', async ({ browser }) => {
  test.setTimeout(300_000);
  await seedG9();
  const rev = await login(browser, 'reviewer1');
  try {
    await rev.page.goto('/report');
    await expect(rev.page.getByTestId('report-date')).toHaveValue(bangkokToday());
    const rows = await reportRows(rev.page);
    const u1 = rows.find((r) => r.unit === 'U1');
    const u2 = rows.find((r) => r.unit === 'U2');
    expect(u1 && [u1.total, u1.nOk, u1.nWarn, u1.nInvalid, u1.nError, u1.okRate, u1.alert], 'U1').toEqual(['13', '7', '3', '2', '1', '70.0', 'none']);
    expect(u2 && [u2.total, u2.nInvalid, u2.nError, u2.okRate, u2.alert], 'U2').toEqual(['2', '1', '1', 'NA', 'none']);
    const o = await overrideUi(rev.page, '[data-unit="U1"][data-status="WARN"]', 'OK', 'ตรวจซ้ำแล้วผลปกติ');
    expect(o.error, 'override WARN → OK').toBe('');
    const after = await reportOf(rev.page, 'U1');
    expect(after && [after.total, after.nOk, after.nWarn, after.okRate, after.alert], 'U1 after override').toEqual(['13', '8', '2', '80.0', 'none']);
  } finally {
    await closeAll(rev);
  }
});

test('TC-G9-2 half up at the midpoint: 277 OK + 123 WARN = 69.25 % → 69.3 · red', async ({ browser }) => {
  test.setTimeout(600_000);
  await seedU1(277, 123);
  const rev = await login(browser, 'reviewer1');
  try {
    const u1 = await reportOf(rev.page, 'U1');
    expect(u1 && [u1.total, u1.nOk, u1.nWarn, u1.okRate, u1.alert]).toEqual(['400', '277', '123', '69.3', 'red']);
  } finally {
    await closeAll(rev);
  }
});

for (const [id, ok, warn, rate, alert, what] of [
  ['TC-G10-1', 51, 22, '69.9', 'red', '0.1 below the threshold'],
  ['TC-G10-2', 7, 3, '70.0', 'none', 'at the threshold'],
  ['TC-G10-3', 47, 20, '70.1', 'none', '0.1 above the threshold'],
] as const) {
  test(`${id} ${what}: ${ok} OK + ${warn} WARN → ${rate} · ${alert}`, async ({ browser }) => {
    test.setTimeout(300_000);
    await seedU1(ok, warn);
    const rev = await login(browser, 'reviewer1');
    try {
      const u1 = await reportOf(rev.page, 'U1');
      expect(u1 && [u1.total, u1.nOk, u1.nWarn, u1.okRate, u1.alert]).toEqual([String(ok + warn), String(ok), String(warn), rate, alert]);
    } finally {
      await closeAll(rev);
    }
  });
}

test('TC-G11-1 CSV header date,unit,total,ok,warn,alert,invalid,error,ok_rate · every cell = report-row', async ({ browser }) => {
  test.setTimeout(300_000);
  await seedG9();
  const rev = await login(browser, 'reviewer1');
  try {
    const rows = await reportRows(rev.page);
    const date = await rev.page.getByTestId('report-date').inputValue();
    expect(date).toBe(bangkokToday());
    expect(rows.map((r) => r.unit).sort()).toEqual(['U1', 'U2']);
    const csv = (await reportCsvText(rev.page)).replace(/^﻿/, '');
    const lines = csv.split(/\r?\n/).filter((l) => l.trim() !== '');
    expect(lines[0], 'CSV header').toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate');
    const data = lines.slice(1).map((l) => l.split(','));
    expect(data.length, 'CSV data lines').toBe(rows.length);
    for (const r of rows) {
      const line = data.find((f) => f[1] === r.unit);
      expect(line, `CSV ${r.unit} vs report-row`).toEqual([date, r.unit, r.total, r.nOk, r.nWarn, r.nAlert, r.nInvalid, r.nError, r.okRate]);
    }
    note(`CSV: ${lines.join(' / ')}`);
  } finally {
    await closeAll(rev);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// G12 roles

test('TC-G12-1 roles: staff2 no U1 · staff1 no /telemetry · admin1 no submit / override / report · reviewer1 both units', async ({ browser }) => {
  const staff1 = await login(browser, 'staff1');
  const staff2 = await login(browser, 'staff2');
  const admin = await login(browser, 'admin1');
  const rev = await login(browser, 'reviewer1');
  try {
    for (const s of [staff1, staff2]) {
      const r = await submitBatch(s.page, [img('r11_w1_p1_01.jpg')]);
      expect(r.accepted, `${s.user} submit: HTTP ${r.status} ${r.error}`).toBe(true);
    }
    const all = await waitFinal(rev.page, 2, 60_000);
    expect(all.map((r) => r.unit).sort(), 'reviewer1 sees both units').toEqual(['U1', 'U2']);

    const seen2 = await resultRows(staff2.page);
    expect(seen2.map((r) => r.unit), 'staff2 rows').toEqual(['U2']);
    const seen1 = await resultRows(staff1.page);
    expect(seen1.map((r) => r.unit), 'staff1 rows').toEqual(['U1']);
    const tel = await isDenied(staff1.page, '/telemetry');
    expect(tel.denied, `staff1 /telemetry: ${tel.how}`).toBe(true);

    const sub = await isDenied(admin.page, '/submit');
    expect(sub.denied, `admin1 /submit: ${sub.how}`).toBe(true);
    const rep = await isDenied(admin.page, '/report');
    expect(rep.denied, `admin1 /report: ${rep.how}`).toBe(true);
    const res = await isDenied(admin.page, '/results');
    if (!res.denied) expect(await admin.page.getByTestId('override-open').count(), 'override-open for admin1').toBe(0);
    const ov = await admin.context.request.post('/api/override', {
      data: { itemId: (await apiRowsOf(rev))[0].id, status: 'ALERT', reason: 'ผู้ดูแลระบบลองแก้ผล' },
      headers: { origin: BASE_URL, referer: `${BASE_URL}/results` },
    });
    expect(ov.status(), 'POST /api/override as admin1').toBe(403);
    const as = await admin.context.request.post('/api/submit', {
      multipart: { files: { name: 'r11_w1_p1_01.jpg', mimeType: 'image/jpeg', buffer: fileBuf('r11_w1_p1_01.jpg') } },
      headers: { origin: BASE_URL, referer: `${BASE_URL}/submit` },
    });
    expect(as.status(), 'POST /api/submit as admin1').toBe(403);
    const telA = await isDenied(admin.page, '/telemetry');
    expect(telA.denied, 'admin1 opens /telemetry').toBe(false);
    for (const p of ['/results', '/report']) {
      const d = await isDenied(rev.page, p);
      expect(d.denied, `reviewer1 ${p}: ${d.how}`).toBe(false);
    }
    expect((await resultRows(rev.page)).length, 'rows (admin1 saved nothing)').toBe(2);
  } finally {
    await closeAll(staff1, staff2, admin, rev);
  }
});

/** /api/results with a browser session's cookies */
async function apiRowsOf(s: Session): Promise<ApiRow[]> {
  const r = await s.context.request.get('/api/results');
  return ((await r.json()) as { rows: ApiRow[] }).rows;
}

// ---------------------------------------------------------------------------------------------------------------
// Load balancing · failover

const portOf = (upstream: string) => Number(/:(\d+)\s*$/.exec(upstream)?.[1] ?? NaN);

test('TC-LB-1 30 items → 2 upstream-rows data-count > 0 · nginx_access.log has 2 upstreams, last field = STUDENT_TAG', async ({ browser }) => {
  const since = Date.now() - 1000;
  const staff = await login(browser, 'staff1');
  let admin: Session | undefined;
  try {
    const r = await submitBatch(staff.page, imgs(range(1, 30).map((i) => `r11_w1_p1_lb${two(i)}.jpg`)));
    expect(r.accepted, `HTTP ${r.status} ${r.error}`).toBe(true);
    const rows = await waitFinal(staff.page, 30, 60_000);
    expect(rows.filter((x) => x.status !== 'OK').map((x) => `${x.item}=${x.status}`)).toEqual([]);

    admin = await login(browser, 'admin1');
    const t = await upstreamRows(admin.page);
    note(`telemetry: ${t.rows.map((u) => `${u.upstream}=${u.count}/${u.state}`).join(' ')}`);
    expect(t.rows.length, 'upstream-row count').toBe(2);
    for (const u of t.rows) expect(u.count, `${u.upstream} data-count`).toBeGreaterThan(0);
    expect(t.rows.map((u) => portOf(u.upstream)).sort()).toEqual([MOCK_PORT['mock-ai-0'], MOCK_PORT['mock-ai-1']]);

    await sleep(1000);
    const lines = nginxLogSince(since);
    expect(lines.length, 'nginx_access.log lines of this test').toBeGreaterThanOrEqual(30);
    const addrs = new Set(lines.flatMap((f) => f[2].split(',').map((a) => a.trim())).filter((a) => a && a !== '-'));
    expect(addrs.size, `upstreams in nginx_access.log: ${[...addrs].join(' ')}`).toBeGreaterThanOrEqual(2);
    for (const f of lines) expect(f[f.length - 1], 'log last field').toBe(TAG);
  } finally {
    await closeAll(staff, admin);
  }
});

test('TC-FO-1 stop mock-ai-1 → 20 + 1 items final, no ERROR · /telemetry mock-ai-1 down · mock-ai-0 up', async ({ browser }) => {
  test.setTimeout(600_000);
  const staff = await apiLogin('staff1');
  let s: Session | undefined;
  let admin: Session | undefined;
  const stoppedAt = Date.now();
  composeHere(['stop', 'mock-ai-1']);
  try {
    await apiSubmitOk(staff, range(1, 20).map((i) => `r11_w1_p1_fo${two(i)}.jpg`));
    await apiWaitFinal(staff, 20, 180_000);
    const wait = stoppedAt + 31_000 - Date.now();
    if (wait > 0) await sleep(wait);
    note(`21st item sent ${((Date.now() - stoppedAt) / 1000).toFixed(1)} s after the stop`);
    await apiSubmitOk(staff, ['r11_w1_p1_fo01.jpg']);
    await apiWaitFinal(staff, 21, 120_000);

    // recorded check phase
    s = await login(browser, 'staff1');
    const rows = await waitFinal(s.page, 21, 30_000);
    expect(rows.length).toBe(21);
    expect(rows.filter((x) => x.status !== 'OK').map((x) => `${x.item}=${x.status}`), 'not OK (ERROR) rows').toEqual([]);
    admin = await login(browser, 'admin1');
    const t = await upstreamRows(admin.page);
    note(`telemetry: ${t.rows.map((u) => `${u.upstream}=${u.count}/${u.state}`).join(' ')}`);
    const m1 = t.rows.filter((u) => portOf(u.upstream) === MOCK_PORT['mock-ai-1']);
    const m0 = t.rows.filter((u) => portOf(u.upstream) === MOCK_PORT['mock-ai-0']);
    expect(m1.map((u) => u.state), 'mock-ai-1 (:8201) upstream-row').toEqual(['down']);
    expect(m0.map((u) => u.state), 'mock-ai-0 (:8101) upstream-row').toEqual(['up']);
    expect(m0[0].count, 'mock-ai-0 answers').toBeGreaterThanOrEqual(21);
    await sleep(1500);
  } finally {
    composeHere(['start', 'mock-ai-1']);
    await closeAll(s, admin);
    await disposeAll(staff);
    await sleep(3000);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// BUG_MODE=1

const RULE_OF_TC = (id: string): string | null => /^TC-(R[1-4]|G[3-6])-\d+$/.exec(id)?.[1] ?? null;

interface ChildTest {
  id: string;
  title: string;
  status: string;
  error: string;
}

/** tests of a Playwright JSON report: TC id from the title, last result */
function childTests(report: unknown): ChildTest[] {
  const out: ChildTest[] = [];
  type Suite = { specs?: { title: string; tests: { results: { status: string; error?: { message?: string } }[] }[] }[]; suites?: Suite[] };
  const walk = (s: Suite) => {
    for (const sp of s.specs ?? [])
      for (const t of sp.tests) {
        const r = t.results.at(-1);
        const id = /^(TC-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/.exec(sp.title)?.[1];
        if (r && id) out.push({ id, title: sp.title, status: r.status, error: (r.error?.message ?? '').split('\n')[0].replace(/\x1b\[[0-9;]*m/g, '') });
      }
    for (const x of s.suites ?? []) walk(x);
  };
  for (const s of (report as { suites?: Suite[] }).suites ?? []) walk(s);
  return out;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

test('TC-BUG-1 BUG_MODE=1 → same runner over 4.1–4.2 (not BUG-1, GPU-1) → ≥ 3 rules of R1–R4 · G3–G6 fail', async ({ browser, request }) => {
  test.setTimeout(3 * 3_600_000);
  const mode = process.env.TC_BUG_MODE || 'switch';
  test.skip(CHILD, 'inside the BUG_MODE=1 run itself');
  test.skip(mode === 'skip', 'TC_BUG_MODE=skip');

  const work = path.join(os.tmpdir(), `e2e-bugmode-${RUN}`);
  mkdirSync(work, { recursive: true });
  const override = path.join(work, 'bug-mode.compose.yml');
  if (mode === 'switch') {
    writeFileSync(override, 'services:\n  web:\n    environment:\n      BUG_MODE: "1"\n');
    composeHere(['up', '-d', '--no-deps', '--no-build', 'web'], [override]);
    await sleep(3000);
    await waitHealthy(request, 600_000);
  }
  let tests: ChildTest[] = [];
  let runnerExit = 0;
  try {
    const json = path.join(work, 'results.json');
    const req = createRequire(__filename);
    const cli = path.join(path.dirname(req.resolve('@playwright/test/package.json')), 'cli.js');
    const config = path.join(__dirname, 'playwright.config.ts');
    // a clean runner: drop this worker's TEST_* / Playwright internals, keep the user's settings
    const env: NodeJS.ProcessEnv = {};
    for (const [k, v] of Object.entries(process.env))
      if (!/^(TEST_WORKER_INDEX|TEST_PARALLEL_INDEX|PLAYWRIGHT_TEST|PLAYWRIGHT_JSON_OUTPUT_\w+|FORCE_COLOR)$/.test(k)) env[k] = v;
    const t0 = Date.now();
    try {
      await promisify(execFile)(
        process.execPath,
        [cli, 'test', '-c', config, '--grep-invert', 'TC-BUG-1|TC-GPU-1', '--reporter=json', '--output', path.join(work, 'out')],
        {
          cwd: __dirname,
          env: { ...env, E2E_BUG_CHILD: '1', PW_VIDEO: 'off', PLAYWRIGHT_JSON_OUTPUT_NAME: json, PLAYWRIGHT_JSON_OUTPUT_FILE: json },
          maxBuffer: 256 * 1024 * 1024,
          timeout: 3 * 3_600_000 - 900_000,
        },
      );
    } catch (e) {
      runnerExit = (e as { code?: number }).code ?? 1; // failing tests = exit 1, expected here
    }
    note(`runner (BUG_MODE=1) took ${((Date.now() - t0) / 60_000).toFixed(1)} min, exit ${runnerExit}`);
    expect(existsSync(json), `runner wrote no JSON report (exit ${runnerExit})`).toBe(true);
    tests = childTests(JSON.parse(readFileSync(json, 'utf8')));
  } finally {
    if (mode === 'switch') {
      composeHere(['up', '-d', '--no-deps', '--no-build', 'web']);
      await sleep(3000);
      await waitHealthy(request, 600_000);
      await resetAll(request).catch(() => undefined);
    }
  }

  // a rule counts only when its TC failed on an expectation; setup / browser / timeout failures are not bugs found
  const infra = (t: ChildTest) => t.status !== 'failed' || /browserType\.launch|Executable doesn't exist|ECONNREFUSED|net::ERR_|Target .*closed/.test(t.error);
  const failedTc = tests.filter((t) => t.status !== 'passed' && t.status !== 'skipped' && !infra(t));
  const broken = tests.filter((t) => t.status !== 'passed' && t.status !== 'skipped' && infra(t));
  const rules = [...new Set(failedTc.map((t) => RULE_OF_TC(t.id)).filter((r): r is string => r !== null))].sort();
  const passed = tests.filter((t) => t.status === 'passed').length;
  const summary = [
    `BUG_MODE=1 · ${tests.length} Test Cases · ${passed} passed · ${failedTc.length} failed`,
    `rules failing (R1–R4 · G3–G6): ${rules.join(' ') || 'none'} (${rules.length})`,
    ...broken.map((t) => `NOT RUN ${t.id} ${t.status}: ${t.error}`),
    ...failedTc.map((t) => `${t.id} ${t.status}: ${t.error}`),
  ].join('\n');
  console.log(`[TC-BUG-1]\n${summary}`);
  await test.info().attach('bug-mode-summary.txt', { body: summary, contentType: 'text/plain' });

  // recorded: the runner summary only (≤ 20 s)
  const { context, page } = await openLogin(browser);
  try {
    const rowsHtml = tests
      .map((t) => {
        const bad = t.status !== 'passed' && t.status !== 'skipped';
        const rule = RULE_OF_TC(t.id);
        return `<tr class="${bad ? 'bad' : ''}"><td>${esc(t.id)}</td><td>${bad ? 'FAIL' : esc(t.status)}</td><td>${rule && bad ? esc(rule) : ''}</td><td>${esc(bad ? t.error.slice(0, 110) : '')}</td></tr>`;
      })
      .join('');
    await page.setContent(
      `<!doctype html><meta charset="utf-8"><style>body{font:13px system-ui;margin:12px}h1{font-size:18px;margin:0 0 4px}
       table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:1px 6px;white-space:nowrap;overflow:hidden;max-width:520px}
       .bad{background:#fde2e2}.big{font-size:16px;font-weight:600;margin:6px 0}</style>
       <h1>TC-BUG-1 · BUG_MODE=1 · ${esc(TAG)} · runner tests/e2e (4.1–4.2, not TC-BUG-1 / TC-GPU-1)</h1>
       <div class="big" data-testid="bug-summary" data-rules="${esc(rules.join(' '))}">Rules failing (R1–R4 · G3–G6): ${esc(rules.join(' · ') || 'none')} = ${rules.length} · expected ≥ 3</div>
       <div>${tests.length} Test Cases · ${passed} passed · ${failedTc.length} failed</div>
       <table>${rowsHtml}</table>`,
    );
    await sleep(3000);
    const bad = page.locator('tr.bad').first();
    if (await bad.count()) await bad.scrollIntoViewIfNeeded();
    await sleep(3000);
  } finally {
    await context.close();
  }

  expect(tests.length, 'Test Cases run with BUG_MODE=1').toBeGreaterThan(0);
  expect(broken.map((t) => `${t.id}: ${t.error}`), 'Test Cases that could not run with BUG_MODE=1').toEqual([]);
  // the bugs sit at one edge each, so normal work still passes (BUGS-SECRET · V1)
  const control = ['TC-SYS-1', 'TC-AUTH-1', 'TC-G1-1', 'TC-G3-1'];
  expect(tests.filter((t) => control.includes(t.id)).map((t) => `${t.id} ${t.status}`), 'controls with BUG_MODE=1').toEqual(
    control.filter((id) => tests.some((t) => t.id === id)).map((id) => `${id} passed`),
  );
  expect(rules.length, `rules failing with BUG_MODE=1: ${rules.join(' ') || 'none'}`).toBeGreaterThanOrEqual(3);
  rmSync(work, { recursive: true, force: true });
});
