"""Compress big serving logs before commit (brief 15 Dec): loadgen_raw.jsonl · nginx_access.log · nginx_error.log
larger than 50 MB become <name>.gz (GitHub refuses files over 100 MB). The heartbeat keeps the sha256 of the RAW
file, so the raw sha256 is written next to it in <name>.gz.sha256 (sha256 of the uncompressed bytes).

Run it ONLY on the Mac copy of the results, after teardown (HELPERS step 11), after summarize / SERVING.md / E2E.md
read the raw files and before the final commit. NEVER on the box: there the raw logs stay raw, so the recorder hashes
their final bytes (owner decision, B11 round 3; run_16a.sh never calls it).

    python -m ai.report.gz_big hw/results/serving                                   # dry run: lists what would change
    python -m ai.report.gz_big hw/results/serving --apply --keep-dir ~/raw_logs-16a  # .gz + .gz.sha256, raw moved out

The raw file is moved (not deleted) to --keep-dir (default ~/raw_logs, outside the repo). Readers in this kit
(ai.common.jsonl.read · ai.report.common.read_jsonl) open <name>.gz when <name> is missing.
"""
import argparse
import gzip
import hashlib
import shutil
import sys
from pathlib import Path

NAMES = ("loadgen_raw.jsonl", "nginx_access.log", "nginx_error.log")
LIMIT = 50 * 1000 * 1000                       # 50 MB (SI, brief L708), not 50 MiB: stricter


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def plan(folder, limit=LIMIT, names=NAMES):
    return [p for p in (Path(folder) / n for n in names) if p.is_file() and p.stat().st_size > limit]


def compress(path, keep_dir):
    raw_sha = sha256(path)
    gz = path.with_name(path.name + ".gz")
    with open(path, "rb") as src, gzip.open(gz, "wb", compresslevel=9) as dst:
        shutil.copyfileobj(src, dst, 1 << 20)
    with gzip.open(gz, "rb") as f:                       # verify before the raw file leaves the repo
        h = hashlib.sha256()
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    if h.hexdigest() != raw_sha:
        gz.unlink()
        raise RuntimeError(f"{gz}: round trip sha256 differs, raw file kept")
    gz.with_name(gz.name + ".sha256").write_text(f"{raw_sha}  {path.name}\n")
    keep = Path(keep_dir).expanduser()
    keep.mkdir(parents=True, exist_ok=True)
    shutil.move(str(path), str(keep / path.name))
    return gz, raw_sha


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder", help="results/serving folder")
    ap.add_argument("--apply", action="store_true", help="really compress (default: dry run)")
    ap.add_argument("--keep-dir", default="~/raw_logs", help="where the raw files go (outside the repo)")
    ap.add_argument("--limit-mb", type=float, default=50.0)
    a = ap.parse_args(argv)
    todo = plan(a.folder, int(a.limit_mb * 1000 * 1000))
    if not todo:
        print("nothing over the limit", file=sys.stderr)
    out = []
    for p in todo:
        mb = p.stat().st_size / 1e6
        if not a.apply:
            print(f"would compress {p.name} ({mb:.1f} MB)", file=sys.stderr)
            continue
        gz, raw = compress(p, a.keep_dir)
        print(f"{p.name} ({mb:.1f} MB) -> {gz.name} ({gz.stat().st_size / 1e6:.1f} MB) · raw sha256 {raw}",
              file=sys.stderr)
        out.append(str(gz))
    return out


if __name__ == "__main__":
    main()
