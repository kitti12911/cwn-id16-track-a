#!/usr/bin/env bash
# Box runbook of hw-16a-j6fpzs · problem 09 BloodCount (track A · YOLO11s · 2x RTX 4090). Runs ON THE RENTED BOX.
# Steps (in order):  setup recorder data train eval serve load failover teardown        (RUNBOOK-16a.md)
#
#   bash ~/hw/app/ai/box/run_16a.sh all              every step that is not done yet; stops at a failure and at the
#                                                    serve gate (C1 is done by hand on the Mac, then `mark serve`)
#   bash ~/hw/app/ai/box/run_16a.sh <step>           one step (skipped when done; FORCE=1 runs it again)
#   bash ~/hw/app/ai/box/run_16a.sh from <step>      that step and every later one
#   bash ~/hw/app/ai/box/run_16a.sh status           steps done · PHASE · minutes per phase · recorder pid
#   bash ~/hw/app/ai/box/run_16a.sh mark serve       C1 (E2E.md + gpu-e2e.gif) is done on the Mac
#   bash ~/hw/app/ai/box/run_16a.sh plan             dry run: steps · phase · minutes · evidence (changes nothing)
# Run it detached so an ssh drop does not kill it:
#   nohup bash ~/hw/app/ai/box/run_16a.sh all >> ~/hw/logs/run.log 2>&1 &   tail -f ~/hw/logs/run.log
#
# Resumable: every step is idempotent and leaves ~/hw/state/<step>.done; train resumes from last.pt with the same
# deadline (train_yolo.py), eval sends only missing ids (--resume, never resends), load runs only the levels a config
# has not run yet, failover never runs a second time (hw_checker uses run 1). ~/hw/PHASE only moves forward.
#
# Put on the box first (from the Mac, see RUNBOOK-16a.md §1):  ~/hw/app (this app) · ~/t0/recorder.py ·
#   ~/t0/hidden_eval_p09_bloodcount.zip · ~/.hwenv (chmod 600: ROBOFLOW_API_KEY=...) ·
#   for `recorder`: export GH_EVIDENCE_TOKEN + EVIDENCE_REPO=<owner>/<repo> in the shell (never written by this script
#   except in ~/evidence/.git/config by git clone, as in the brief).
# Never prints a secret. Env knobs: FORCE=1 · ALLOW_BACK=1 (PHASE backwards) · VAST_INSTANCE_ID · SKIP_CAPTURE_CHECK=1
set -uo pipefail

# ---- fixed values of this exam (brief · t0_kit/README.md · problem 09 · decisions/train-settings.md) ----------------
NONCE=j6fpzs684wbu
EXAMINEE=16a
TAG=hw-16a-j6fpzs
PROBLEM=09
RECORDER_SHA=954d3c36115e00a9f0d90f5f1024283e3d6addc6126e3ac0ead50517545d4f3a
HIDDEN_ZIP_SHA=8c2402f35022c7bfbc3c65aa84738fed2a5a84cfd6977ab5d251146a10d57675
HIDDEN_N=36
TRAIN_N=255
VAL_N=73
IMGSZ=640
STEPS=(setup recorder data train eval serve load failover teardown)
PHASES=(setup train eval serve load failover teardown)
LEVELS_A=(1 2 4 8 16 32 48 64 96 128 192 256)
SEED=4230798735                              # int(sha256(NONCE)[:8], 16), the brief's formula (train_yolo computes it too)
# decisions/train-settings.md, word for word: 1 GPU (device 0, no DDP) · Ultralytics default augmentations
TRAIN_MAX_MIN=47                             # internal stop; phase limit 60 (K5 / M2a)
# PRACTICE=1 (dress rehearsal only, never on the real run): recorder --no-push into a local repo, short train,
# few load levels. Overrides: TRAIN_MAX_MIN · LEVELS="1 8 64"
PRACTICE=${PRACTICE:-0}
if [ "$PRACTICE" = 1 ]; then TRAIN_MAX_MIN=${PRACTICE_TRAIN_MIN:-6}; LEVELS_A=(${LEVELS:-1 8 64}); fi
TRAIN_ARGS=(--problem "$PROBLEM" --model yolo11s.pt --device 0 --imgsz "$IMGSZ" --batch 32 --nbs 64 --epochs 40
            --optimizer auto --patience 100 --workers 8 --conf-threshold auto --reserve-s 180 --no-download)

APP="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
HW="$HOME/hw"; RES="$HW/results"; ST="$HW/state"; LOGS="$HW/logs"
T0DIR="${T0DIR:-$HOME/t0}"; HIDDEN="$HOME/hidden_eval"; EVID="$HOME/evidence"; LIVE="$EVID/evidence/live"
KEY_FILE="$HW/secret/api_key"
VENV="$HOME/venv"; PY="$VENV/bin/python"
CL="$APP/ai/serve/track_a/cluster.sh"
SYS_PY="$(command -v python3 || echo /usr/bin/python3)"      # recorder runs on the image's python3, not the venv
export HW_HOME="$HW" PYTHONPATH="$APP" NONCE STUDENT_TAG="$TAG" PROBLEM KEY_FILE PYTHON="$PY"
mkdir -p "$RES" "$ST" "$LOGS"

utc() { date -u +%Y-%m-%dT%H:%M:%SZ; }
say() { echo "[$(utc)] $*"; }
die() { say "FAIL: $*"; exit 1; }
idx() { local i; for i in "${!PHASES[@]}"; do [ "${PHASES[$i]}" = "$1" ] && echo "$i" && return; done; echo -1; }

phase() {                                   # phase <name>: forward only, first start time kept in state
  local cur; cur=$(tr -d '[:space:]' < "$HW/PHASE" 2>/dev/null || true)
  [ "$cur" = "$1" ] && return 0
  if [ -n "$cur" ] && [ "$(idx "$1")" -lt "$(idx "$cur")" ] && [ "${ALLOW_BACK:-0}" != 1 ]; then
    die "PHASE is $cur, refusing to go back to $1 (ALLOW_BACK=1 to force)"
  fi
  echo "$1" > "$HW/PHASE.tmp" && mv "$HW/PHASE.tmp" "$HW/PHASE"
  [ -f "$ST/phase_$1.start" ] || date +%s > "$ST/phase_$1.start"
  say "PHASE -> $1"
}
phase_min() { [ -f "$ST/phase_$1.start" ] && echo $(( ( $(date +%s) - $(cat "$ST/phase_$1.start") ) / 60 )) || echo "-"; }
hidekey() { set +x; }                       # no xtrace anywhere near the key
kpy() { (cd "$APP" && "$PY" "$@"); }        # the kit's python modules
need_file() { [ -s "$1" ] || die "missing $1 ${2:-}"; }
sha() { sha256sum "$1" | cut -d' ' -f1; }
rec_pid() { local p; p=$(cat "$ST/recorder.pid" 2>/dev/null) && kill -0 "$p" 2>/dev/null && \
  tr '\0' ' ' < "/proc/$p/cmdline" | grep -q recorder.py && echo "$p"; }
val_dir() { "$SYS_PY" -c 'import json,sys;print(json.load(open(sys.argv[1]))["val_dir"])' "$ST/prep.json"; }
conf_thr() { "$SYS_PY" -c 'import json,sys;c=json.load(open(sys.argv[1]));assert c.get("finished") is True;print(float(c["conf_threshold"]))' "$RES/train/train-config.json"; }

K6_ARGS=(--k6-manifest "$HIDDEN/manifest.csv" --k6-test-dir "$HW/data/$PROBLEM/bccd-ouzjz-2/test" --k6-out "$LOGS/k6_check.txt")
k6_check() {         # K6 (ai/box/k6.py, fail closed): no split.json sha256 in the hidden manifest or the Roboflow test/ folder;
                     # a missing/empty split, manifest or test folder is a FAIL. train_yolo runs the same check on the split
                     # it has just written, right before model.train() (K6_ARGS), so this one is only the early check.
  kpy -m ai.box.k6 --split "$RES/train/split.json" "${K6_ARGS[@]/#--k6-/--}"
}

gpus_idle() {                               # GPU memory < 1 GB on both cards, no stuck VLLM::EngineCore
  local busy; busy=$(nvidia-smi --query-gpu=index,memory.used --format=csv,noheader,nounits | awk -F', ' '$2>1000{print "GPU" $1 "=" $2 "MiB"}')
  pgrep -f '^VLLM::EngineCore' >/dev/null && busy="$busy VLLM::EngineCore"           # anchored: only the real process
  pgrep -f '^[^ ]*python[^ ]* .*vllm' >/dev/null && busy="$busy python-vllm"
  [ -z "$busy" ] || { say "GPU busy: $busy"; nvidia-smi; return 1; }
}

# ================================================================================================ steps
do_setup() {         # phase setup · ~1 min · only what the recorder needs, so the recorder is the first real job
  [ "$(id -u)" = 0 ] && [ "$HOME" = /root ] || say "WARNING: render_nginx writes logs to /root/hw/results: run as root"
  [ -s "$HW/PHASE" ] || { phase setup; }
  echo "$NONCE" > "$HW/NONCE"; echo "$TAG" > "$HW/TAG"
  need_file "$T0DIR/recorder.py" "(scp t0_kit/recorder.py from the Mac)"
  [ "$(sha "$T0DIR/recorder.py")" = "$RECORDER_SHA" ] || die "recorder.py sha256 differs from the teacher's (never edit it)"
  need_file "$T0DIR/hidden_eval_p09_bloodcount.zip"
  [ "$(sha "$T0DIR/hidden_eval_p09_bloodcount.zip")" = "$HIDDEN_ZIP_SHA" ] || die "hidden zip sha256 differs from SHA256SUMS.txt"
  command -v git >/dev/null || { export DEBIAN_FRONTEND=noninteractive; apt-get update -qq && apt-get install -y -qq git ca-certificates >/dev/null; }
  if [ ! -s "$KEY_FILE" ]; then                  # box-only API key (NGINX Bearer); copy it to the web .env by scp
    mkdir -p "$(dirname "$KEY_FILE")" && chmod 700 "$(dirname "$KEY_FILE")"
    ( umask 077; hidekey; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$KEY_FILE" )
    say "API key written to $KEY_FILE (mode 600; scp it to the Mac web .env as AI_API_KEY, never print it)"
  fi
  say "recorder.py + hidden zip sha256 ok · NONCE/TAG written · tag $TAG"
}

recorder_iid() {                             # Vast instance id: env, else the container env of PID 1
  local v="${VAST_INSTANCE_ID:-${CONTAINER_ID:-}}"
  [ -z "$v" ] && v=$(tr '\0' '\n' < /proc/1/environ 2>/dev/null | sed -n 's/^CONTAINER_ID=//p' | head -1)
  [ -z "$v" ] && v=$(tr '\0' '\n' < /proc/1/environ 2>/dev/null | sed -n 's/^VAST_CONTAINERLABEL=C\.//p' | head -1)
  echo "$v"
}
recorder_start() {   # recorder_start [instance_id]
  local extra=(); [ -n "${1:-}" ] && extra=(--instance-id "$1")
  [ "$PRACTICE" = 1 ] && extra+=(--no-push)
  # exec: the background subshell BECOMES the recorder (right pid in recorder.pid, and it does not keep the
  # step's `| tee` pipe open, which made the step hang in the 15 Dec practice run)
  ( cd "$HOME" || exit 1; exec nohup "$SYS_PY" "$T0DIR/recorder.py" --nonce "$NONCE" --examinee "$EXAMINEE" \
    --repo "$EVID" --watch "$RES" --phase-file "$HW/PHASE" "${extra[@]}" > "$HOME/recorder.log" 2>&1 < /dev/null ) &
  echo $! > "$ST/recorder.pid"
  for _ in $(seq 1 30); do [ -s "$HOME/recorder.log" ] && break; sleep 1; done
  say "recorder pid $(cat "$ST/recorder.pid"): $(head -1 "$HOME/recorder.log")"
}
recorder_stop() {    # kill <pid> (TERM, never -9) and wait for the final push line
  local p; p=$(rec_pid) || { say "recorder not running"; return 0; }
  kill "$p"
  for _ in $(seq 1 300); do grep -q "exit on signal" "$HOME/recorder.log" && ! kill -0 "$p" 2>/dev/null && break; sleep 1; done
  grep "exit on signal" "$HOME/recorder.log" | tail -1
}
do_recorder() {      # phase setup · ~2 min · recorder FIRST, then the dashboard stats server
  if [ "$PRACTICE" = 1 ] && [ ! -d "$EVID/.git" ]; then      # local repo only, nothing is pushed
    mkdir -p "$LIVE" && git -C "$EVID" init -q -b evidence-live && echo "$TAG" > "$LIVE/TAG"
    git -C "$EVID" add -A && git -C "$EVID" -c user.name=practice -c user.email=practice@local commit -q -m practice
  fi
  if [ ! -d "$EVID/.git" ]; then
    [ -n "${GH_EVIDENCE_TOKEN:-}" ] && [ -n "${EVIDENCE_REPO:-}" ] || die "export GH_EVIDENCE_TOKEN and EVIDENCE_REPO=<owner>/<repo> first"
    ( hidekey; git clone -q --branch evidence-live --single-branch \
        "https://x-access-token:${GH_EVIDENCE_TOKEN}@github.com/${EVIDENCE_REPO}.git" "$EVID" ) || die "clone of evidence-live failed"
  fi
  grep -qx "$TAG" "$LIVE/TAG" 2>/dev/null || die "$LIVE/TAG is not $TAG (wrong repo or branch)"
  mkdir -p "$LIVE/timelapse/frames"
  if [ -z "$(rec_pid)" ]; then
    rm -f "$HOME/recorder.log"; recorder_start
  else say "recorder already running (pid $(rec_pid))"; fi
  if head -1 "$HOME/recorder.log" | grep -q "instance_id=None"; then
    local iid; iid=$(recorder_iid)
    [ -n "$iid" ] || die "recorder.log line 1 says instance_id=None and no id found: VAST_INSTANCE_ID=<id> $0 recorder"
    say "instance_id=None -> restart with --instance-id $iid"
    recorder_stop; rm -f "$HOME/recorder.log"; recorder_start "$iid"
    head -1 "$HOME/recorder.log" | grep -q "instance_id=None" && die "still instance_id=None"
  fi
  say "waiting for the first push of evidence-live (up to 3 min)"
  for _ in $(seq 1 90); do grep -q "push: " "$HOME/recorder.log" && break; sleep 2; done
  local want="push: ok"; [ "$PRACTICE" = 1 ] && want="push: commit-only"
  grep "push: " "$HOME/recorder.log" | tail -1 | grep -q "$want" || die "first push not ok: $(grep 'push: ' "$HOME/recorder.log" | tail -1)"
  say "recorder pushed: $(grep 'push: ' "$HOME/recorder.log" | tail -1)"
  [ -s "$LIVE/vast_instance_start.json" ] || say "WARNING: put the scrubbed vast_instance_start.json into $LIVE/ (RUNBOOK §1)"
}

stats_up() {         # dashboard data on 127.0.0.1:9100 (read only), for the Mac tunnel · never fails the step
  curl -sf -o /dev/null --max-time 2 http://127.0.0.1:9100/health && return 0
  ( cd "$APP" || exit 1; exec nohup "$PY" -m ai.common.stats_server --hidden "$HIDDEN" > "$LOGS/stats_server.log" 2>&1 < /dev/null ) &
  echo $! > "$ST/stats.pid"
  sleep 3
  if curl -sf -o /dev/null --max-time 2 http://127.0.0.1:9100/health; then say "stats_server up on :9100 (pid $(cat "$ST/stats.pid"))"
  else say "WARNING: stats_server not up, see $LOGS/stats_server.log (dashboard panels 2-4 stay empty)"; fi
}
stats_down() {       # only the pid this script started
  local p; p=$(cat "$ST/stats.pid" 2>/dev/null) || return 0
  tr '\0' ' ' < "/proc/$p/cmdline" 2>/dev/null | grep -q 'ai.common.stats_server' && kill "$p"
  rm -f "$ST/stats.pid"; return 0
}

do_data() {          # phase setup · ~6-8 min · packages, dataset (255/73), yolo11s.pt, hidden set, data card
  phase setup
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq && apt-get install -y -qq nginx ffmpeg curl jq unzip iproute2 openssl libgl1 libglib2.0-0 >/dev/null
  systemctl disable --now nginx 2>/dev/null || true             # our nginx runs from ~/hw/run (cluster.sh)
  [ -s /run/nginx.pid ] && kill "$(cat /run/nginx.pid)" 2>/dev/null || true   # only the apt default nginx (its pid file)
  [ -x "$PY" ] || "$SYS_PY" -m venv --system-site-packages "$VENV"   # keep the image's torch 2.7.1+cu128
  "$PY" -m pip install -q --timeout 120 -U pip wheel
  "$PY" -m pip install -q --timeout 120 ultralytics roboflow fastapi "uvicorn[standard]" python-multipart httpx \
    matplotlib pyyaml pillow
  "$PY" -c 'import cv2' 2>/dev/null || die "import cv2 fails even with libgl1 libglib2.0-0"
  "$PY" - "$LOGS/env.json" <<'EOF' || die "torch must see 2 GPUs / Ultralytics defaults differ from decisions/train-settings.md"
import json, sys, torch, ultralytics
from ultralytics.cfg import DEFAULT_CFG_DICT as d
want = {"hsv_h": 0.015, "hsv_s": 0.7, "hsv_v": 0.4, "translate": 0.1, "scale": 0.5, "fliplr": 0.5, "mosaic": 1.0,
        "close_mosaic": 10, "degrees": 0.0, "flipud": 0.0, "mixup": 0.0}
got = {k: d.get(k) for k in want}
env = {"torch": torch.__version__, "cuda": torch.cuda.is_available(), "gpus": torch.cuda.device_count(),
       "names": [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())],
       "ultralytics": ultralytics.__version__, "aug_defaults": got, "aug_match": all(float(got[k]) == want[k] for k in want)}
json.dump(env, open(sys.argv[1], "w"), indent=1); print(json.dumps(env))
sys.exit(0 if env["cuda"] and env["gpus"] == 2 and env["aug_match"] else 1)
EOF
  nginx -v 2>&1
  [ -s "$HOME/.hwenv" ] && { set -a; hidekey; . "$HOME/.hwenv"; set +a; }
  [ -n "${ROBOFLOW_API_KEY:-}" ] || [ -d "$HW/data/$PROBLEM/bccd-ouzjz-2" ] || die "ROBOFLOW_API_KEY not set (~/.hwenv)"
  kpy -m ai.train.prepare_data --problem "$PROBLEM" | tail -1 | tee "$ST/prep.json"
  unset ROBOFLOW_API_KEY
  "$SYS_PY" - "$RES/train/split.json" "$TRAIN_N" "$VAL_N" <<'EOF' || die "split.json counts are not 255 / 73"
import json, sys
s = json.load(open(sys.argv[1])); t, v = len(s["train"]), len(s["val"]); print("split train", t, "val", v)
sys.exit(0 if (t, v) == (int(sys.argv[2]), int(sys.argv[3])) else 1)
EOF
  mkdir -p "$HW/work" && (cd "$HW/work" && "$PY" -c 'from ultralytics import YOLO; YOLO("yolo11s.pt"); YOLO("yolo11n.pt")' >/dev/null)
  (cd "$HW/work" && "$PY" -c 'from ultralytics.utils.checks import check_font; check_font("Arial.ttf")' >/dev/null 2>&1) \
    || say "WARNING: Arial.ttf not fetched (plots download it during train)"   # yolo11n.pt = Ultralytics AMP check
  need_file "$HW/work/yolo11s.pt"
  if [ ! -s "$HIDDEN/manifest.csv" ]; then (cd "$HOME" && unzip -q -o "$T0DIR/hidden_eval_p09_bloodcount.zip"); fi
  "$SYS_PY" - "$HIDDEN" "$HIDDEN_N" <<'EOF' || die "hidden_eval does not match its manifest.csv"
import csv, hashlib, os, sys
d, n = sys.argv[1], int(sys.argv[2])
rows = list(csv.DictReader(open(os.path.join(d, "manifest.csv"), newline="")))
def f(i):   # manifest ids have no extension; the zip holds <id>.jpg (15 Dec practice run)
    m = [x for x in os.listdir(d) if x == i or os.path.splitext(x)[0] == i]
    return os.path.join(d, m[0]) if len(m) == 1 else None
bad = [r["id"] for r in rows if not f(r["id"]) or hashlib.sha256(open(f(r["id"]), "rb").read()).hexdigest() != r["sha256"]]
print("hidden_eval items", len(rows), "sha mismatches", len(bad)); sys.exit(0 if len(rows) == n and not bad else 1)
EOF
  k6_check || die "K6: split.json shares a sha256 with the hidden set or the Roboflow test split (see $LOGS/k6_check.txt): drop those ids from train/val, say so in DATA-CARD.md, never train on them"
  kpy -m ai.report.data_card --problem "$PROBLEM" --split "$RES/train/split.json" \
    --dataset-dir "$HW/data/$PROBLEM/bccd-ouzjz-2" --out "$LOGS/DATA-CARD.md" || say "WARNING: data card failed (make it on the Mac)"
  stats_up
}

do_train() {         # phase train · ~20-35 min (internal stop 47 min, phase limit 60) · decisions/train-settings.md
  local cfg="$RES/train/train-config.json" fresh=()
  if [ -s "$cfg" ] && "$SYS_PY" -c 'import json,sys;sys.exit(0 if json.load(open(sys.argv[1])).get("finished") is True else 1)' "$cfg"; then
    say "train-config.json finished=true: training already done, only checking"
  else
    gpus_idle || die "GPUs not idle before train"
    "$PY" -c 'import torch; assert torch.cuda.is_available() and torch.cuda.device_count() == 2; print("CUDA available; 2 GPUs detected")' \
      || die "torch does not see 2 GPUs"
    local maxm=$TRAIN_MAX_MIN used
    if [ -s "$RES/train/train-log.csv" ] && [ ! -s "$HW/work/yolo/run/weights/last.pt" ]; then
      used=$(phase_min train); [ "$used" = "-" ] && used=0
      maxm=$(( TRAIN_MAX_MIN - used ))       # --fresh resets train_yolo's clock, not the phase's
      [ "$maxm" -ge 15 ] || die "only $maxm min left of the train phase for a fresh run: report train as not compliant"
      say "train-log.csv exists but no last.pt to resume: --fresh --max-minutes $maxm (old logs moved aside as *.prev-<time>)"
      fresh=(--fresh)
    fi
    need_file "$HIDDEN/manifest.csv" "(K6 needs the hidden manifest: rerun data)"
    stats_up
    unset HF_HUB_OFFLINE
    phase train
    if [ "${SKIP_CAPTURE_CHECK:-0}" != 1 ]; then
      ( sleep 90; ls "$LIVE/timelapse/frames"/train_0001.jpg >/dev/null 2>&1 \
          || say "WARNING: no timelapse frame train_0001.jpg after 90 s: is capture.mjs running on the Mac?" ) &
    fi
    say "train_yolo ${TRAIN_ARGS[*]} --max-minutes $maxm ${K6_ARGS[*]} ${fresh[*]}"
    (cd "$HW/work" && "$PY" -u -m ai.train.train_yolo "${TRAIN_ARGS[@]}" --max-minutes "$maxm" "${K6_ARGS[@]}" ${fresh[@]+"${fresh[@]}"}) 2>&1 \
      | tee -a "$LOGS/train_yolo.log"
    [ "${PIPESTATUS[0]}" = 0 ] || die "train_yolo exited non-zero (K6 FAIL in $LOGS/k6_check.txt = never train; else rerun this step: it resumes from last.pt)"
  fi
  "$SYS_PY" - "$cfg" "$RES/train/weights" "$SEED" "$TAG" <<'EOF' || die "train result not compliant (see above): do not report as compliant"
import json, os, sys
c = json.load(open(sys.argv[1])); w = sys.argv[2]
checks = {"seed = formula": c.get("seed") == int(sys.argv[3]), "tag": c.get("tag") == sys.argv[4], "gpus 1": c.get("gpus") == 1,
          "finished": c.get("finished") is True, "epochs_done>=10": (c.get("epochs_done") or 0) >= 10,
          "best.pt": os.path.getsize(os.path.join(w, "best.pt")) > 0 if os.path.exists(os.path.join(w, "best.pt")) else False,
          "baseline.pt": os.path.exists(os.path.join(w, "baseline.pt")),
          "conf 0.10-0.90": isinstance(c.get("conf_threshold"), (int, float)) and 0.10 <= c["conf_threshold"] <= 0.90,
          "imgsz 640": c.get("image_size") == 640}
print({k: c.get(k) for k in ("epochs_done", "best_epoch", "conf_threshold", "stopped_by", "train_seconds", "seed")})
print(checks); sys.exit(0 if all(checks.values()) else 1)
EOF
  local m; m=$(phase_min train); say "train phase so far: $m min (limit 60)"
  [ "$m" = "-" ] || [ "$m" -lt 60 ] || die "train phase took $m min > 60: not compliant"
  phase eval                                  # promptly: the train phase ends with the next PHASE line
}

eval_pass() {        # eval_pass <baseline|trained> <weights>: c3 behind NGINX, validation (M3) then hidden (C2)
  local model=$1 w=$2 vd; vd=$(val_dir)
  WEIGHTS="$w" IMGSZ="$IMGSZ" CONF_THRESHOLD="$CONF" bash "$CL" c3 || die "cluster c3 with $w did not start"
  kpy -m ai.eval.run_eval --problem "$PROBLEM" --model "$model" --val --val-dir "$vd" --key-file "$KEY_FILE" --resume \
    || die "validation run ($model) failed"
  kpy -m ai.eval.run_eval --problem "$PROBLEM" --model "$model" --hidden "$HIDDEN" --key-file "$KEY_FILE" --resume \
    || die "hidden run ($model) failed"
}
do_eval() {          # phase eval · ~8-12 min · same conf + imgsz for both models
  phase eval
  need_file "$RES/train/weights/baseline.pt"; need_file "$RES/train/weights/best.pt"
  CONF=$(conf_thr) || die "no finished train-config.json"
  say "conf_threshold $CONF · imgsz $IMGSZ (from train-config.json, same for both models and for serving)"
  eval_pass baseline "$RES/train/weights/baseline.pt"
  eval_pass trained "$RES/train/weights/best.pt"
  kpy - "$RES" "$HIDDEN_N" "$VAL_N" "$PROBLEM" <<'EOF' | tee "$LOGS/eval_check.txt" \
    || die "EVAL CHECK FAIL (see $LOGS/eval_check.txt): K8 needs each GPU group >= 20% and only 127.0.0.1 upstreams; errors are kept, never resent: say so in COMPARE.md and do not report C2a as passed"
import collections, json, sys
from pathlib import Path
from ai.box.k8 import shares
from ai.eval import metrics
res, nh, nv, pid = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
ok = True
for f, n in (("quality/baseline_predictions.jsonl", nh), ("quality/predictions.jsonl", nh), ("train/val_predictions.jsonl", nv)):
    rows = [json.loads(l) for l in open(res / f)]
    by_model = collections.defaultdict(list)
    for r in rows:
        by_model[r["model"]].append(r)
    for m, rs in sorted(by_model.items()):
        k8 = shares(rs)
        errs = sum(1 for r in rs if r.get("error"))
        line = {"file": f, "model": m, "lines": len(rs), "unique": len({r["id"] for r in rs}), "errors": errs, **k8}
        if f.startswith("train/"):
            line["val_metrics"] = metrics.compute(pid, [r for r in rs if r.get("truth") is not None])
        print(json.dumps(line))
        ok = ok and len(rs) == n and line["unique"] == n and k8["k8_ok"]
    if f.startswith("train/"):
        ok = ok and set(by_model) == {"baseline", "trained"}
print("EVAL CHECK", "OK" if ok else "FAIL")
sys.exit(0 if ok else 1)
EOF
  need_file "$RES/quality/manifest.csv"
  say "eval phase: $(phase_min eval) min (limit 60)"
}

do_serve() {         # phase serve · ~10-15 min, mostly by hand on the Mac (C1 · gpu-e2e.gif) · gate
  phase serve
  CONF=$(conf_thr) || die "no finished train-config.json"
  WEIGHTS="$RES/train/weights/best.pt" IMGSZ="$IMGSZ" CONF_THRESHOLD="$CONF" bash "$CL" c3 || die "c3 did not start"
  bash "$CL" status
  local code img; code=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://127.0.0.1:8080/v1/detect)
  say "no key -> HTTP $code (want 401)"; [ "$code" = 401 ] || die "NGINX does not reject a request without the key"
  img=$(sed -n 2p "$HIDDEN/manifest.csv" | cut -d, -f1); for c in "$HIDDEN/$img" "$HIDDEN/$img".*; do [ -f "$c" ] && { img=$c; break; }; done   # manifest ids have no extension
  [ -f "$img" ] || die "no hidden image for the probe"
  code=$( (hidekey; curl -s -o "$LOGS/serve_probe.json" -D "$LOGS/serve_probe.hdr" -w "%{http_code}" \
            -H @<(printf 'Authorization: Bearer %s\n' "$(cat "$KEY_FILE")") -F "file=@$img" http://127.0.0.1:8080/v1/detect) )
  say "with key -> HTTP $code · $(grep -i '^x-upstream' "$LOGS/serve_probe.hdr" | tr -d '\r')"; [ "$code" = 200 ] || die "probe failed"
  kpy -m ai.eval.e2e_report pick --hidden "$HIDDEN" --nonce "$NONCE" --out "$HOME/c1_items" || die "pick of C1 items failed"
  stats_up
  if [ ! -f "$ST/serve.done" ]; then
    cat <<EOF
[$(utc)] SERVE GATE · do C1 on the Mac now (RUNBOOK-16a.md §serve):
  1) ssh -N -L 8080:127.0.0.1:8080 -L 9100:127.0.0.1:9100 -p <port> root@<host>   (web AI_BASE_URL via the tunnel)
  2) scp -P <port> -r root@<host>:c1_items /tmp/c1_items ; web in GPU mode ; record gpu-e2e.gif (10 items, both groups up)
  3) scp the box nginx_access.log to /tmp, run ai.eval.e2e_report report -> hw/results/deploy/E2E.md
  4) then on the box:  bash $0 mark serve && bash $0 all
EOF
    exit 10
  fi
}

load_left() {        # load_left <config>: levels still to run (first runs only), or "" when the config is finished
  "$SYS_PY" - "$RES/serving/summary.json" "$1" "${LEVELS_A[*]}" <<'EOF'
import json, sys
path, cfg, levels = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split()]
try:
    lv = json.load(open(path)).get(cfg, {}).get("levels", [])
except (OSError, ValueError):
    lv = []
first = {}
for l in lv:
    first.setdefault(int(l["n"]), l)
done = [n for n in levels if n in first]
passes = [bool(first[n]["pass"]) for n in done]
stopped = len(passes) >= 2 and not passes[-1] and not passes[-2]
left = [] if stopped else [n for n in levels if n not in first and (not done or n > max(done))]
print(",".join(map(str, left)))
EOF
}
do_load() {          # phase load · ~35-45 min · c1 -> c2 -> c3, brief levels, 10 s warm-up + 60 s each
  phase load
  CONF=$(conf_thr) || die "no finished train-config.json"
  local c left
  for c in c1 c2 c3; do
    left=$(load_left "$c")
    if [ -z "$left" ]; then say "$c finished already"; continue; fi
    [ "$c" = c3 ] && say "c3 starts: record gpu-load.gif on the Mac (/telemetry, both GPU groups counting)"
    WEIGHTS="$RES/train/weights/best.pt" IMGSZ="$IMGSZ" CONF_THRESHOLD="$CONF" bash "$CL" "$c" || die "cluster $c did not start"
    say "$c levels $left"
    kpy -m ai.loadgen.loadgen --problem "$PROBLEM" --config "$c" --hidden "$HIDDEN" --key-file "$KEY_FILE" --levels "$left" \
      || die "loadgen $c failed (rerun: only the levels not run yet are sent)"
  done
  kpy -m ai.loadgen.summarize --problem "$PROBLEM" | tail -3
  "$SYS_PY" - "$RES/serving/summary.json" <<'EOF' || die "a config has capacity 0"
import json, sys
s = json.load(open(sys.argv[1]))
for c in ("c1", "c2", "c3"):
    print(c, "capacity", s[c]["capacity"], [(l["n"], l.get("p95_ms"), l["error_rate_pct"], l["pass"]) for l in s[c]["levels"]])
sys.exit(0 if all(s[c]["capacity"] > 0 for c in ("c1", "c2", "c3")) else 1)
EOF
  kpy - "$RES/serving/loadgen_raw.jsonl" <<'EOF' | tee "$LOGS/k8_c3.txt" \
    || die "K8 FAIL on c3 (see $LOGS/k8_c3.txt): each GPU group needs >= 20% of the c3 requests, upstreams only 127.0.0.1:81xx/82xx"
import json, sys
from ai.box.k8 import shares
from ai.common import jsonl
rows = [r for r in jsonl.read(sys.argv[1]) if r.get("config") == "c3"]
k8 = shares(rows)
print(json.dumps({"config": "c3", "lines": len(rows), **k8}))
print("K8 c3", "OK" if rows and k8["k8_ok"] else "FAIL")
sys.exit(0 if rows and k8["k8_ok"] else 1)
EOF
}

do_failover() {      # phase failover · ~3-4 min · c3, N_f = floor(cap_c3 * 0.5), GPU 1 group stopped at second 30
  phase failover
  CONF=$(conf_thr) || die "no finished train-config.json"
  if [ -s "$RES/serving/failover_timeline.json" ] && [ "${FORCE:-0}" != 1 ]; then
    say "failover_timeline.json exists: run 1 already done (hw_checker uses run 1), not running again"
  else
    WEIGHTS="$RES/train/weights/best.pt" IMGSZ="$IMGSZ" CONF_THRESHOLD="$CONF" bash "$CL" c3 || die "c3 did not start"
    say "failover starts in 20 s: start gpu-failover.gif on the Mac (seconds 25-45 of the test)"; sleep 20
    kpy -m ai.loadgen.failover --problem "$PROBLEM" --hidden "$HIDDEN" --key-file "$KEY_FILE" || say "failover.py exit non-zero"
  fi
  say "nginx_error.log upstream lines: $(grep -c 'connect() failed\|upstream' "$RES/serving/nginx_error.log" || true)"
  "$SYS_PY" -c 'import json,sys;f=json.load(open(sys.argv[1]))["failover"];print(f);sys.exit(0 if f.get("pass") else 1)' \
    "$RES/serving/summary.json" || die "failover did not pass (errors in [40,90) or stop_ok=false)"
  WEIGHTS="$RES/train/weights/best.pt" IMGSZ="$IMGSZ" CONF_THRESHOLD="$CONF" bash "$CL" c3 >/dev/null 2>&1 || true
}

do_teardown() {      # phase teardown · ~6-10 min · videos, weights in heartbeat, bundle, recorder stop + final push (no gzip)
  local w f hb="$LIVE/heartbeat.jsonl"
  for f in best.pt baseline.pt; do                 # K5: weights must be in heartbeat BEFORE teardown
    w=$(sha "$RES/train/weights/$f") || die "missing weights/$f"
    grep -q "$w" "$hb" || die "sha256 of weights/$f not in heartbeat.jsonl yet (wait 1 min, rerun)"
  done
  say "weights sha256 found in heartbeat"
  bash "$APP/dashboard/make_video.sh" "$LIVE/timelapse" 2>&1 | tail -6 || say "WARNING: timelapse video failed"
  phase teardown
  bash "$CL" stop; bash "$CL" nginx-stop || true
  stats_down
  # raw logs stay raw on the box (owner decision 3): gz_big runs ONLY on the Mac copy after teardown (HELPERS step 11)
  mkdir -p "$HOME/hw-run-copy" && cp -a "$HW/run/serve" "$HOME/hw-run-copy/" 2>/dev/null || true
  tar -C "$HOME" -czf "$HOME/bundle-16a.tar.gz" hw/results hw-run-copy hw/logs recorder.log 2>/dev/null
  say "bundle ~/bundle-16a.tar.gz ($(du -h "$HOME/bundle-16a.tar.gz" | cut -f1)): scp it to the Mac (results are byte copies)"
  if [ ! -s "$LIVE/vast_instance_end.json" ]; then
    say "waiting up to 10 min for vast_instance_end.json in $LIVE (scp it from the Mac, RUNBOOK §teardown)"
    for _ in $(seq 1 120); do [ -s "$LIVE/vast_instance_end.json" ] && break; sleep 5; done
    [ -s "$LIVE/vast_instance_end.json" ] || say "WARNING: no vast_instance_end.json: push it from the Mac after (closing commit)"
  fi
  sleep 15                                    # a few teardown heartbeats (every 5 s)
  say "stopping recorder with kill <pid> (TERM)"
  recorder_stop | tee "$LOGS/recorder_exit.txt"
  grep -q "final_push=ok" "$LOGS/recorder_exit.txt" || die "no 'final_push=ok': check ~/recorder.log, DO NOT destroy the box yet"
  say "TEARDOWN OK · now on the Mac: check evidence-live on GitHub has the teardown heartbeat, then destroy the box"
}

# ================================================================================================ driver
run_step() {
  local s=$1 rc t
  if [ -f "$ST/$s.done" ] && [ "${FORCE:-0}" != 1 ]; then say "== $s done already ($(cat "$ST/$s.done"))"; return 0; fi
  t=$(date +%s); say "== $s start (PHASE $(cat "$HW/PHASE" 2>/dev/null || echo none))"
  ( set -e; "do_$s" ) 2>&1 | tee -a "$LOGS/$s.log"; rc=${PIPESTATUS[0]}
  if [ "$rc" = 0 ]; then
    echo "$(utc) $(( ($(date +%s) - t) / 60 )) min" > "$ST/$s.done"; say "== $s OK ($(( ($(date +%s) - t) / 60 )) min)"
  elif [ "$rc" = 10 ]; then say "== $s waiting at the gate"; return 10
  else say "== $s FAILED (rc $rc) · log $LOGS/$s.log · fix and rerun: bash $0 $s"; return "$rc"; fi
}

status() {
  local s p
  echo "PHASE $(cat "$HW/PHASE" 2>/dev/null || echo none) · recorder pid $(rec_pid || echo none) · tag $TAG"
  for s in "${STEPS[@]}"; do printf "  %-9s %s\n" "$s" "$(cat "$ST/$s.done" 2>/dev/null || echo -)"; done
  for p in "${PHASES[@]}"; do [ -f "$ST/phase_$p.start" ] && printf "  phase %-9s started %s\n" "$p" "$(date -u -d @"$(cat "$ST/phase_$p.start")" +%H:%M:%SZ)"; done
  [ -s "$HOME/recorder.log" ] && { head -1 "$HOME/recorder.log"; grep "push: " "$HOME/recorder.log" | tail -1; }
  return 0
}

case "${1:-}" in
  all|from)
    start=${2:-setup}; on=0
    for s in "${STEPS[@]}"; do
      [ "$s" = "$start" ] && on=1; [ $on = 1 ] || continue
      run_step "$s"; rc=$?; [ $rc = 0 ] || exit $rc
    done
    [ $on = 1 ] || { echo "unknown step $start"; exit 2; }
    say "ALL STEPS DONE" ;;
  status) status ;;
  plan) say "dry run, nothing changes · APP $APP · HW $HW · tag $TAG · seed $SEED"
        grep -E '^do_[a-z]+\(\) *\{ *#' "$0" | sed -E 's/^do_([a-z]+)\(\) *\{ *# */  \1: /'
        echo "  train: ${TRAIN_ARGS[*]} --max-minutes $TRAIN_MAX_MIN ${K6_ARGS[*]}" ;;
  mark) [[ " ${STEPS[*]} " == *" ${2:-x} "* ]] || { echo "usage: $0 mark <step>"; exit 2; }
        echo "$(utc) marked by hand" > "$ST/$2.done"; say "$2 marked done" ;;
  setup|recorder|data|train|eval|serve|load|failover|teardown) run_step "$1" ;;
  *) sed -n '2,14p' "$0"; exit 2 ;;
esac
