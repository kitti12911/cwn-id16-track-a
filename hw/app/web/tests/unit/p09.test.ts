// Problem 09 BloodCount: one test per boundary row of the repo TEST-DATA §2 (TC ids of hw/test/TEST-PLAN.md),
// end to end through the mock (mockRaw → JSON → toAnswer → statusFor) and with BUG_MODE on (bugs are G3/G4/G6 only).
// Rows are typed again from ref/problems/09_bloodcount.md §5 L180–190 / §9 L240–245, not copied from p09.ts.

import { describe, expect, it } from 'vitest';
import { p09 } from '../../problems/p09';
import type { Status } from '../../problems/types';
import { statusFor } from '../../lib/rules';

type Row = [tc: string, file: string, counts: [number, number, number], expect: Status];

const ROWS: Row[] = [
  ['TC-R1-1 wbc = 2 below', 'r11_w1_p1.jpg', [11, 1, 1], 'OK'],
  ['TC-R1-2 wbc = 2 at / wbc = 3 below', 'r11_w2_p1.jpg', [11, 2, 1], 'WARN'],
  ['TC-R1-3 wbc = 2 above / wbc = 3 at', 'r11_w3_p1.jpg', [11, 3, 1], 'ALERT'],
  ['TC-R1-4 wbc = 3 above', 'r11_w4_p1.jpg', [11, 4, 1], 'ALERT'],
  ['TC-R2-1 plt = 4 below', 'r11_w1_p3.jpg', [11, 1, 3], 'OK'],
  ['TC-R2-2 plt = 4 at', 'r11_w1_p4.jpg', [11, 1, 4], 'WARN'],
  ['TC-R2-3 plt = 4 above', 'r11_w1_p5.jpg', [11, 1, 5], 'WARN'],
  ['TC-R3-1 rbc = 5 below', 'r4_w1_p1.jpg', [4, 1, 1], 'ALERT'],
  ['TC-R3-2 rbc = 5 at', 'r5_w1_p1.jpg', [5, 1, 1], 'WARN'],
  ['TC-R3-3 rbc = 5 above', 'r6_w1_p1.jpg', [6, 1, 1], 'WARN'],
  ['TC-R3-4 rbc = 8 below', 'r7_w1_p1.jpg', [7, 1, 1], 'WARN'],
  ['TC-R3-5 rbc = 8 at', 'r8_w1_p1.jpg', [8, 1, 1], 'OK'],
  ['TC-R3-6 rbc = 8 above', 'r9_w1_p1.jpg', [9, 1, 1], 'OK'],
  ['TC-R4-1 T = 1 below (T 0)', 'r0_w0_p0.jpg', [0, 0, 0], 'INVALID'],
  ['TC-R4-2 T = 1 at (T 1, R3)', 'r0_w1_p0.jpg', [0, 1, 0], 'ALERT'],
  ['TC-R4-3 T = 40 below (T 39)', 'r37_w1_p1.jpg', [37, 1, 1], 'OK'],
  ['TC-R4-4 T = 40 at (T 40)', 'r38_w1_p1.jpg', [38, 1, 1], 'OK'],
  ['TC-R4-5 T = 40 above (T 41)', 'r39_w1_p1.jpg', [39, 1, 1], 'INVALID'],
  ['TC-R4-6 T = 1 above (T 2, R3)', 'r0_w1_p1.jpg', [0, 1, 1], 'ALERT'],
  ['TC-PRI-1 R4 INVALID beats R1 ALERT (T 42)', 'r39_w3_p0.jpg', [39, 3, 0], 'INVALID'],
  ['G7 R1 ALERT beats R3 WARN', 'r6_w3_p1.jpg', [6, 3, 1], 'ALERT'],
  ['G7 R2 WARN + R3 WARN', 'r6_w1_p4.jpg', [6, 1, 4], 'WARN'],
  ['G7 R2 "at least WARN" keeps R1 ALERT', 'r11_w3_p4.jpg', [11, 3, 4], 'ALERT'],
  ['TC-MOCK-1 bad name → r12_w1_p1', 'slide.jpg', [12, 1, 1], 'OK'],
  // §4 answer schema 0–999 (L147–149): 999 is the last count a mock name may carry, 1000 = "another name"
  ['SCHEMA-1 rbc = 999 at (T 1001, R4)', 'r999_w1_p1.jpg', [999, 1, 1], 'INVALID'],
  ['SCHEMA-2 rbc = 1000 above → r12_w1_p1', 'r1000_w1_p1.jpg', [12, 1, 1], 'OK'],
  ['SCHEMA-3 wbc = 1000 above → r12_w1_p1', 'r11_w1000_p1.jpg', [12, 1, 1], 'OK'],
  ['SCHEMA-4 plt = 1000 above → r12_w1_p1', 'r11_w1_p1000.jpg', [12, 1, 1], 'OK'],
];

function run(file: string, bug: boolean) {
  const raw = JSON.parse(JSON.stringify(p09.mockRaw(file, null)));
  const answer = p09.toAnswer(raw);
  return { answer, status: statusFor(p09, answer, { name: file, text: null }, bug) };
}

describe('09 BloodCount · TEST-DATA §2 boundary rows', () => {
  it.each(ROWS)('%s', (_tc, file, [rbc, wbc, plt], expected) => {
    for (const bug of [false, true]) {
      const { answer, status } = run(file, bug);
      expect(answer).toEqual({ rbc, wbc, plt }); // the 3 boxes below conf_threshold 0.25 are not counted
      expect(status).toBe(expected);
    }
  });

  it('every row is in p09.boundaryCases with the same status', () => {
    for (const [tc, file, , expected] of ROWS) {
      const found = p09.boundaryCases.find((c) => c.input === file);
      expect(found, tc).toBeDefined();
      expect(found!.expect, tc).toBe(expected);
    }
  });

  it('mock adds exactly 3 uncounted boxes at conf 0.15 · 0.2499 · 0.10 (TEST-DATA §1)', () => {
    const raw = p09.mockRaw('r1_w0_p0.jpg', null) as { boxes: { conf: number }[]; conf_threshold: number };
    expect(raw.conf_threshold).toBe(0.25);
    expect(raw.boxes.map((b) => b.conf).sort()).toEqual([0.1, 0.15, 0.2499, 0.9]);
  });

  it('§4 answer = boxes with conf ≥ conf_threshold (equal counts, 0.2499 does not)', () => {
    const box = (cls: string, conf: number) => ({ cls, conf, xyxy: [0, 0, 1, 1] });
    const raw = { boxes: [box('RBC', 0.25), box('WBC', 0.2499), box('Platelets', 0.25)], conf_threshold: 0.25, imgsz: 640 };
    expect(p09.toAnswer(raw)).toEqual({ rbc: 1, wbc: 0, plt: 1 });
  });
});

describe('09 BloodCount · §4 answer schema 0–999 on toAnswer', () => {
  const box = (cls: string) => ({ cls, conf: 0.9, xyxy: [0, 0, 1, 1] });
  const raw = (cls: string, n: number) => ({ boxes: Array.from({ length: n }, () => box(cls)), conf_threshold: 0.25, imgsz: 640 });

  it.each([
    ['SCHEMA-5 999 RBC boxes at', 'RBC', 999, { rbc: 999, wbc: 0, plt: 0 }],
    ['SCHEMA-6 1000 RBC boxes above', 'RBC', 1000, null],
    ['SCHEMA-7 1000 WBC boxes above', 'WBC', 1000, null],
    ['SCHEMA-8 1000 Platelets boxes above', 'Platelets', 1000, null],
  ] as const)('%s', (_t, cls, n, want) => {
    expect(p09.toAnswer(raw(cls, n))).toEqual(want);
  });

  it('SCHEMA-6 answer null → ERROR (brief L470: cannot be converted, counted wrong)', () => {
    expect(statusFor(p09, p09.toAnswer(raw('RBC', 1000)), { name: 'x.jpg', text: null }, false)).toBe('ERROR');
  });

  it('a suffix does not bypass the limit: r11_w1_p1000_a.jpg → r12_w1_p1', () => {
    expect(run('r11_w1_p1000_a.jpg', false).answer).toEqual({ rbc: 12, wbc: 1, plt: 1 });
  });
});
