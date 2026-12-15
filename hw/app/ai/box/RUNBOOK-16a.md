# RUNBOOK-16a · box run of problem 09 BloodCount (track A)

Tag `hw-16a-j6fpzs` · nonce `j6fpzs684wbu` · SEED `4230798735` (`int(sha256(NONCE)[:8], 16)`) · examinee `16a`
Model YOLO11s on Roboflow `roboflow-100/bccd-ouzjz` v2 (Training Set 255 · Validation Set 73 · Test Set 36 never used)
Box: 2x RTX 4090, image `pytorch/pytorch:2.7.1-cuda12.8-cudnn9-runtime` (not `vastai/pytorch`), Vast.ai label `hw-16a-j6fpzs`
Script: `ai/box/run_16a.sh` (run it on the box as root). Train settings: `decisions/train-settings.md`.

## Commands

```bash
nohup bash ~/hw/app/ai/box/run_16a.sh all >> ~/hw/logs/run.log 2>&1 &   tail -f ~/hw/logs/run.log
bash ~/hw/app/ai/box/run_16a.sh status        # steps done · PHASE · phase start times · recorder pid + last push
bash ~/hw/app/ai/box/run_16a.sh <step>        # one step; it is skipped when ~/hw/state/<step>.done exists (FORCE=1 reruns it)
bash ~/hw/app/ai/box/run_16a.sh from <step>   # that step and every later one
bash ~/hw/app/ai/box/run_16a.sh mark serve    # after C1 is done on the Mac
bash ~/hw/app/ai/box/run_16a.sh plan          # dry run: lists steps and the train command, changes nothing
```

How resume works:

- Each step writes `~/hw/state/<step>.done` and its own log `~/hw/logs/<step>.log`.
- A failed step stops `all`. Fix the cause, then run `all` again. Finished steps are skipped.
- `~/hw/PHASE` only moves forward. `ALLOW_BACK=1` is needed to move it back.
- `train` resumes from `~/hw/work/yolo/run/weights/last.pt` and keeps the same deadline.
  - If there is no `last.pt`, `train` starts over with `--fresh`. Its `--max-minutes` is then shortened by the minutes the phase has already used, so the 60-minute phase limit still holds.
- `eval` sends only the ids that are missing (`--resume`). It never resends an item.
- `load` runs only the levels a config has not run yet. A config that has 2 failed levels in a row is finished.
- `failover` never runs twice, because `hw_checker` uses run 1.
- `all` stops at the serve gate with exit code 10.

The script never prints the API key, the GitHub token or the Roboflow key. Process matching is anchored, so it cannot hit an unrelated process:

- `pgrep -f '^VLLM::EngineCore'` and `pgrep -f '^[^ ]*python[^ ]* .*vllm'`.
- `kill` is used only on pids the script started: the recorder, `stats_server`, and the apt nginx through `/run/nginx.pid`.
- `kill -9` is never used.

## §1 Before renting (on the Mac)

1. Check `sha256sum t0_kit/recorder.py` = `954d3c36…5d4f3a` and that `hidden_eval_p09_bloodcount.zip` = `8c2402f3…d57675` (`SHA256SUMS.txt`). The script checks both again on the box.
2. The `evidence-live` orphan branch has `evidence/live/TAG` = `hw-16a-j6fpzs` (brief, step 1).
3. Rent the box with label `hw-16a-j6fpzs`. Run `vastai show instance <id> --raw | python -m ai.report.teardown scrub - --out vast_instance_start.json`.
4. Copy the files to the box:
   - `rsync -a --exclude node_modules --exclude .next --exclude '.env' --exclude '.env.*' --exclude fixtures-out app/ root@box:~/hw/app/` (`scp -r` cannot exclude, and the Mac `.env` holds the real key in GPU mode)
   - `scp recorder.py hidden_eval_p09_bloodcount.zip root@box:~/t0/`
   - Create `~/.hwenv` with `ROBOFLOW_API_KEY=...`, then `chmod 600`.
5. Once per repo, before the first commit of `main`: `bash hw/app/security/install-root-gitignore.sh <repo root>` must print `root .gitignore OK` (SECURITY-CHECK.md §2).
6. In the box shell, never in a file: `export GH_EVIDENCE_TOKEN=github_pat_... EVIDENCE_REPO=<owner>/<repo>`.
   - Optional: `VAST_INSTANCE_ID=<id>`, used if the recorder cannot find its instance id.

## §2 Steps

Times are planning estimates, not measurements. The total is about 1.5 to 2.5 hours on the box.

| # | Step | PHASE | Minutes | What it does | Evidence file it makes |
|---|---|---|---|---|---|
| 1 | `setup` | `setup` | ~1 | Checks the sha256 of `recorder.py` and the hidden zip. Writes `~/hw/NONCE` and `~/hw/TAG`. Installs git if it is missing. Creates the box-only API key at `~/hw/secret/api_key` (mode 600). | `~/hw/PHASE`=`setup` · `~/hw/state/setup.done` |
| 2 | `recorder` | `setup` | ~2 | **This is the first real job.** It clones `evidence-live` with the token, checks `TAG`, and starts `recorder.py` with `nohup python3 ~/t0/recorder.py --nonce j6fpzs684wbu --examinee 16a --repo ~/evidence --watch ~/hw/results --phase-file ~/hw/PHASE`. If line 1 of `~/recorder.log` says `instance_id=None`, it stops the recorder with `kill <pid>` and starts it again with `--instance-id <id>`. It waits for the first `push: ok`. | `~/recorder.log` · `evidence/live/heartbeat.jsonl` (first push) · `~/hw/state/recorder.pid` |
| 3 | `data` | `setup` | 6–8 | Installs apt `nginx ffmpeg … libgl1 libglib2.0-0`. Creates the venv (`--system-site-packages`, which keeps torch 2.7.1) with ultralytics and fastapi. Checks that `import cv2` works and that torch sees 2 GPUs. Checks that the Ultralytics augmentation defaults are the values in train-settings.md. Downloads the dataset with `prepare_data`, and checks that `split.json` has 255 / 73 images. Downloads `yolo11s.pt`, plus `yolo11n.pt` (for the AMP check) and Arial.ttf. Unzips `~/hidden_eval` (36 files, sha256 checked against the manifest). Early K6 check (`ai.box.k6`, fail closed: a missing or empty split, manifest or Roboflow `test/` folder is a FAIL; any shared sha256 is a FAIL). Writes the data card. Starts `stats_server` on 127.0.0.1:9100. | `results/train/split.json` · `~/hw/logs/env.json` · `~/hw/logs/DATA-CARD.md` |
| 4 | `train` | `train` | ~20–35 (internal stop at 47 min, limit 60) | Checks that the GPUs are idle: less than 1 GB used and no `VLLM::EngineCore`. Checks `torch.cuda.device_count() == 2`. Unsets `HF_HUB_OFFLINE`. Sets `PHASE` to `train`, then runs `train_yolo` with the command below. `train_yolo` writes `split.json` and runs the K6 check on it right before `model.train()` (`--k6-manifest/--k6-test-dir`); K6 FAIL = exit, no training. After the run it checks `finished=true`, `epochs_done >= 10`, `best.pt` and `baseline.pt`, conf between 0.10 and 0.90, `imgsz 640`, the seed formula, the tag, `gpus 1`, and phase time under 60 min. It then sets `PHASE` to `eval` at once. | `results/train/train-log.csv` · `val-log.csv` · `train-config.json` · `conf_sweep.json` · `curves.png` · `model-card.json` · `weights/best.pt` · `weights/baseline.pt` (copied after epoch 3 is saved) · `~/hw/logs/train_yolo.log` |
| 5 | `eval` | `eval` | 8–12 | Starts c3 behind NGINX (the NGINX logs start here). Runs the baseline (`baseline.pt`) on validation (73) and on the hidden set (36), then the trained model (`best.pt`) on both. Both models use the same conf from `train-config.json` and `imgsz 640`. Checks the line counts, unique ids, errors, and that both GPU groups (81xx / 82xx) answered. Errors are kept and never resent. | `results/train/val_predictions.jsonl` · `results/quality/baseline_predictions.jsonl` · `predictions.jsonl` · `manifest.csv` · `results/serving/nginx_access.log` · `nginx_error.log` · `~/hw/logs/eval_check.txt` |
| 6 | `serve` | `serve` | 10–15 (mostly C1 on the Mac) | Starts c3 with `best.pt`. Checks that a request without the key gets 401 and a request with the key gets 200 with `X-Upstream`. Writes the 10 C1 items to `~/c1_items`. **Gate:** the step exits with code 10 until `mark serve` (see §3). | `~/hw/logs/serve_probe.json` · `~/c1_items/` · on the Mac: `results/deploy/E2E.md` · `evidence/gif/gpu-e2e.gif` |
| 7 | `load` | `load` | 35–45 | Runs c1, then c2, then c3 at the brief's levels `1 2 4 8 16 32 48 64 96 128 192 256` (10 s warm-up, then 60 s each), with SLO p95 ≤ 500 ms and errors < 1 %. A config stops after 2 failed levels in a row. Runs `summarize` and checks that every config has capacity > 0. | `results/serving/loadgen_raw.jsonl` · `summary.json` · `nginx_c1.conf` · `nginx_c2.conf` · `nginx.conf` (no key in them) · on the Mac: `gpu-load.gif` during c3 |
| 8 | `failover` | `failover` | 3–4 | Starts c3 and waits 20 s so you can start the GIF. Runs `failover.py` with N_f = floor(cap_c3 × 0.5); the GPU 1 group is stopped at second 30. Checks `summary.json` → `failover.pass`. Starts c3 again. | `results/serving/failover_timeline.json` · `summary.json` (`failover`) · `nginx_error.log` upstream lines · on the Mac: `gpu-failover.gif` (seconds 25–45) |
| 9 | `teardown` | `teardown` | 6–10 (+ up to 10 waiting for `vast_instance_end.json`) | First checks that the sha256 of `best.pt` and of `baseline.pt` is already in `heartbeat.jsonl` (K5). Makes `train.mp4` and `eval.mp4`. Then it does these in order: 1. sets `PHASE` to `teardown`; 2. stops the cluster, NGINX and `stats_server`; 3. writes the bundle `~/bundle-16a.tar.gz` (raw logs are never gzipped or moved on the box; `gz_big` runs only on the Mac copy, §3); 4. waits for `vast_instance_end.json`; 5. runs `kill <recorder pid>` (never -9) and waits for `exit on signal … final_push=ok`. | `evidence/live/timelapse/train.mp4` · `eval.mp4` · `vast_instance_end.json` · `~/bundle-16a.tar.gz` · `~/hw/logs/recorder_exit.txt` · last heartbeat (`reason: exit`) |

The train command (from `decisions/train-settings.md`, set once in `TRAIN_ARGS` / `TRAIN_MAX_MIN` at the top of the script):

```bash
cd ~/hw/work && python -u -m ai.train.train_yolo --problem 09 --model yolo11s.pt --device 0 --imgsz 640 --batch 32 \
  --nbs 64 --epochs 40 --optimizer auto --patience 100 --workers 8 --conf-threshold auto --reserve-s 180 \
  --no-download --max-minutes 47 \
  --k6-manifest ~/hidden_eval/manifest.csv --k6-test-dir ~/hw/data/09/bccd-ouzjz-2/test --k6-out ~/hw/logs/k6_check.txt
```

## §3 Mac side, in parallel

| When | What |
|---|---|
| After `recorder` | Copy `vast_instance_start.json` to `~/evidence/evidence/live/` on the box (the recorder pushes it). Open the tunnel with `ssh -N -L 9100:127.0.0.1:9100 -L 8080:127.0.0.1:8080 -p <port> root@<host>`. |
| Before `train` (~1 min before) | Run `node dashboard/server.mjs &` and `node dashboard/capture.mjs` (`BOX`, `BOX_PORT`, `VAST_STATE`). Run `--check-vast` once first. Frames go to `~/evidence/evidence/live/timelapse/frames/train_0001.jpg …` every 20 s. Leave capture running through `eval`. The script warns if `train_0001.jpg` has not arrived after 90 s. |
| `serve` gate | 1. The web runs in GPU mode, with `AI_BASE_URL` going through the tunnel and `AI_API_KEY` = the content of the box's `~/hw/secret/api_key` (copy it with scp, never print it). 2. Copy `~/c1_items` from the box. 3. Record `gpu-e2e.gif` (10 items, `build-stamp`, both GPU groups `up`). 4. Copy the box's `results/serving/nginx_access.log` to `/tmp`, then run `python -m ai.eval.e2e_report report --hidden <unzipped hidden_eval> --access-log /tmp/nginx_access.log --tag hw-16a-j6fpzs --out hw/results/deploy/E2E.md`. 5. On the box, run `bash run_16a.sh mark serve && nohup bash run_16a.sh all >> ~/hw/logs/run.log 2>&1 &`. |
| `load` c3 | Record `gpu-load.gif` of `/telemetry`, with both GPU groups counting. |
| `failover` | Record `gpu-failover.gif` of seconds 25–45: GPU 1 goes `down` and GPU 0 keeps serving. |
| `teardown` | 1. Run `vastai show instance <id> --raw \| python -m ai.report.teardown scrub - --out vast_instance_end.json` and copy the file to `~/evidence/evidence/live/` on the box (the script waits up to 10 min). 2. When `TEARDOWN OK` appears, copy `~/bundle-16a.tar.gz` from the box. These are byte copies; never edit them. 3. Check on GitHub that the last `evidence-live` commit has the teardown heartbeat. 4. Destroy the box, then write `instances_empty.txt` with `teardown empty --run`. 5. Within 60 min, record `vast_backcheck.mp4`. 6. After 1–24 h, export `vast_billing.csv`, then make the closing push, delete the token, write `cost.md`, and create the Release `hw-final` with `best.pt` and `baseline.pt`. 7. On the Mac copy only, last before the final commit (HELPERS step 11): `python -m ai.report.gz_big hw/results/serving --apply --keep-dir ~/raw_logs-16a` (logs over 50,000,000 bytes become `.gz` + `.gz.sha256` with the raw sha256). |

Commit only `hidden_eval/manifest.csv`, which `run_eval` copies to `results/quality/manifest.csv`. Never commit the hidden images, `weights/` (they go to the Release), `~/hw/secret`, or `.hwenv`.

## §4 When something goes wrong

| Symptom | What to do |
|---|---|
| Line 1 of `recorder.log` says `instance_id=None` and the script cannot find an id | Run `VAST_INSTANCE_ID=<id> bash run_16a.sh recorder`. |
| First push not ok | Check the token (needs Contents: read/write on this repo only) and `EVIDENCE_REPO`, then rerun `recorder`. A running recorder is not started twice. |
| `import cv2` fails | `data` already installs `libgl1 libglib2.0-0`. Check `~/hw/logs/data.log`. |
| `data` fails at "aug defaults differ" | The installed Ultralytics version has different defaults from train-settings.md. Pin the version, or record the difference in the model card before you train. |
| GPU busy before train | Run `nvidia-smi`. Stop only the processes you started (anchored `pgrep` lines). Then rerun `train`. |
| Epoch 10 progress line shows `elapsed` > 150 s | The run will not finish 40 epochs in time. The deadline stops it cleanly at 47 min. If `epochs_done < 10`, the run is not compliant. Say so; do not report it as compliant. |
| Train crash | Run `train` again. It resumes from `last.pt` and keeps the same deadline and the same phase clock. |
| Eval check FAIL | Errors are kept and never resent. Explain them in `COMPARE.md`. |
| Failover did not pass | Do not rerun it, because `hw_checker` uses run 1. Report it as it is. |
| No `final_push=ok` | Do **not** destroy the box. Check `~/recorder.log` and the network, then start the recorder again and stop it again with `kill <pid>`. |

## Settings note

`decisions/train-settings.md` (40 epochs, nbs 64, patience 100, max-minutes 47, reserve 180, default augmentations) differs from the B07 judge's pick on the board and in `out/B07.md` (200 epochs, nbs 32, patience 200, max-minutes 50, reserve 120, plus `flipud 0.5` and `cache ram`). This script follows the decisions file, as the B08 task asks.

If that file changes, edit only `TRAIN_ARGS` and `TRAIN_MAX_MIN` at the top of `run_16a.sh`, and the env check in `do_data`. Keep `--device 0` (one GPU, no DDP), because DDP drops the `train-log` and `baseline.pt` callbacks.
