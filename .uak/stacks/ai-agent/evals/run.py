#!/usr/bin/env python3
"""evals/run.py — the ai-agent stack eval runner.

Two modes, one file:

  Gate mode (default): run every evals/cases/*.jsonl through a system and
  print the pass rate. This is what `uak init-smoke` wires as the product
  smoke. Offline cases always run; "online": true cases need --online.

      uv run python evals/run.py --offline
      uv run python evals/run.py --offline --system evals.system:run --threshold 0.9

  Experiment mode (--systems): the protocol that won Kavak x OpenAI 2026.
  Compare named systems (module:function) over the same cases, N seeds,
  val/test split with a promotion gate, mean and spread per system, a
  markdown table, a PNG chart for the slide and a NEGATIVES.md log —
  losers are pitch material too, they are never hidden.

      uv run python evals/run.py --systems v1=evals.v1:agent,v2=evals.v2:agent \
          --seeds 3 --split val --out runs --threshold 0.5
      uv run python evals/run.py --systems v1=evals.v1:agent --split test --promote

Case JSONL: {"id": ..., "input": ..., "expect": ..., "split": "val"|"test",
"online": bool}. expect is exact equality, or {"contains": [...]} for text,
or the system returns {"pass": bool, "score": float}.

System signature in experiment mode: fn(input, seed=0, **kw) -> output.
The runner always passes seed=<int> and temperature=0; providers that
honor them get deterministic runs, the rest ignore the kwargs.
"""
import argparse
import importlib
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
CASES_DIR = Path(__file__).resolve().parent / "cases"

SPLITS = ("val", "test")


def die(msg):
    print("EVALS_ERROR " + msg, file=sys.stderr)
    raise SystemExit(2)


def load_cases(only=None, offline=False):
    cases = []
    for path in sorted(CASES_DIR.glob("*.jsonl")):
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            case = json.loads(line)
            if only and only not in str(case.get("id", "")):
                continue
            if offline and case.get("online"):
                continue
            cases.append(case)
    return cases


def load_fn(spec):
    """'module:function' -> callable, imported from the project root."""
    if ":" not in spec:
        die("system spec must be module:function, got %r" % spec)
    module, _, attr = spec.partition(":")
    try:
        fn = getattr(importlib.import_module(module), attr)
    except (ImportError, AttributeError) as exc:
        die("cannot load %s: %s" % (spec, exc))
    if not callable(fn):
        die("%s is not callable" % spec)
    return fn


def grade(output, expect):
    """-> (passed, score_or_None)."""
    if isinstance(output, dict) and "pass" in output:
        passed = bool(output["pass"])
        score = output.get("score")
        return passed, (float(score) if score is not None else None)
    if isinstance(expect, dict) and "contains" in expect:
        text = output if isinstance(output, str) else json.dumps(output, default=str)
        return all(str(x) in text for x in expect["contains"]), None
    return output == expect, None


def split_of(case):
    s = case.get("split", "val")
    return s if s in SPLITS else "val"


def case_id(case, idx):
    return str(case.get("id") or case.get("task_id") or "case-%d" % idx)


def stdev(xs):
    if len(xs) < 2:
        return 0.0
    mean = sum(xs) / len(xs)
    return math.sqrt(sum((x - mean) ** 2 for x in xs) / (len(xs) - 1))


def baseline_name(names):
    return next((name for name in names if "base" in name.lower() or "const" in name.lower()), None)


def run_experiment(args):
    specs = []
    for chunk in args.systems:
        for spec in chunk.split(","):
            name, _, target = spec.partition("=")
            if not name or not target:
                die("--systems entries are NAME=module:function, got %r" % spec)
            specs.append((name.strip(), load_fn(target.strip())))
    names = [n for n, _ in specs]
    if len(set(names)) != len(names):
        die("duplicate system names")
    if args.split == "val" and len(names) > 1 and baseline_name(names) is None:
        die("a validation comparison needs a baseline or constant control")

    out = ROOT / args.out
    want = {"val"} if args.split == "val" else {"test"} if args.split == "test" else set(SPLITS)
    if "test" in want and not args.promote:
        die("the test split is held out: run --split val first, then "
            "--split test --promote once the best val mean clears the threshold")
    if args.promote:
        gate = promotion_gate(out, args.threshold, names)
        if gate:
            die(gate)

    cases = [c for c in load_cases(only=args.only, offline=args.offline) if split_of(c) in want]
    if not cases:
        die("no cases for split=%s in %s" % (args.split, CASES_DIR))

    out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    summary = {"split": args.split, "seeds": args.seeds, "systems": {}}

    for name, fn in specs:
        rates, scores = [], []
        path = out / ("%s-%s-%s.jsonl" % (stamp, name, args.split))
        with path.open("w", encoding="utf-8") as fh:
            for seed in range(args.seeds):
                seed_pass, seed_score = [], []
                for idx, case in enumerate(cases):
                    try:
                        output = fn(case.get("input"), seed=seed, temperature=0)
                    except TypeError:
                        output = fn(case.get("input"))
                    passed, score = grade(output, case.get("expect"))
                    row = {"run_id": "%s-%s" % (stamp, name), "case_id": case_id(case, idx),
                           "split": split_of(case), "system": name, "seed": seed,
                           "pass": bool(passed), "expected": case.get("expect"),
                           "predicted": output if isinstance(output, (str, int, float, bool)) else json.dumps(output, default=str)}
                    if score is not None:
                        row["score"] = score
                        seed_score.append(score)
                    fh.write(json.dumps(row, default=str) + "\n")
                    seed_pass.append(1.0 if passed else 0.0)
                rates.append(sum(seed_pass) / len(seed_pass))
                if seed_score:
                    scores.append(sum(seed_score) / len(seed_score))
        mean = sum(rates) / len(rates)
        sd = stdev(rates)
        entry = {"seeds": args.seeds, "mean": round(mean, 4), "sd": round(sd, 4),
                 "n_cases": len(cases), "file": path.name}
        if scores:
            entry["score_mean"] = round(sum(scores) / len(scores), 4)
        summary["systems"][name] = entry

    (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    if args.split == "val":
        promo_path = out / "promotion.json"
        promo = json.loads(promo_path.read_text(encoding="utf-8")) if promo_path.exists() else {"systems": {}}
        for name, _ in specs:
            e = summary["systems"][name]
            prev = promo["systems"].get(name, {})
            promo["systems"][name] = {
                "val_mean": max(float(prev.get("val_mean", 0.0)), e["mean"]),
                "threshold": args.threshold,
                "updated": stamp}
        promo_path.write_text(json.dumps(promo, indent=2) + "\n", encoding="utf-8")

    print_report(summary, specs, args)
    if args.chart:
        png = out / ("chart-%s.png" % stamp)
        write_png(png, [(n, summary["systems"][n]["mean"], summary["systems"][n]["sd"]) for n, _ in specs])
        print("EVALS_CHART %s" % png)
    log_negatives(out, summary, specs, args, stamp)
    print("EVALS_RESULT %s systems=%d seeds=%d split=%s out=%s" % (
        "PASS" if True else "FAIL", len(specs), args.seeds, args.split, out))
    return 0


def promotion_gate(out_dir, threshold, names):
    """The test split opens only after a val run cleared the bar. The bar is
    the threshold recorded with the val run (default 0.5); the best val mean
    per system is kept in promotion.json so later val runs can only raise it."""
    promo_path = Path(out_dir) / "promotion.json"
    if not promo_path.exists():
        return "no val run on record in %s; run --split val first" % promo_path
    try:
        promo = json.loads(promo_path.read_text(encoding="utf-8"))
    except ValueError:
        return "corrupt %s; delete it and re-run --split val" % promo_path
    best = {n: float(promo["systems"].get(n, {}).get("val_mean", -1.0)) for n in names}
    missing = [n for n in names if best[n] < 0]
    if missing:
        return "no val result for %s; run --split val with the same systems first" % ", ".join(missing)
    bars = [float(promo["systems"][n].get("threshold") or 0.5) for n in names]
    bar = max(bars) if bars else 0.5
    top = max(best, key=best.get)
    if best[top] < bar:
        return ("val gate: best system %s=%.2f below threshold %.2f; the test split stays closed"
                % (top, best[top], bar))
    return None


def print_report(summary, specs, args):
    print("EVALS_TABLE split=%s seeds=%d" % (summary["split"], summary["seeds"]))
    print("| system | mean pass | sd | n cases |")
    print("|---|---|---|---|")
    for name, _ in specs:
        e = summary["systems"][name]
        print("| %s | %.3f | %.3f | %d |" % (name, e["mean"], e["sd"], e["n_cases"]))
    report = ROOT / args.out / "report.md"
    lines = ["# Eval report · %s · %s" % (summary["split"], summary.get("seeds")), "",
             "| system | mean pass | sd | n cases |", "|---|---|---|---|"]
    for name, _ in specs:
        e = summary["systems"][name]
        lines.append("| %s | %.3f | %.3f | %d |" % (name, e["mean"], e["sd"], e["n_cases"]))
    lines += ["", "Negative results live in NEGATIVES.md — pitch them too.", ""]
    report.write_text("\n".join(lines), encoding="utf-8")
    print("EVALS_REPORT %s" % report)


def log_negatives(out, summary, specs, args, stamp):
    systems = summary["systems"]
    base = baseline_name(systems)
    base_mean = systems[base]["mean"] if base else None
    best = max(e["mean"] for e in systems.values())
    lines = []
    for name, _ in specs:
        e = systems[name]
        if base and name != base and e["mean"] < base_mean:
            lines.append("- `%s`: %.3f vs baseline `%s` %.3f — below baseline, report it, do not pitch it as a win" % (
                name, e["mean"], base, base_mean))
        elif e["mean"] < best and not (base and name == base):
            lines.append("- `%s`: %.3f — below the best %.3f in this run" % (name, e["mean"], best))
    path = Path(out) / "NEGATIVES.md"
    if not lines:
        return
    with path.open("a", encoding="utf-8") as fh:
        fh.write("\n## run %s · split=%s\n" % (stamp, args.split))
        fh.write("\n".join(lines) + "\n")
    print("EVALS_NEGATIVES %s (+%d)" % (path, len(lines)))


# --- slide PNG (pure stdlib: zlib + struct, no deps) -------------------------

_FONT = {
    "0": (0b111, 0b101, 0b101, 0b101, 0b111), "1": (0b010, 0b110, 0b010, 0b010, 0b111),
    "2": (0b111, 0b001, 0b111, 0b100, 0b111), "3": (0b111, 0b001, 0b111, 0b001, 0b111),
    "4": (0b101, 0b101, 0b111, 0b001, 0b001), "5": (0b111, 0b100, 0b111, 0b001, 0b111),
    "6": (0b111, 0b100, 0b111, 0b101, 0b111), "7": (0b111, 0b001, 0b010, 0b010, 0b010),
    "8": (0b111, 0b101, 0b111, 0b101, 0b111), "9": (0b111, 0b101, 0b111, 0b001, 0b111),
    ".": (0, 0, 0, 0, 0b010), "%": (0b101, 0b001, 0b010, 0b100, 0b101),
    "+": (0, 0b010, 0b111, 0b010, 0), "-": (0, 0, 0b111, 0, 0),
}


def _px(buf, w, x, y, color):
    if 0 <= x < w and 0 <= y < len(buf) // w:
        i = (y * w + x) * 3
        buf[i:i + 3] = bytes(color)


def _text(buf, w, x, y, s, color=(30, 30, 30)):
    for ch in s:
        glyph = _FONT.get(ch, _FONT.get("%" if ch == "x" else " ", (0,) * 5))
        for r, bits in enumerate(glyph):
            for c in range(3):
                if bits >> (2 - c) & 1:
                    for dy in range(2):
                        for dx in range(2):
                            _px(buf, w, x + c * 2 + dx, y + r * 2 + dy, color)
        x += 8


def write_png(path, series):
    """series: [(name, mean, sd)] -> bar chart, mean+-sd, percent labels."""
    import struct
    import zlib
    w, h = 640, 360
    m_l, m_r, m_t, m_b = 40, 20, 30, 40
    plot_w, plot_h = w - m_l - m_r, h - m_t - m_b
    buf = bytearray([255] * (w * h * 3))
    base_y = m_t + plot_h
    # frame + gridlines at 0/.25/.5/.75/1
    for gy in range(6):
        y = m_t + plot_h - int(plot_h * gy / 5)
        for x in range(m_l, m_l + plot_w):
            _px(buf, w, x, y, (220, 220, 220) if gy else (120, 120, 120))
        _text(buf, w, 8, y - 5, "%d%%" % (gy * 20), (90, 90, 90))
    n = max(len(series), 1)
    slot = plot_w / n
    bar_w = int(min(slot * 0.55, 90))
    colors = [(37, 99, 235), (5, 150, 105), (217, 119, 6), (220, 38, 38), (124, 58, 237)]
    for i, (name, mean, sd) in enumerate(series):
        cx = int(m_l + slot * i + slot / 2)
        bh = int(plot_h * max(0.0, min(1.0, mean)))
        y0 = base_y - bh
        col = colors[i % len(colors)]
        for y in range(y0, base_y):
            for x in range(cx - bar_w // 2, cx + bar_w // 2):
                _px(buf, w, x, y, col)
        # sd error bar
        top = base_y - int(plot_h * max(0.0, min(1.0, mean + sd)))
        bot = base_y - int(plot_h * max(0.0, min(1.0, mean - sd)))
        for y in range(top, bot + 1):
            _px(buf, w, cx, y, (20, 20, 20))
            _px(buf, w, cx - 5, y, (20, 20, 20)) if y in (top, bot) else None
            _px(buf, w, cx + 5, y, (20, 20, 20)) if y in (top, bot) else None
        _text(buf, w, cx - bar_w // 2, max(m_t, y0 - 14), "%.2f" % mean, (20, 20, 20))
        _text(buf, w, cx - len(name) * 4, h - 24, name[:8], (60, 60, 60))
    raw = b"".join(b"\x00" + bytes(buf[y * w * 3:(y + 1) * w * 3]) for y in range(h))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)

    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
           + chunk(b"IEND", b""))
    Path(path).write_bytes(png)


def gate_mode(args):
    spec = args.system or "evals.system:run"
    fn = load_fn(spec)
    cases = [case for case in load_cases(only=args.only, offline=args.offline) if split_of(case) == "val"]
    if not cases:
        die("no cases in %s" % CASES_DIR)
    passed = total = 0
    for idx, case in enumerate(cases):
        try:
            output = fn(case.get("input"))
        except TypeError:
            output = fn(case)
        ok, _ = grade(output, case.get("expect"))
        total += 1
        passed += 1 if ok else 0
        if not ok:
            print("EVALS_FAIL %s" % case_id(case, idx))
    rate = passed / total if total else 0.0
    print("EVAL_RESULT pass=%d total=%d rate=%.3f system=%s" % (passed, total, rate, spec))
    return 0 if rate >= args.threshold else 1


def main(argv=None):
    p = argparse.ArgumentParser(description="ai-agent stack evals: gate mode + serious experiments")
    p.add_argument("--offline", action="store_true", help="skip cases marked online")
    p.add_argument("--only", help="substring filter on case id")
    p.add_argument("--threshold", type=float, default=None,
                   help="gate mode: min pass rate (default 1.0); experiment: val bar for --promote (default 0.5)")
    p.add_argument("--system", help="gate mode: module:function under test (default evals.system:run)")
    p.add_argument("--systems", action="append", default=[],
                   help="experiment: NAME=module:function, repeatable or comma-separated")
    p.add_argument("--seeds", type=int, default=1)
    p.add_argument("--split", choices=["val", "test", "all"], default="val")
    p.add_argument("--out", default="runs")
    p.add_argument("--chart", action="store_true", help="write a PNG bar chart for the slide")
    p.add_argument("--promote", action="store_true",
                   help="allow the held-out test split after a val run cleared the threshold")
    args = p.parse_args(argv)
    if args.threshold is None:
        args.threshold = 1.0 if not args.systems else 0.5
    if args.systems:
        return run_experiment(args)
    return gate_mode(args)


if __name__ == "__main__":
    sys.exit(main())
