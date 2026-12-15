"""K8 share check of run_16a.sh (ai.box.k8) and the 50 MB (SI) limit of gz_big."""
from ai.box.k8 import shares
from ai.report import gz_big


def rows(n0, n1, extra=()):
    return [{"x_upstream": "127.0.0.1:8101"}] * n0 + [{"x_upstream": "127.0.0.1:8203"}] * n1 + list(extra)


def test_k8_needs_20_percent_each_group():
    assert shares(rows(80, 20))["k8_ok"]
    assert not shares(rows(81, 19))["k8_ok"]
    assert not shares(rows(100, 0))["k8_ok"]
    assert not shares([])["k8_ok"]


def test_k8_errors_count_in_the_denominator_and_last_address_wins():
    assert not shares(rows(60, 20, [{"x_upstream": None, "error": "timeout"}] * 21))["k8_ok"]     # 20/101 < 20%
    r = shares([{"x_upstream": "127.0.0.1:8201, 127.0.0.1:8102"}] * 5 + rows(0, 5))
    assert r["gpu_groups"] == {"gpu0": 5, "gpu1": 5} and r["k8_ok"]


def test_k8_external_or_wrong_port_fails():
    assert not shares(rows(50, 50, [{"x_upstream": "10.0.0.5:8101"}]))["k8_ok"]
    assert not shares(rows(50, 50, [{"x_upstream": "127.0.0.1:8001"}]))["k8_ok"]
    assert shares(rows(50, 50, [{"x_upstream": "10.0.0.5:8101"}]))["external"] == ["10.0.0.5:8101"]


def test_gz_limit_is_50_mb_not_mib(tmp_path):
    f = tmp_path / "nginx_access.log"
    with open(f, "wb") as fh:
        fh.truncate(50_000_001)                    # > 50 MB, < 50 MiB: must be compressed
    assert gz_big.LIMIT == 50_000_000 and gz_big.plan(tmp_path) == [f]
    with open(f, "r+b") as fh:
        fh.truncate(50_000_000)
    assert gz_big.plan(tmp_path) == []


def test_k8_compares_raw_counts_not_a_rounded_share():
    r = shares(rows(40001, 9999))                 # 9999/50000 = 19.998 %: rounds to 0.2000 but is < 20 %
    assert r["share"]["gpu1"] == 0.2 and not r["k8_ok"]
    assert shares(rows(40000, 10000))["k8_ok"]    # exactly 1/5
    assert not shares(rows(40000, 10000, [{"x_upstream": None, "error": "timeout"}]))["k8_ok"]   # no upstream: 10000/50001
