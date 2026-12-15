// BUG_MODE edges (repo hw/docs BUGS-SECRET): each planted bug is wrong only at its exact edge; neighbours stay right.

import { describe, expect, it } from 'vitest';
import {
  checkBatchSize,
  checkQueueCap,
  nextPickGroup,
  nextUrgentRun,
  PLANTED_BUGS,
  queueCapAccept,
  urgentBatchMax,
  urgentRunMax,
} from '../../lib/rules';

describe('bugs.ts values', () => {
  it('exactly 3 bugs: G3 · G4 · G6', () => {
    expect(PLANTED_BUGS.map((b) => b.id)).toEqual(['BUG-G3', 'BUG-G4', 'BUG-G6']);
  });
  it('BUG_MODE=0 exact · BUG_MODE=1 off by one', () => {
    expect([urgentBatchMax(false), urgentRunMax(false), queueCapAccept(false)]).toEqual([5, 4, 200]);
    expect([urgentBatchMax(true), urgentRunMax(true), queueCapAccept(true)]).toEqual([6, 5, 201]);
  });
});

describe('BUG-G3 urgent batch (TC-G3-2)', () => {
  const accepts = (n: number, bug: boolean) => checkBatchSize(n, true, bug).ok;
  it('BUG_MODE=0: 5 accept · 6 reject · 7 reject', () => {
    expect([5, 6, 7].map((n) => accepts(n, false))).toEqual([true, false, false]);
  });
  it('BUG_MODE=1: wrong only at 6', () => {
    expect([5, 6, 7].map((n) => accepts(n, true))).toEqual([true, true, false]);
  });
  it('normal batches untouched', () => {
    for (const bug of [false, true]) expect([6, 30, 31].map((n) => checkBatchSize(n, false, bug).ok)).toEqual([true, true, false]);
  });
});

/** Dispatcher picks (G4) for N normal + U urgent all QUEUED */
function picks(normal: number, urgent: number, bug: boolean): string {
  const q = { urgentQueued: urgent, normalQueued: normal, urgentRun: 0 };
  let out = '';
  for (let g = nextPickGroup(q, bug); g; g = nextPickGroup(q, bug)) {
    if (g === 'urgent') q.urgentQueued--;
    else q.normalQueued--;
    q.urgentRun = nextUrgentRun(q.urgentRun, g);
    out += g === 'urgent' ? 'U' : 'N';
  }
  return out;
}

describe('BUG-G4 urgent run while normal waits (TC-G4-1)', () => {
  const at = (urgentRun: number, bug: boolean, normalQueued = 1) => nextPickGroup({ urgentQueued: 9, normalQueued, urgentRun }, bug);
  it('BUG_MODE=0: run 3 → urgent · run 4 → normal', () => {
    expect([at(3, false), at(4, false)]).toEqual(['urgent', 'normal']);
  });
  it('BUG_MODE=1: run 3 → urgent (right) · run 4 → urgent (wrong) · run 5 → normal', () => {
    expect([at(3, true), at(4, true), at(5, true)]).toEqual(['urgent', 'urgent', 'normal']);
  });
  it('no normal waiting → urgent keeps going in both modes (TC-G4-2)', () => {
    for (const bug of [false, true]) {
      expect(at(4, bug, 0)).toBe('urgent');
      expect(picks(0, 10, bug)).toBe('U'.repeat(10));
    }
  });
  it('TEST-DATA order: 10 normal + 5 + 5 urgent', () => {
    expect(picks(10, 10, false)).toBe('UUUUNUUUUNUUNNNNNNNN'); // 1–4 · 5 · 6–9 · 10
    expect(picks(10, 10, true)).toBe('UUUUUNUUUUUNNNNNNNNN'); // 1–5 · 6 · 7–11 · 12
  });
});

describe('BUG-G6 normal queue cap (TC-G6-1)', () => {
  const cap = (pending: number, n: number, bug: boolean) => checkQueueCap(pending, n, false, bug);
  it('BUG_MODE=0: P + n = 199 · 200 accept · 201 → 429 Retry-After 60', () => {
    expect(cap(198, 1, false).ok).toBe(true);
    expect(cap(199, 1, false).ok).toBe(true);
    expect(cap(200, 1, false)).toMatchObject({ ok: false, rule: 'G6', http: 429, retryAfter: 60 });
  });
  it('BUG_MODE=1: 200 accept (right) · 201 accept (wrong) · 202 → 429 Retry-After 60 (right)', () => {
    expect(cap(199, 1, true).ok).toBe(true);
    expect(cap(200, 1, true).ok).toBe(true);
    expect(cap(200, 2, true)).toMatchObject({ ok: false, rule: 'G6', http: 429, retryAfter: 60 });
  });
  it('TC-G6-2 unchanged by the bug: P + n = 209 → Retry-After 120 · urgent never rejected', () => {
    for (const bug of [false, true]) {
      expect(cap(200, 9, bug)).toMatchObject({ ok: false, http: 429, retryAfter: 120 });
      expect(checkQueueCap(200, 5, true, bug).ok).toBe(true);
    }
  });
});
