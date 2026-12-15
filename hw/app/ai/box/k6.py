"""K6 check (brief K6): no train/val image of split.json has the sha256 of a hidden image (hidden_eval/manifest.csv) or
of an image in the forbidden Roboflow split (test/, never used). FAIL CLOSED (owner decision, B11 round 3): a missing or
empty split file, train/val list, manifest or test folder is a FAIL, and so is any split item without a sha256.

train_yolo.py runs it right after it writes split.json and before model.train() (--k6-manifest / --k6-test-dir), so it
always checks the split that is really trained on. run_16a.sh `data` runs it once more as an early check:

    python -m ai.box.k6 --split ~/hw/results/train/split.json --manifest ~/hidden_eval/manifest.csv \\
        --test-dir ~/hw/data/09/bccd-ouzjz-2/test --out ~/hw/logs/k6_check.txt          # exit 0 = OK, 1 = FAIL
"""
import argparse
import csv
import hashlib
import json
import os
import sys
from pathlib import Path

IMAGE_EXT = (".jpg", ".jpeg", ".png", ".bmp", ".webp")


def _sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def check(split, manifest, test_dir):
    problems = []
    rows = []
    try:
        s = json.loads(Path(split).read_text())
        rows = list(s.get("train") or []) + list(s.get("val") or [])
        if not s.get("train") or not s.get("val"):
            problems.append("split.json has an empty train or val list")
    except (OSError, ValueError) as e:
        problems.append(f"split.json unreadable: {e}")
    hidden = {}
    try:
        with open(manifest, newline="") as f:
            hidden = {r["sha256"]: r["id"] for r in csv.DictReader(f) if r.get("sha256")}
    except (OSError, KeyError) as e:
        problems.append(f"manifest.csv unreadable: {e}")
    if not hidden:
        problems.append("hidden manifest.csv has no sha256 rows")
    test = {}
    if not Path(test_dir).is_dir():
        problems.append(f"forbidden test folder missing: {test_dir}")
    else:
        for root, _, files in os.walk(test_dir):
            for name in files:
                if name.lower().endswith(IMAGE_EXT):
                    test[_sha(os.path.join(root, name))] = name
        if not test:
            problems.append(f"forbidden test folder has no images: {test_dir}")
    missing = [r.get("id") for r in rows if not r.get("sha256")]
    if missing:
        problems.append(f"{len(missing)} split items have no sha256")
    mine = {r["sha256"]: r.get("id") for r in rows if r.get("sha256")}
    overlap_hidden = sorted(f"{mine[h]}={hidden[h]}" for h in mine.keys() & hidden.keys())
    overlap_test = sorted(f"{mine[h]}={test[h]}" for h in mine.keys() & test.keys())
    ok = not problems and not overlap_hidden and not overlap_test
    return {"k6_ok": ok, "split_items": len(rows), "hidden": len(hidden), "roboflow_test": len(test),
            "no_sha256": missing, "overlap_hidden": overlap_hidden, "overlap_test": overlap_test, "problems": problems}


def report(result):
    return json.dumps(result) + "\nK6 " + ("OK" if result["k6_ok"] else "FAIL") + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--split", required=True)
    ap.add_argument("--manifest", required=True, help="hidden_eval/manifest.csv")
    ap.add_argument("--test-dir", required=True, help="the dataset's forbidden test/ folder")
    ap.add_argument("--out", help="also write the report here")
    a = ap.parse_args(argv)
    r = check(a.split, a.manifest, a.test_dir)
    text = report(r)
    sys.stdout.write(text)
    if a.out:
        Path(a.out).expanduser().parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).expanduser().write_text(text)
    return 0 if r["k6_ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
