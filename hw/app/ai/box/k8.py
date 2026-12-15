"""K8 check (brief K8): every upstream is 127.0.0.1 on a track A port (8101-8104 GPU 0 · 8201-8204 GPU 1), and in
`eval` and config c3 each GPU group answers >= 20% of the requests. Used by run_16a.sh (eval and load steps).

The group of a request is the LAST address of its X-Upstream (the one that answered after NGINX retries). The share
is over ALL requests, so requests with no upstream (errors) count for neither group. The pass test compares RAW
counts, never a rounded share (owner decision 2): count * 5 >= total, i.e. count / total >= 1/5 exactly.
"""
import re
from fractions import Fraction

ALLOWED = re.compile(r"^127\.0\.0\.1:8([12])0[1-4]$")
MIN_SHARE = Fraction(1, 5)


def addrs(x_upstream):
    return [a.strip() for a in re.split(r"[,:]\s+|\s+:\s+", x_upstream or "") if a.strip()]


def shares(rows, min_share=MIN_SHARE):
    n = len(rows)
    groups = {"gpu0": 0, "gpu1": 0}
    external = set()
    for r in rows:
        parts = addrs(r.get("x_upstream"))
        bad = [a for a in parts if not ALLOWED.match(a)]
        external.update(bad)
        if parts and not bad:
            groups["gpu0" if ALLOWED.match(parts[-1]).group(1) == "1" else "gpu1"] += 1
    min_share = Fraction(min_share).limit_denominator(10 ** 6)
    enough = n > 0 and all(Fraction(c, n) >= min_share for c in groups.values())   # exact: raw counts, no rounding
    share = {g: round(c / n, 4) if n else 0.0 for g, c in groups.items()}          # for display only
    return {"gpu_groups": groups, "total": n, "share": share, "external": sorted(external),
            "k8_ok": enough and not external}
