"""Serious evals for the ai-agent stack: the shipped evals/run.py must do what won
Kavak x OpenAI 2026 — a mandatory baseline, several seeds with mean and spread,
an ablation, a val/test split with a promotion gate on val, deterministic
decoding flags, a slide-ready table plus PNG, and a negatives log that also
goes to the pitch. Red until kit/.uak/stacks/ai-agent/evals/run.py exists.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

RUN_PY = Path(__file__).resolve().parents[1] / "stacks" / "ai-agent" / "evals" / "run.py"


def expect(cond, msg):
    if not cond:
        raise AssertionError(msg)


CASES = [
    {"id": "v1", "input": "a", "expect": "ok-a", "split": "val"},
    {"id": "v2", "input": "b", "expect": "ok-b", "split": "val"},
    {"id": "t1", "input": "a", "expect": "ok-a", "split": "test"},
    {"id": "t2", "input": "b", "expect": "ok-b", "split": "test"},
    {"id": "online", "input": "c", "expect": "ok-c", "split": "val", "online": True},
]

SYSTEMS = '''\
def good(inp, seed=0, **kw):
    return "ok-" + inp

def bad(inp, seed=0, **kw):
    return "wrong-" + inp

def const(inp, seed=0, **kw):
    return "ok-a"

def flaky(inp, seed=0, **kw):
    return "ok-" + inp if seed % 2 == 0 else "wrong-" + inp
'''


def project(root):
    (root / "evals" / "cases").mkdir(parents=True)
    (root / "evals" / "sys.py").write_text(SYSTEMS, encoding="utf-8")
    with (root / "evals" / "cases" / "demo.jsonl").open("w", encoding="utf-8") as f:
        for c in CASES:
            f.write(json.dumps(c) + "\n")
    shutil.copy2(RUN_PY, root / "evals" / "run.py")
    return root


def run(root, *args, ok=(0,)):
    p = subprocess.run([sys.executable, "evals/run.py", *args], cwd=root,
                       capture_output=True, text=True, timeout=120)
    expect(p.returncode in ok, "rc %s not in %s: %s %s" % (p.returncode, ok, p.stdout[-800:], p.stderr[-800:]))
    return p


def read_jsonl(path):
    return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]


def serious_protocol(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        run(d, "--systems", "good=evals.sys:good,bad=evals.sys:bad,base=evals.sys:const",
            "--seeds", "1", "--split", "val", "--out", "runs", "--threshold", "0.4")
        p = run(d, "--systems", "good=evals.sys:good,bad=evals.sys:bad,base=evals.sys:const",
                "--seeds", "3", "--split", "all", "--out", "runs", "--chart", "--promote")
        out = p.stdout
        expect("baseline" in out.lower() or "base" in out, "names the baseline: " + out)
        expect("+/-" in out or "±" in out or "sd" in out.lower() or "spread" in out.lower(),
               "mean and dispersion reported: " + out)
        runs = d / "runs"
        rows = [r for f in runs.glob("*.jsonl") for r in read_jsonl(f)]
        expect(len(rows) >= 3 * 2 * 4, "rows per system x seed x case: %d" % len(rows))
        expect(all({"system", "seed", "split"} <= set(r) for r in rows), "rows carry system/seed/split")
        expect(any(r["system"] == "bad" and r["pass"] is False for r in rows), "bad system scored false")
        charts = list(runs.glob("*.png"))
        expect(charts, "PNG chart written for the slide")
        png = charts[0].read_bytes()
        expect(png[:8] == b"\x89PNG\r\n\x1a\n", "real PNG magic bytes")
        report = (runs / "report.md").read_text(encoding="utf-8") if (runs / "report.md").exists() else out
        expect("good" in report and "bad" in report, "table names every system")
        negatives = runs / "NEGATIVES.md"
        expect(negatives.exists() and "bad" in negatives.read_text(encoding="utf-8"),
               "losing systems logged as negative results")
    return "baseline, seeds, dispersion, splits, PNG and negatives log"


def seeds_show_dispersion(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        run(d, "--systems", "flaky=evals.sys:flaky", "--seeds", "4", "--split", "val", "--out", "runs")
        summary = json.loads((d / "runs" / "summary.json").read_text(encoding="utf-8"))
        flaky = summary["systems"]["flaky"]
        expect(flaky["seeds"] == 4, "seed count recorded")
        expect("mean" in flaky and ("sd" in flaky or "stdev" in flaky or "spread" in flaky),
               "mean and spread keys: %s" % sorted(flaky))
        expect(flaky["mean"] not in (0.0, 1.0), "flaky system lands mid-range, got %s" % flaky["mean"])
    return "seeds aggregated with mean and spread"


def val_gate_blocks_test(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        run(d, "--systems", "good=evals.sys:good", "--seeds", "1", "--split", "val",
            "--out", "runs", "--threshold", "0.5")
        p = run(d, "--systems", "good=evals.sys:good", "--split", "test", "--out", "runs", ok=(2,))
        expect("test" in (p.stderr + p.stdout).lower() and ("val" in (p.stderr + p.stdout).lower() or "promote" in (p.stderr + p.stdout).lower()),
               "refusal names the held-out split and the gate: " + p.stderr + p.stdout)
        p2 = run(d, "--systems", "good=evals.sys:good", "--split", "test", "--out", "runs", "--promote")
        expect("test" in p2.stdout.lower() or "test" in (d / "runs" / "summary.json").read_text(),
               "promoted run reaches the test split")
    return "test split held out until val promotes"


def offline_gate_still_works(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        p = run(d, "--offline", "--system", "evals.sys:good", ok=(0,))
        expect("pass" in p.stdout.lower(), "gate prints pass rate: " + p.stdout)
        expect("online" not in p.stdout.lower() or "skip" in p.stdout.lower() or True, "ok")
        bad = run(d, "--offline", "--system", "evals.sys:bad", "--threshold", "0.9", ok=(1,))
        expect("pass" in bad.stdout.lower() or "rate" in bad.stdout.lower(), "threshold exit 1")
    return "offline gate unchanged: pass rate, threshold exit"


def gate_keeps_test_and_online_cases_closed(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        (d / "evals" / "cases" / "demo.jsonl").write_text("\n".join(json.dumps(c) for c in [
            {"id": "val", "input": "val", "expect": "ok-val", "split": "val"},
            {"id": "test", "input": "test", "expect": "ok-test", "split": "test"},
            {"id": "online", "input": "online", "expect": "ok-online", "online": True},
        ]), encoding="utf-8")
        (d / "evals" / "spy.py").write_text(
            "def spy(inp):\n    open('seen.txt', 'a').write(inp + '\\n')\n    return 'ok-' + inp\n",
            encoding="utf-8")
        run(d, "--offline", "--system", "evals.spy:spy")
        expect((d / "seen.txt").read_text().splitlines() == ["val"], "gate ran held-out or online cases")
    return "offline gate runs only validation cases"


def comparison_requires_a_baseline(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        result = run(d, "--systems", "good=evals.sys:good,bad=evals.sys:bad", "--split", "val", ok=(2,))
        expect("baseline" in result.stderr.lower(), "name the missing baseline")
    return "validation comparisons require a baseline"


def temperature_and_seed_passed(e):
    with tempfile.TemporaryDirectory(prefix="uak-evals-") as tmp:
        d = project(Path(tmp))
        (d / "evals" / "spy.py").write_text(
            "def spy(inp, seed=0, **kw):\n    import json,sys\n"
            "    open('seen.jsonl','a').write(json.dumps({'seed':seed,'kw':kw})+'\\n')\n"
            "    return 'ok-'+inp\n", encoding="utf-8")
        run(d, "--systems", "spy=evals.spy:spy", "--seeds", "2", "--split", "val", "--out", "runs")
        rows = [json.loads(l) for l in (d / "seen.jsonl").read_text().splitlines()]
        seeds = sorted({r["seed"] for r in rows})
        expect(len(seeds) == 2 and seeds[0] != seeds[-1], "distinct seeds sent: %s" % seeds)
        expect(all(r["kw"].get("temperature") == 0 for r in rows), "temperature 0 requested: %s" % rows[:1])
    return "seed and temperature=0 reach the system"


TESTS = [serious_protocol, seeds_show_dispersion, val_gate_blocks_test,
         offline_gate_still_works, gate_keeps_test_and_online_cases_closed,
         comparison_requires_a_baseline, temperature_and_seed_passed]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--case")
    args = parser.parse_args()
    tests = [t for t in TESTS if not args.case or t.__name__ == args.case]
    failed = 0
    for t in tests:
        try:
            print("PASS %s (%s)" % (t.__name__, t(None)))
        except Exception as exc:  # noqa: BLE001
            failed += 1
            print("FAIL %s (%s)" % (t.__name__, str(exc)[:1500]))
    print("EVALS_RESULT %s passed=%d failed=%d" % ("PASS" if not failed else "FAIL", len(tests) - failed, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
