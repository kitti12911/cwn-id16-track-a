// Playwright e2e for TEST-PLAN 4.1 (min.spec.ts) and 4.2 (rules.spec.ts) against the mock-mode stack:
//   cd app && cp .env.example .env && docker compose up -d --build
//   cd tests/conformance && npm ci && npx playwright install chromium     (one Playwright for both folders)
//   cd ../e2e && ln -sfn ../conformance/node_modules node_modules && ../conformance/node_modules/.bin/playwright test
// One database, reset per test: workers 1, file order. Video on (960 × 540 webm per context) → evidence/gif/TC-*.gif
// with `node ../../dashboard/tc_gifs.mjs --results test-results/results.json`. PW_VIDEO=off turns video off.

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['json', { outputFile: process.env.PW_JSON || '../evidence/results.json' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:3430',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.PW_VIDEO === 'off' ? 'off' : { mode: 'on', size: { width: 960, height: 540 } },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
