"""Paired, case-clustered bootstrap of pilot vs current (and pilot vs no-identity) eval scores.

Case score = mean run score over K runs (decision #102). Delta = mean of per-case paired
differences; 95% interval from a bootstrap that resamples cases. Usage: analyze.py <S dir>
"""
import glob, json, os, random, sys
from collections import defaultdict

S = sys.argv[1]
random.seed(125)


def load(arm, model, kind):
    """Case name -> (case score, runs, errors), from the run's result file the report names."""
    p = f"{S}/{arm}-{model}-{kind}.json"
    if not os.path.exists(p):
        return None
    t = open(p).read()
    if "{" not in t:
        return None
    rep = json.loads(t[t.index("{"):])
    out = {}
    for inv in rep["invocations"]:
        rf = inv.get("resultFile")
        if not rf or not os.path.exists(rf):
            continue
        for c in json.load(open(rf))["cases"]:
            runs = c["arms"]["with"]
            ok = [r for r in runs if not r.get("error")]
            if ok:
                out[c["name"]] = (sum(r["score"] for r in ok) / len(ok), len(ok), len(runs) - len(ok))
    return out, rep["spentUsd"]


def boot(diffs, n=10000):
    k = len(diffs)
    means = sorted(sum(random.choice(diffs) for _ in range(k)) / k for _ in range(n))
    return means[int(0.025 * n)], means[int(0.975 * n) - 1]


def compare(a, b, model, kind):
    A, B = load(a, model, kind), load(b, model, kind)
    if not A or not B:
        return None
    A, B = A[0], B[0]
    common = sorted(set(A) & set(B))
    rows = defaultdict(list)
    for n in common:
        rows[n.split("--")[0]].append((n, A[n][0] - B[n][0], A[n][0], B[n][0]))
    lines = [f"\n### {a} minus {b}, {kind}, {model} ({len(common)} cases)"]
    every = [d for v in rows.values() for _, d, _, _ in v]
    lo, hi = boot(every)
    lines.append(f"all: delta {sum(every)/len(every):+.3f} [95% {lo:+.3f}, {hi:+.3f}]")
    for skill, v in sorted(rows.items()):
        ds = [d for _, d, _, _ in v]
        lo, hi = boot(ds)
        lines.append(f"{skill}: delta {sum(ds)/len(ds):+.3f} [95% {lo:+.3f}, {hi:+.3f}], {len(ds)} cases, "
                     f"{a} {sum(x for *_, x, _ in v)/len(v):.3f} vs {b} {sum(y for *_, y in v)/len(v):.3f}")
        for n, d, x, y in v:
            if abs(d) > 1e-9:
                lines.append(f"  {n.split('--')[-1]}: {y:.2f} -> {x:.2f}")
    return "\n".join(lines)


total = 0.0
for p in sorted(glob.glob(f"{S}/*-claude-*.json")):
    t = open(p).read()
    if "{" not in t:
        continue
    s = json.loads(t[t.index("{"):])["spentUsd"]
    total += s
    print(f"{os.path.basename(p)}: ${s:.2f}")
print(f"total spent: ${total:.2f}")
for model in ["claude-haiku-5-5", "claude-sonnet-5-5"]:
    for kind in ["trigger", "quality"]:
        for a, b in [("pilot", "current"), ("pilot", "noid")]:
            r = compare(a, b, model, kind)
            if r:
                print(r)
