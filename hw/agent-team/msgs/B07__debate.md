### Answer 1 (from yolo1)
# decisions/train-settings.md: YOLO11s on BCCD (problem 09, `hw-16a-j6fpzs`)

## Final setting

| Item | Value |
|---|---|
| GPUs | **1 GPU, no DDP** (`--device 0`, `gpus: 1` in `train-config.json`). GPU 1 stays idle during `train`. |
| Base model | `yolo11s.pt` (COCO), fine-tuned on 3 classes (`RBC` · `WBC` · `Platelets`, matched by name) |
| Data | train = Training Set 255 images · val = Validation Set 73 images · Test Set 36 is not in `data.yaml` (p09 `prepare_data`) |
| `imgsz` | **640**, the same value for the baseline, the trained model, the conf sweep, eval and serving |
| `batch` / `nbs` | **32 / 32**, so accumulate is 1. That gives 8 batches and 8 optimizer steps per epoch, and 1,600 rows in `train-log.csv`. |
| `epochs` | **200** (rule is at least 10) · `baseline.pt` is copied from `last.pt` at the end of epoch 3 by `on_model_save` |
| `patience` | **200** (early stop is effectively off, so the `close_mosaic` epochs at the end always run) |
| Optimizer | `auto`. For nc=3 with 1,600 iterations this resolves to AdamW, lr0 = 0.002·5/7 ≈ **0.001429**, momentum 0.9 (stored in `optimizer_resolved` and `learning_rate`). Warmup is 3 epochs, but Ultralytics uses at least 100 batches, so warmup ends at about epoch 12.5. |
| Augmentations | Ultralytics defaults: `mosaic 1.0`, `close_mosaic 10`, `fliplr 0.5`, `hsv_h 0.015 / s 0.7 / v 0.4`, `translate 0.1`, `scale 0.5`, `degrees 0`, `mixup 0`. Added: **`flipud 0.5`**, because smear cells look the same upside down. |
| Data loading | `workers 8`, **`cache="ram"`** (255 small JPGs, about 0.3 GB) |
| Seed | `SEED` from the nonce, `deterministic=True` (already in the script) |
| Stop guard | `--max-minutes 50 --reserve-s 120`. No optimizer step starts after 48:00. An epoch that would pass the limit is not started. |
| Checkpoint | `best.pt` = the epoch with the highest Ultralytics validation fitness, which is 0.1·mAP50 + 0.9·mAP50-95 on the Validation Set only |
| `conf_threshold` | `--conf-threshold auto`. Sweep 0.10–0.90 in 0.05 steps on the 73 val images with `best.pt`, and pick the highest `status_agreement`. That one value is used for the baseline, the trained model, eval and serving. |

Code change needed in `ai/train/train_yolo.py` (this block does not own the file): add `flipud=0.5, cache="ram"` to the `kw` passed to `model.train` (or expose them as `--flipud` and `--cache`). If nobody adds them, the run still works with the defaults; only the extra augmentation and the faster loading are lost.

## Command (on the box)

```bash
# setup phase: check the GPUs, then pre-fetch everything so `train` only trains
python3 -c "import torch;print(torch.cuda.is_available(), torch.cuda.device_count())"   # must print: True 2
#   dataset bccd-ouzjz v2 (ROBOFLOW_API_KEY, never printed) · yolo11s.pt · yolo11n.pt (Ultralytics AMP check) · Arial.ttf

echo train > ~/hw/PHASE
python -m ai.train.train_yolo --problem 09 --device 0 --imgsz 640 --batch 32 --nbs 32 \
  --epochs 200 --patience 200 --workers 8 --conf-threshold auto --max-minutes 50 --reserve-s 120
echo eval > ~/hw/PHASE          # switch right away; GPU idle time inside `train` lowers the K4 median util
```

## How `conf_threshold` is chosen (Validation Set only)

1. After training, `best.pt` predicts on the 73 Validation Set images once, with `imgsz 640`, `conf=0.10` and NMS IoU 0.7 (the defaults serving also uses). Every box with conf ≥ 0.10 is kept.
2. For each threshold t in {0.10, 0.15, …, 0.90}: count the boxes per class with conf ≥ t to get `answer`, apply R1–R4 and G7 to get a status, then compute `status_agreement` against the val labels.
3. Pick the t with the highest `status_agreement`. With 73 images one image is worth 1.37 points, so ties are common. Tie-break, in order:
   - the lowest `wape_rbc + wape_wbc + wape_plt` (a suggested addition to `sweep_conf`, if `metrics.compute` returns those values);
   - then the t closest to 0.25 (current code).
4. Write it to `conf_sweep.json` (full table) and to `conf_threshold` in `train-config.json`. The web, serving, `run_eval` and the baseline run all read this one value.
5. The Test Set (36) and the hidden eval set are never used for picking the epoch or the threshold. The threshold is chosen on the trained model only and is never tuned to make the baseline look worse.

## Expected minutes

| Part | Time |
|---|---|
| Start: imports, label cache, model load, AMP check, label plots | ~1.0 min |
| 200 epochs × ~4.5 s (train 8 batches ~1.5 s · val 73 images ~1.5 s · save `last`/`best` ~0.5 s · `curves.png` ~0.7 s) | ~15 min |
| Final val of `best.pt` + plots, conf sweep (1 predict pass + 17 thresholds), model card | ~1 min |
| **Expected total of the `train` phase** | **≈ 17 min** |
| Pessimistic (2× per epoch, ~9 s) | ≈ 32 min |
| Hard guard | stops by 50 min, which is 10 min under the 60-min rule (K5 / M2a) |

Abort rule: look at the `[progress] epoch 10/200 … elapsed=` line. If it shows more than 150 s (about 13 s per epoch, which projects past 45 min):
- press Ctrl-C;
- re-run with `--fresh --epochs 120 --max-minutes 45`. `--fresh` resets the script's clock, so subtract the minutes already used.

The `train` phase stays one phase. `baseline.pt` comes from the new run.

## Three reasons

1. **It fits the time limit with a wide margin.** About 17 min expected and about 32 min in the worst case. The 50-min guard stops the run before 60 min even if the box is slow. The run finishes all 200 epochs on its own, so the LR schedule and the 10 `close_mosaic` epochs at the end always run. The deadline guard is only a safety net.
2. **One GPU keeps the tested logging path and costs nothing here.** Ultralytics DDP re-launches training in a subprocess from a generated temp script, so hooks added with `model.add_callback` do not run there. Those hooks write `train-log.csv` per step, copy `baseline.pt` at epoch 3 and enforce the deadline, so DDP would break the log contract (K2/K5) and lose `baseline.pt`. With 255 images there are only 8 batches per epoch. NCCL start-up, gradient sync and rank-0 validation would cancel any speed gain. A single process with `deterministic=True` can be re-run from the seed, and K4 only needs one GPU with a median util of at least 30% during `train`. `cache="ram"` and 8 workers keep GPU 0 busy.
3. **The settings target the quality goals (≥ 70.0 and at least 5.0 points over the baseline).**
   - `imgsz 640` is the native long side of the 640×480 images, so there is no upscaling. Small platelets keep full detail. The same `imgsz` is used for the baseline and the trained model, as the rules require.
   - At about 4–6 ms per image on a 4090, 640 also leaves a large margin under the p95 ≤ 500 ms serving SLO.
   - 200 epochs of mosaic and both flips on a dataset this small reach the BCCD plateau (mAP50 around 0.9), and `best.pt` is picked on validation, which limits overfitting.
   - The baseline at the end of epoch 3 has had only 24 of its 100 warmup batches, so it stays weak. A gap of 5.0 points or more is very likely.

Files: I wrote no files in `app/`. The content above is for `decisions/train-settings.md`, and I added one line to the shared board. The flip and RAM-cache settings will only take effect once the owner of `ai/train/train_yolo.py` adds `flipud=0.5, cache="ram"`. Also flagged on the board: the problem file says the hidden eval set is 36 images, but REQUIREMENTS NFR-02 says 100.

### Answer 2 (from cyolo1)
Wrote [decisions/train-settings.md](/workspace/plans/id16a/app/decisions/train-settings.md).

## judge (yolo2)
FINAL: Answer 1's setting, unchanged. Use one GPU (`--device 0`, no DDP), `imgsz 640`, `batch 32`, `nbs 32`, `epochs 200`, `patience 200`, `workers 8`, `--max-minutes 50 --reserve-s 120` and `--conf-threshold auto`. `baseline.pt` comes from epoch 3 through the script's callback. The conf sweep runs from 0.10 to 0.90 in 0.05 steps on the 73 Validation Set images with `best.pt`, and picks the highest `status_agreement`. Ties go to the threshold closest to 0.25, which is what `sweep_conf` already does. The expected train phase is about 17 minutes, about 32 minutes in the worst case, with a hard stop at 50 minutes. One condition: `flipud=0.5` and `cache="ram"` are not flags in `ai/train/train_yolo.py` today. Until the owner of that file adds them, the run uses Ultralytics' default augmentations.

WINNER: 1

WHY: I checked both answers against `train_yolo.py` and `p09.py`. Both pick one GPU, 640, the epoch-3 baseline, `MAIN_METRIC = status_agreement` with the tie-break at 0.25, and the Validation-Set-only sweep, so both are valid. Answer 1 is better on three points:
- **More training steps:** `nbs 32` gives one optimizer step per batch. That is 8 steps per epoch and 1,600 in total, against Answer 2's 4 steps per epoch and 160 in total with `nbs 64` and 40 epochs. More steps should lift the trained model further above the weak epoch-3 baseline.
- **Better reasoning:** it explains why DDP is ruled out (Ultralytics DDP drops the callbacks that write the per-step log and `baseline.pt`). It also gives a per-epoch time estimate and an abort rule at epoch 10.
- **Bigger time margin:** about 17 minutes expected leaves a wide gap under the 60-minute rule. Answer 2 estimates 20–35 minutes for only 40 epochs, which looks pessimistic and is unbenchmarked.

Answer 2 is safe but weaker, and it only gave a file link in its reply.

I wrote no files. I added one line to the shared board with this verdict and the note about the two missing flags.
