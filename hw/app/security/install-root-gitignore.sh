#!/usr/bin/env bash
# Merge security/repo-root.gitignore into <repo>/.gitignore (adds only missing lines, idempotent), then prove it:
# git check-ignore must ignore the secret/weight/hidden probes and must NOT ignore the serving evidence logs.
#   bash hw/app/security/install-root-gitignore.sh <repo root>      (on the Mac, before the first commit of main)
set -euo pipefail
REPO=$(cd "${1:?usage: $0 <repo root>}" && pwd)
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/repo-root.gitignore"
git -C "$REPO" rev-parse --is-inside-work-tree >/dev/null
touch "$REPO/.gitignore"
added=0
while IFS= read -r l; do
  [ -z "$l" ] && continue
  grep -qxF -- "$l" "$REPO/.gitignore" || { printf '%s\n' "$l" >> "$REPO/.gitignore"; added=$((added + 1)); }
done < "$SRC"
echo "added $added lines to $REPO/.gitignore"
fail=0
for p in .env hw/app/.env hw/app/web/.env.local .hwenv hw/results/train/weights/best.pt best.pt hidden_eval/x.jpg \
         hw/app/tests/e2e/fixtures-out/a.jpg playwright/.auth/state.json hw/app/node_modules bundle-16a.tar.gz \
         hw/secret/api_key run/nginx/api_key.map hw/results/train/weights/baseline.pt x.safetensors hidden_eval_p09_bloodcount.zip \
         hw/app/tests/conformance/fixtures-out/b.json hw/logs/train_yolo.log hw/app/logs/nginx_access.log recorder.log \
         raw_logs/loadgen_raw.jsonl hw-run-copy/serve/c3.log; do
  git -C "$REPO" check-ignore -q --no-index -- "$p" || { echo "NOT IGNORED: $p"; fail=1; }
done
for p in hw/app/.env.example hw/results/serving/nginx_access.log hw/results/serving/nginx_error.log \
         hw/results/serving/loadgen_raw.jsonl hw/results/serving/loadgen_raw.jsonl.gz hw/results/quality/manifest.csv \
         hw/results/serving/nginx_access.log.gz.sha256 hw/app/logs/.gitkeep hw/app/ai/tests/fixtures/x/nginx_error.log; do
  git -C "$REPO" check-ignore -q --no-index -- "$p" && { echo "WRONGLY IGNORED: $p"; fail=1; }
done
[ "$fail" = 0 ] && echo "root .gitignore OK" || { echo "root .gitignore FAIL"; exit 1; }
