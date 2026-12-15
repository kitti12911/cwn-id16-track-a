# BloodCount serving and load configuration check

Checked against problem 09, the 15 December brief and T0 kit. These are configuration and CPU-side checks; no GPU benchmark or live failover was performed.

| Check | Result |
| --- | --- |
| GPU NGINX c1, c2 and c3 render | PASS: all three render and pass `nginx -t`. |
| Body limit and retries | PASS: each rendered GPU config has `client_max_body_size 32m` and `proxy_next_upstream error timeout http_502 http_503 non_idempotent`; mock template has the same directives. |
| API key | PASS: rendered GPU configs contain no supplied key; the separate runtime map holds it. Mock template contains an environment placeholder, not a literal key. |
| Track A ports and processes | PASS: c1/c2 use 8101 on GPU 0; default c3 uses 8101–8104 on GPU 0 and 8201–8204 on GPU 1. Default micro-batch is 32 with 5 ms wait; c1 uses batch 1. |
| Load levels | PASS: 1, 2, 4, 8, 16, 32, 48, 64, 96, 128, 192, 256; 10 s warm-up, 60 s measurement, 60 s timeout, stop after two consecutive failing levels. |
| BloodCount SLO | PASS: p95 latency ≤ 500 ms and error rate < 1%, with nearest-rank percentile. |
| Failover buckets | PASS: requests started before 30 s and still in flight at the actual stop are assigned to [30, 40); boundary and actual-stop behavior covered by `test_summarize.py`. |
| AI tests | PASS: `python -m pytest ai/tests -q` — 212 passed, 5 skipped, 1 deprecation warning (57.62 s). |

Separate finding reported to the shared board: `ai/problems/p09.py` specifies `HIDDEN_COUNT = 100`, whereas the T0 kit lists 36 BloodCount hidden items. This is outside the serving/load configuration block.
