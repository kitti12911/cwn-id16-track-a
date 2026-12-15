# BUG_MODE · B03

Source: `/workspace/plans/repo-16a/hw/docs/BUGS-SECRET.md` (problem 09 BloodCount).

`web/lib/rules/bugs.ts` already matched BUGS-SECRET exactly when copied from the base, so it was not changed. It holds 3 bugs, each off by one at a single edge:

| Bug | Function | BUG_MODE=0 | BUG_MODE=1 | Wrong only at | Neighbours still right |
| --- | --- | --- | --- | --- | --- |
| BUG-G3 | `urgentBatchMax` | 5 | 6 | an urgent batch of 6 is accepted | 5 accepted · 7 rejected |
| BUG-G4 | `urgentRunMax` | 4 | 5 | a 5th urgent pick in a row while a normal item waits | runs of 3 and 4 behave correctly · with no normal waiting, urgent picks continue |
| BUG-G6 | `queueCapAccept` | 200 | 201 | P + n = 201 is accepted | 200 accepted · 202 → 429 `Retry-After: 60` |

Wiring (checked, not changed): `submitBatch` in `app/api/_lib/data.ts` passes `bug = env.BUG_MODE` to `validateBatch`, which calls `checkBatchSize` and `checkQueueCap`. `pickNext` in `lib/dispatcher` passes it to `nextPickGroup`. Rejection messages use the fixed constants (5 / 200), so neither the UI nor the API gives a hint.

## Tests

New file: `web/tests/unit/bugs.test.ts`, with 12 tests. For each bug it checks:

- BUG_MODE=0 is right at the edge and at both neighbours.
- BUG_MODE=1 is wrong at the edge only.

It also checks:

- The pick orders from TEST-DATA for G4. Normal mode gives `UUUUNUUUUNUUNNNNNNNN` and bug mode gives `UUUUUNUUUUUNNNNNNNNN`.
- TC-G6-2 (209 → `Retry-After: 120`, and urgent batches are never rejected) is the same in both modes.

Run: `cd web && npx vitest run tests/unit/bugs.test.ts tests/unit/rules.test.ts`. Result: 83/83 pass (12 + 71), and `tsc --noEmit` is clean.
