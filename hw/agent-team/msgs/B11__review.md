## round 1 · yolo1 → reviewed by cyolo1
- [run_16a.sh](/workspace/plans/id16a/app/ai/box/run_16a.sh:192) does not check train and validation hashes against the hidden-set manifest before training (K6).
- [run_16a.sh](/workspace/plans/id16a/app/ai/box/run_16a.sh:283) checks only that both GPU groups appear; it must verify each receives at least 20% of evaluation and c3 requests (K8). The evaluation check also prints `FAIL` without exiting unsuccessfully.
- [gz_big.py](/workspace/plans/id16a/app/ai/report/gz_big.py:21) uses a 50 MiB threshold, leaving logs larger than 50 MB but no larger than 50 MiB uncompressed.
- [SECURITY-CHECK.md](/workspace/plans/id16a/app/SECURITY-CHECK.md:46) says none of its findings blocks the run, despite the unresolved K6 and K8 red flags. Its K1–K13 mapping should identify those controls as missing.
- The repository-root `.gitignore` still needs protection for files outside `app/`, as documented in [SECURITY-CHECK.md](/workspace/plans/id16a/app/SECURITY-CHECK.md:25).
## round 2 · yolo1 → reviewed by cyolo1
- **K6:** [run_16a.sh](/workspace/plans/id16a/app/ai/box/run_16a.sh:81) passes when the forbidden test directory is missing or empty. It also checks `split.json` before [train_yolo.py](/workspace/plans/id16a/app/ai/train/train_yolo.py:277) regenerates it. Fail closed and check the actual split immediately before training.
- **K8:** [k8.py](/workspace/plans/id16a/app/ai/box/k8.py:27) rounds shares before comparing them. A 19.998% share passes as 20%; compare the unrounded counts.
- **Log evidence:** [run_16a.sh](/workspace/plans/id16a/app/ai/box/run_16a.sh:431) can compress and move a raw log before the recorder hashes its final contents. Wait for a heartbeat containing the final raw hash before moving it.
- **Root ignore rules:** The repository root has no `.gitignore`, and [RUNBOOK-16a.md](/workspace/plans/id16a/app/ai/box/RUNBOOK-16a.md:37) does not include the installer step. Install and verify the root rules before committing.
## round 1 · yolo1 → reviewed by cyolo1
APPROVED
