// Run from app: tests/conformance/node_modules/.bin/tsx tests/e2e/gen-fixtures.ts
// Output is disposable and ignored by Git. Names implement the BloodCount mock contract.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { encodeJpeg, MAX_IMAGE_BYTES } from '../../app/tests/conformance/fixtures';
import { isCompleteImage } from '../../app/web/lib/rules';

const out = path.join(__dirname, 'fixtures-out');
const cases: Array<[string, string, string]> = [
  ['r11_w1_p1.jpg', 'OK', 'TC-R1-1'], ['r11_w2_p1.jpg', 'WARN', 'TC-R1-2, TC-G8-1'],
  ['r11_w3_p1.jpg', 'ALERT', 'TC-R1-3'], ['r11_w4_p1.jpg', 'ALERT', 'TC-R1-4'],
  ['r11_w1_p3.jpg', 'OK', 'TC-R2-1'], ['r11_w1_p4.jpg', 'WARN', 'TC-R2-2'],
  ['r11_w1_p5.jpg', 'WARN', 'TC-R2-3'], ['r4_w1_p1.jpg', 'ALERT', 'TC-R3-1'],
  ['r5_w1_p1.jpg', 'WARN', 'TC-R3-2'], ['r6_w1_p1.jpg', 'WARN', 'TC-R3-3'],
  ['r7_w1_p1.jpg', 'WARN', 'TC-R3-4'], ['r8_w1_p1.jpg', 'OK', 'TC-R3-5'],
  ['r9_w1_p1.jpg', 'OK', 'TC-R3-6'], ['r0_w0_p0.jpg', 'INVALID', 'TC-R4-1'],
  ['r0_w1_p0.jpg', 'ALERT', 'TC-R4-2'], ['r37_w1_p1.jpg', 'OK', 'TC-R4-3'],
  ['r38_w1_p1.jpg', 'OK', 'TC-R4-4'], ['r39_w1_p1.jpg', 'INVALID', 'TC-R4-5'],
  ['r39_w3_p0.jpg', 'INVALID', 'TC-PRI-1'], ['slide.jpg', 'OK', 'TC-MOCK-1'],
  ['r0_w1_p1.jpg', 'ALERT', 'TC-R4-6'], ['r6_w3_p1.jpg', 'ALERT', 'V6 supplemental'],
  ['r6_w1_p4.jpg', 'WARN', 'V6 supplemental'], ['r11_w3_p4.jpg', 'ALERT', 'V6 supplemental'],
  ['r11_w1_p1_ok.jpg', 'OK (attempt 1)', 'TC-G5-1'],
  ['r11_w1_p1_fail2.jpg', 'OK (attempt 3)', 'TC-G5-1'],
  ['r11_w1_p1_poison.jpg', 'ERROR (attempt 3)', 'TC-G5-2, TC-G9-1, TC-G11-1'],
  ['r11_w1_p1_a.jpg', 'OK', 'TC-G5-2'], ['r11_w1_p1_b.jpg', 'OK', 'TC-G5-2'],
  ['r0_w0_p0_x.jpg', 'INVALID', 'TC-G9-1, TC-G11-1'],
];
function series(prefix: string, start: number, end: number, width: number, status: string, tc: string) {
  for (let n = start; n <= end; n++) cases.push([`${prefix}${String(n).padStart(width, '0')}.jpg`, status, tc]);
}
series('r11_w1_p1_', 1, 31, 2, 'OK', 'TC-G1-1, TC-G1-2, TC-G2-2, TC-G6-1, TC-G6-2, TC-G9-1, TC-G10-1, TC-G10-2, TC-G10-3, TC-G11-1, TC-G12-1');
series('r11_w2_p1_', 1, 30, 2, 'WARN', 'TC-G9-1, TC-G10-1, TC-G10-2, TC-G10-3, TC-G11-1');
series('r11_w1_p1_u', 1, 6, 1, 'OK', 'TC-G3-1, TC-G3-2');
series('r11_w1_p1_u', 1, 10, 2, 'OK', 'TC-G4-1, TC-G4-2');
series('r11_w1_p1_n', 1, 10, 2, 'OK', 'TC-G4-1');
series('r11_w1_p1_lb', 1, 30, 2, 'OK', 'TC-LB-1');
series('r11_w1_p1_fo', 1, 20, 2, 'OK', 'TC-FO-1');
for (let batch = 1; batch <= 10; batch++) series(`r11_w1_p1_b${batch}_`, 1, 30, 2, 'OK', 'TC-UI-1');

export function generateFixtures(): string {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const jpeg = encodeJpeg(640, 480);
  if (!isCompleteImage(jpeg)) throw new Error('Generated JPEG failed G2 validation');
  for (const [name] of cases) writeFileSync(path.join(out, name), jpeg);
  for (const [name, size] of [['slide_max5mb.jpg', MAX_IMAGE_BYTES], ['slide_over5mb.jpg', MAX_IMAGE_BYTES + 1]] as const) {
    const padded = Buffer.concat([jpeg, Buffer.alloc(size - jpeg.length)]);
    if (!isCompleteImage(padded) || padded.length !== size) throw new Error(`Invalid edge fixture: ${name}`);
    writeFileSync(path.join(out, name), padded);
  }
  writeFileSync(path.join(out, 'r11_w1_p1_fake.jpg'), 'not an image');
  return out;
}
if (require.main === module) console.log(`fixtures → ${generateFixtures()} (${cases.length + 3} files)`);
