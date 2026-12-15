"""K6 check (ai.box.k6), fail closed: owner decision 1 of B11 round 3."""
import csv
import hashlib
import json

import pytest

from ai.box import k6
from ai.train import train_yolo


def sha(b):
    return hashlib.sha256(b).hexdigest()


@pytest.fixture
def world(tmp_path):
    test_dir = tmp_path / "test" / "images"
    test_dir.mkdir(parents=True)
    (test_dir / "t1.jpg").write_bytes(b"test-1")
    manifest = tmp_path / "manifest.csv"
    with open(manifest, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "sha256"])
        w.writerow(["h1.jpg", sha(b"hidden-1")])
    split = tmp_path / "split.json"

    def write(train, val):
        split.write_text(json.dumps({"train": [{"id": i, "sha256": sha(b)} for i, b in train],
                                     "val": [{"id": i, "sha256": sha(b)} for i, b in val]}))
    write([("a", b"a")], [("b", b"b")])
    return tmp_path, split, manifest, tmp_path / "test", write


def test_clean_split_passes(world):
    _, split, manifest, test_dir, _ = world
    r = k6.check(split, manifest, test_dir)
    assert r["k6_ok"] and r["roboflow_test"] == 1 and r["hidden"] == 1


def test_overlap_with_hidden_or_test_fails(world):
    _, split, manifest, test_dir, write = world
    write([("a", b"a"), ("x", b"hidden-1")], [("y", b"test-1")])
    r = k6.check(split, manifest, test_dir)
    assert not r["k6_ok"] and r["overlap_hidden"] == ["x=h1.jpg"] and r["overlap_test"] == ["y=t1.jpg"]


@pytest.mark.parametrize("broken", ["no_test_dir", "empty_test_dir", "no_split", "empty_split", "empty_val",
                                    "no_manifest", "empty_manifest", "no_sha"])
def test_missing_or_empty_inputs_fail_closed(world, broken):
    tmp, split, manifest, test_dir, write = world
    if broken == "no_test_dir":
        test_dir = tmp / "nope"
    elif broken == "empty_test_dir":
        (test_dir / "images" / "t1.jpg").unlink()
    elif broken == "no_split":
        split.unlink()
    elif broken == "empty_split":
        split.write_text("")
    elif broken == "empty_val":
        write([("a", b"a")], [])
    elif broken == "no_manifest":
        manifest.unlink()
    elif broken == "empty_manifest":
        manifest.write_text("id,sha256\n")
    elif broken == "no_sha":
        split.write_text(json.dumps({"train": [{"id": "a"}], "val": [{"id": "b", "sha256": "0" * 64}]}))
    r = k6.check(split, manifest, test_dir)
    assert not r["k6_ok"] and (r["problems"] or r["no_sha256"])


def test_cli_exit_code_and_report(world, tmp_path):
    _, split, manifest, test_dir, write = world
    out = tmp_path / "logs" / "k6_check.txt"
    assert k6.main(["--split", str(split), "--manifest", str(manifest), "--test-dir", str(test_dir),
                    "--out", str(out)]) == 0
    assert out.read_text().endswith("K6 OK\n")
    assert k6.main(["--split", str(split), "--manifest", str(manifest), "--test-dir", str(tmp_path / "gone")]) == 1


def test_train_yolo_k6_flags_go_together():
    a = train_yolo.parse_args(["--k6-manifest", "m.csv", "--k6-test-dir", "t"])
    assert a.k6_manifest == "m.csv" and a.k6_test_dir == "t"
    with pytest.raises(SystemExit):
        train_yolo.parse_args(["--k6-manifest", "m.csv"])


def test_train_yolo_runs_k6_on_the_split_it_just_wrote_and_never_trains_on_fail(world, tmp_path, monkeypatch):
    _, _, manifest, test_dir, _ = world
    calls = []

    class FakeProblem:
        ID, NAME, TRACK, DATASET, BASE_MODEL, MIN_EPOCHS = "09", "BloodCount", "A", {"x": 1}, "yolo11s.pt", 1

        @staticmethod
        def prepare_data(*a, **k):        # the train script's own split: item x has the hidden image's sha256
            return {"train": [{"id": "x", "sha256": sha(b"hidden-1")}], "val": [{"id": "v", "sha256": sha(b"v")}],
                    "data_yaml": "d.yaml"}

    monkeypatch.setattr(train_yolo, "get_problem", lambda _: FakeProblem)
    monkeypatch.setattr(train_yolo, "write_json", lambda *a, **k: calls.append("config"))
    res = tmp_path / "hw" / "results" / "train"
    out = tmp_path / "k6.txt"
    with pytest.raises(SystemExit, match="K6 FAIL"):
        train_yolo.main(["--results", str(res), "--work", str(tmp_path / "work"), "--nonce", "n", "--tag", "t",
                         "--k6-manifest", str(manifest), "--k6-test-dir", str(test_dir), "--k6-out", str(out)])
    assert (res / "split.json").exists() and calls == []        # split written, checked, no config, no training
    assert out.read_text().endswith("K6 FAIL\n") and "x=h1.jpg" in out.read_text()
