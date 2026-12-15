# BloodCount mock fixtures

From `app/`, run `tests/conformance/node_modules/.bin/tsx tests/e2e/gen-fixtures.ts` after installing the conformance dependencies (`cd tests/conformance && npm ci`). Output is in the ignored `tests/e2e/fixtures-out/` directory; rerunning replaces that directory. Images are real 640 × 480 JPEGs except the intentionally fake file. The same valid JPEG is reused because the mock derives the answer from the filename. Number ranges below are inclusive, and describe each generated filename; files can be reused across submissions.

| File | Expected status / outcome | TC id |
| --- | --- | --- |
| `r11_w1_p1.jpg` | OK | TC-R1-1 |
| `r11_w2_p1.jpg` | WARN | TC-R1-2, TC-G8-1 |
| `r11_w3_p1.jpg` | ALERT | TC-R1-3 |
| `r11_w4_p1.jpg` | ALERT | TC-R1-4 |
| `r11_w1_p3.jpg` | OK | TC-R2-1 |
| `r11_w1_p4.jpg` | WARN | TC-R2-2 |
| `r11_w1_p5.jpg` | WARN | TC-R2-3 |
| `r4_w1_p1.jpg` | ALERT | TC-R3-1 |
| `r5_w1_p1.jpg` | WARN | TC-R3-2 |
| `r6_w1_p1.jpg` | WARN | TC-R3-3 |
| `r7_w1_p1.jpg` | WARN | TC-R3-4 |
| `r8_w1_p1.jpg` | OK | TC-R3-5 |
| `r9_w1_p1.jpg` | OK | TC-R3-6 |
| `r0_w0_p0.jpg` | INVALID | TC-R4-1 |
| `r0_w1_p0.jpg` | ALERT | TC-R4-2 |
| `r37_w1_p1.jpg` | OK | TC-R4-3 |
| `r38_w1_p1.jpg` | OK | TC-R4-4 |
| `r39_w1_p1.jpg` | INVALID | TC-R4-5 |
| `r0_w1_p1.jpg` | ALERT | TC-R4-6 |
| `r39_w3_p0.jpg` | INVALID | TC-PRI-1 |
| `slide.jpg` | OK (default counts) | TC-MOCK-1 |
| `r6_w3_p1.jpg` | ALERT | V6 supplemental |
| `r6_w1_p4.jpg` | WARN | V6 supplemental |
| `r11_w3_p4.jpg` | ALERT | V6 supplemental |
| `slide_max5mb.jpg` | OK; 5,242,880 bytes | TC-G2-1 |
| `slide_over5mb.jpg` | batch rejected; 5,242,881 bytes | TC-G2-2 |
| `r11_w1_p1_fake.jpg` | batch rejected; text, not an image | TC-G2-2 |
| `r11_w1_p1_01.jpg`–`r11_w1_p1_31.jpg` | OK when accepted; 31-file batch rejected | TC-G1-1, TC-G1-2, TC-G2-2, TC-G6-1, TC-G6-2, TC-G9-1, TC-G10-1, TC-G10-2, TC-G10-3, TC-G11-1, TC-G12-1 |
| `r11_w2_p1_01.jpg`–`r11_w2_p1_30.jpg` | WARN | TC-G9-1, TC-G10-1, TC-G10-2, TC-G10-3, TC-G11-1 |
| `r11_w1_p1_u1.jpg`–`r11_w1_p1_u6.jpg` | OK when accepted; urgent batch of 6 rejected | TC-G3-1, TC-G3-2 |
| `r11_w1_p1_u01.jpg`–`r11_w1_p1_u10.jpg` | OK; urgent ordering | TC-G4-1, TC-G4-2 |
| `r11_w1_p1_n01.jpg`–`r11_w1_p1_n10.jpg` | OK; normal ordering | TC-G4-1 |
| `r11_w1_p1_ok.jpg` | OK, 1 attempt | TC-G5-1 |
| `r11_w1_p1_fail2.jpg` | OK, 3 attempts | TC-G5-1 |
| `r11_w1_p1_poison.jpg` | ERROR, 3 attempts | TC-G5-2, TC-G9-1, TC-G11-1 |
| `r11_w1_p1_a.jpg`, `r11_w1_p1_b.jpg` | OK | TC-G5-2 |
| `r0_w0_p0_x.jpg` | INVALID | TC-G9-1, TC-G11-1 |
| `r11_w1_p1_b1_01.jpg`–`r11_w1_p1_b10_30.jpg` | OK; batches 1–10, each numbered 01–30 | TC-UI-1 |
| `r11_w1_p1_lb01.jpg`–`r11_w1_p1_lb30.jpg` | OK | TC-LB-1 |
| `r11_w1_p1_fo01.jpg`–`r11_w1_p1_fo20.jpg` | OK | TC-FO-1 |

G6, G9–G12 use repeated submissions of these numbered fixtures to reach the specified counts. TC-G1-2 also submits no file. TC-SYS-1, TC-AUTH-1 and TC-BUG-1 are system/configuration cases; TC-GPU-1 uses the actual hidden evaluation inputs, which are not generated here. TEST-DATA's hidden-set count conflicts with the T0 kit: the T0 kit specifies 36 images; no hidden inputs are included or fabricated.
