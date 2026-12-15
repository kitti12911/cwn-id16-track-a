"""Problem 09 BloodCount: one test per boundary row of the repo TEST-DATA §2 on ai/problems/p09.status (the same
R1–R4 + G7 as web/problems/p09.ts rules), plus §2 / §4 / §6 / §8 constants. Rows typed again from
ref/problems/09_bloodcount.md §5 L180–190 and §9 L240–245."""
import pytest

from ai.eval import metrics
from ai.problems import p09

ROWS = [
    ("TC-R1-1", (11, 1, 1), "OK"), ("TC-R1-2", (11, 2, 1), "WARN"), ("TC-R1-3", (11, 3, 1), "ALERT"),
    ("TC-R1-4", (11, 4, 1), "ALERT"),
    ("TC-R2-1", (11, 1, 3), "OK"), ("TC-R2-2", (11, 1, 4), "WARN"), ("TC-R2-3", (11, 1, 5), "WARN"),
    ("TC-R3-1", (4, 1, 1), "ALERT"), ("TC-R3-2", (5, 1, 1), "WARN"), ("TC-R3-3", (6, 1, 1), "WARN"),
    ("TC-R3-4", (7, 1, 1), "WARN"), ("TC-R3-5", (8, 1, 1), "OK"), ("TC-R3-6", (9, 1, 1), "OK"),
    ("TC-R4-1", (0, 0, 0), "INVALID"), ("TC-R4-2", (0, 1, 0), "ALERT"), ("TC-R4-3", (37, 1, 1), "OK"),
    ("TC-R4-4", (38, 1, 1), "OK"), ("TC-R4-5", (39, 1, 1), "INVALID"), ("TC-R4-6", (0, 1, 1), "ALERT"),
    ("TC-PRI-1", (39, 3, 0), "INVALID"),
    ("G7-r6_w3_p1", (6, 3, 1), "ALERT"), ("G7-r6_w1_p4", (6, 1, 4), "WARN"), ("G7-r11_w3_p4", (11, 3, 4), "ALERT"),
    ("TC-MOCK-1", (12, 1, 1), "OK"),
]


@pytest.mark.parametrize("tc,counts,expected", ROWS, ids=[r[0] for r in ROWS])
def test_boundary_row(tc, counts, expected):
    rbc, wbc, plt = counts
    assert p09.status({"rbc": rbc, "wbc": wbc, "plt": plt}) == expected


def test_constants_match_problem_file():
    assert p09.COUNT_MAP == {"rbc": "RBC", "wbc": "WBC", "plt": "Platelets"}           # §2 L111–115 · §4 L140
    assert (p09.TRAIN_SIZE, p09.VAL_SIZE) == (255, 73)                                # §2 L102–103
    assert p09.HIDDEN_COUNT == 36                                                     # §2 L107 · t0_kit L24
    assert p09.BASE_MODEL == "yolo11s.pt" and p09.BASELINE_EPOCH == 3 and p09.MIN_EPOCHS == 10   # §3 L127–132
    assert p09.SLO == {"p95_ms": 500, "error_rate_pct_lt": 1}                         # §8 L231–232
    assert p09.MAIN_METRIC == "status_agreement" and p09.RED_BELOW_TENTHS == 700      # §6 L200 · §5 L192


def test_to_answer_counts_conf_at_threshold():
    box = lambda c, x: {"cls": c, "conf": x, "xyxy": [0, 0, 1, 1]}  # noqa: E731
    raw = {"boxes": [box("RBC", 0.25), box("WBC", 0.2499), box("Platelets", 0.25), box("RBC", 0.15),
                     box("Platelets", 0.10)], "conf_threshold": 0.25, "imgsz": 640}
    assert p09.to_answer(raw) == {"rbc": 1, "wbc": 0, "plt": 1}                         # §4 L141 conf >= threshold


def test_label_truth_maps_by_class_name(tmp_path):
    lbl = tmp_path / "a.txt"
    lbl.write_text("0 .5 .5 .1 .1\n1 .5 .5 .1 .1\n1 .5 .5 .1 .1\n2 .5 .5 .1 .1\n")
    assert p09.label_truth(lbl, ["Platelets", "RBC", "WBC"]) == {"rbc": 2, "wbc": 1, "plt": 1}
    assert p09.label_truth(lbl, ["WBC", "Platelets", "RBC"]) == {"rbc": 1, "wbc": 1, "plt": 2}  # §2 L109 names win


def test_metrics_wape_rounds_half_up():
    rows = [{"answer": {"rbc": 1, "wbc": 1, "plt": 1}, "truth": {"rbc": 8, "wbc": 1, "plt": 1}}]
    m = metrics.metrics_09(rows)
    assert m["wape_rbc"] == 87.5 and m["acc_wbc"] == 100.0 and m["status_agreement"] == 0.0   # §6 L200–202


def _raw(cls, n):
    return {"boxes": [{"cls": cls, "conf": 0.9, "xyxy": [0, 0, 1, 1]}] * n, "conf_threshold": 0.25, "imgsz": 640}


@pytest.mark.parametrize("cls,n,want", [
    ("RBC", 999, {"rbc": 999, "wbc": 0, "plt": 0}),     # SCHEMA-5 at
    ("RBC", 1000, None),                                 # SCHEMA-6 above
    ("WBC", 1000, None),                                 # SCHEMA-7 above
    ("Platelets", 1000, None),                           # SCHEMA-8 above
], ids=["SCHEMA-5", "SCHEMA-6", "SCHEMA-7", "SCHEMA-8"])
def test_to_answer_schema_0_999(cls, n, want):
    assert p09.to_answer(_raw(cls, n)) == want                                         # §4 L147–149 · brief L470
    assert p09.COUNT_MAX == 999


def test_status_at_schema_max_is_invalid():
    assert p09.status({"rbc": 999, "wbc": 1, "plt": 1}) == "INVALID"                    # SCHEMA-1 · R4 T 1001


# Owner decision (run 2): counts are integers 0–999 (§4 L147–149), so a mock name with a count above 999 is not a mock
# name (§4 L163 other name = r12_w1_p1) in both adapters. 999 is the last valid count, 1000 the first invalid one.
MOCK_NAMES = [
    ("MOCK-999 rbc = 999 at (valid)", "r999_w1_p1.jpg", {"rbc": 999, "wbc": 1, "plt": 1}, "INVALID"),
    ("MOCK-1000 rbc = 1000 above (not a mock name)", "r1000_w1_p1.jpg", {"rbc": 12, "wbc": 1, "plt": 1}, "OK"),
    ("MOCK-1000 wbc", "r11_w1000_p1.jpg", {"rbc": 12, "wbc": 1, "plt": 1}, "OK"),
    ("MOCK-1000 plt suffix", "r11_w1_p1000_a.jpg", {"rbc": 12, "wbc": 1, "plt": 1}, "OK"),
    ("MOCK-999 all three", "r999_w999_p999.png", {"rbc": 999, "wbc": 999, "plt": 999}, "INVALID"),
    ("TC-MOCK-1 slide.jpg", "slide.jpg", {"rbc": 12, "wbc": 1, "plt": 1}, "OK"),
    ("suffix allowed", "r11_w1_p2_a.jpg", {"rbc": 11, "wbc": 1, "plt": 2}, "OK"),
]


@pytest.mark.parametrize("tc,name,counts,expected", MOCK_NAMES, ids=[r[0] for r in MOCK_NAMES])
def test_mock_name_schema_0_999(tc, name, counts, expected):
    assert p09.mock_counts(name) == counts
    assert p09.status(counts) == expected


def test_mock_names_match_web_parse_and_mock_raw(tmp_path):
    """Python mock_counts == web p09 parseMockName, and Python to_answer(web mockRaw) == the same counts."""
    import json
    import shutil
    import subprocess
    from pathlib import Path
    web = Path(__file__).resolve().parents[2] / "web"
    esbuild = web / "node_modules" / ".bin" / "esbuild"
    if not shutil.which("node") or not esbuild.exists():
        pytest.skip("node / esbuild not available")
    (tmp_path / "in.ts").write_text(
        f"import {{ p09, parseMockName }} from '{web / 'problems' / 'p09'}';\n"
        "const names: string[] = JSON.parse(require('fs').readFileSync(0, 'utf8'));\n"
        "process.stdout.write(JSON.stringify(names.map((n) => [parseMockName(n), p09.mockRaw(n, null)])));\n")
    r = subprocess.run([str(esbuild), str(tmp_path / "in.ts"), "--bundle", "--platform=node", "--format=cjs",
                        "--log-level=error", f"--outfile={tmp_path / 'run.cjs'}"], capture_output=True, text=True,
                       cwd=web)
    assert r.returncode == 0, r.stderr
    names = [n for _, n, _, _ in MOCK_NAMES] + ["r0999_w1_p1.jpg", "r1_w2.jpg", "dir/r6_w3_p4_x.jpeg"]
    r = subprocess.run(["node", str(tmp_path / "run.cjs")], input=json.dumps(names), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    for name, (web_counts, web_raw) in zip(names, json.loads(r.stdout)):
        assert p09.mock_counts(name) == web_counts, name
        assert p09.to_answer(web_raw) == web_counts, name
