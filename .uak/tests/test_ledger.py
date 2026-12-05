"""uak ledger: a cross-event ledger outside the project. `ledger add` upserts
evento/fecha/horas/track/idea/lugar/premio/sponsor/lecciones into a JSONL the
human keeps outside any repo; `ledger stats` reports top-3 rate and prize per
hour grouped by hackathon type; `uak retro` writes its lessons there. Red until
.uak/bin/ledger exists.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from test_hack import resolve_binary

BIN = Path(__file__).resolve().parents[1] / "bin" / "ledger"


def expect(cond, msg):
    if not cond:
        raise AssertionError(msg)


def ledger(env, *args, cwd, ok=(0,)):
    e = dict(os.environ)
    e["UAK_LEDGER"] = env
    p = subprocess.run([resolve_binary("bash"), str(BIN), *args], cwd=cwd, env=e,
                       capture_output=True, text=True, timeout=60)
    expect(p.returncode in ok, "rc %s not in %s: %s %s" % (p.returncode, ok, p.stdout[-600:], p.stderr[-600:]))
    return p


def rows(path):
    return [json.loads(l) for l in Path(path).read_text().splitlines() if l.strip()]


def add_and_list(e):
    with tempfile.TemporaryDirectory(prefix="uak-ledger-") as tmp:
        proj = Path(tmp) / "proj"
        proj.mkdir()
        book = Path(tmp) / "ledger.jsonl"
        p = ledger(str(book), "add", "--event", "Kavak x OpenAI", "--date", "2026-11-09",
                   "--hours", "8", "--track", "computer-vision", "--idea", "damage inspector",
                   "--place", "1", "--prize", "5000", "--sponsor", "Kavak+OpenAI",
                   "--lessons", "preregister the split; show every version", cwd=proj)
        expect("Kavak" in p.stdout, "add confirms: " + p.stdout)
        ledger(str(book), "add", "--event", "Campus Hack", "--date", "2026-10-01",
               "--hours", "12", "--track", "fintech", "--idea", "spend agent",
               "--place", "5", "--prize", "0", "--sponsor", "University",
               "--type", "university", cwd=proj)
        data = rows(book)
        expect(len(data) == 2, "two events logged: %d" % len(data))
        expect(data[0]["event"] == "Kavak x OpenAI" and data[0]["prize_usd"] == 5000.0,
               "fields stored: %s" % data[0])
        expect(not str(book).startswith(str(proj)), "ledger lives outside the project")
        p = ledger(str(book), "list", cwd=proj)
        expect("Kavak" in p.stdout and "Campus" in p.stdout, "list shows both")
    return "add + list outside the project"


def stats_math(e):
    with tempfile.TemporaryDirectory(prefix="uak-ledger-") as tmp:
        proj = Path(tmp)
        book = Path(tmp) / "l.jsonl"
        ledger(str(book), "add", "--event", "A", "--hours", "8", "--track", "cv", "--idea", "i",
               "--place", "1", "--prize", "4000", "--sponsor", "s", cwd=proj)
        ledger(str(book), "add", "--event", "B", "--hours", "8", "--track", "cv", "--idea", "i",
               "--place", "4", "--prize", "1000", "--sponsor", "s", cwd=proj)
        ledger(str(book), "add", "--event", "C", "--hours", "10", "--track", "fin", "--idea", "i",
               "--place", "2", "--prize", "2000", "--sponsor", "t", cwd=proj)
        ledger(str(book), "add", "--event", "D", "--hours", "10", "--track", "fin", "--idea", "i",
               "--place", "9", "--prize", "0", "--sponsor", "t", cwd=proj)
        p = ledger(str(book), "stats", cwd=proj)
        out = p.stdout
        # cv: 1/2 top3 = 50%, prize/hour = 5000/16 = 312.5
        # fin: 1/2 top3 = 50%, prize/hour = 2000/20 = 100.0
        expect("cv" in out and "fin" in out, "groups by track: " + out)
        cv_line = next(l for l in out.splitlines() if l.strip().startswith("cv"))
        fin_line = next(l for l in out.splitlines() if l.strip().startswith("fin"))
        expect("50" in cv_line and "312" in cv_line, "cv stats: " + cv_line)
        expect("50" in fin_line and "100" in fin_line, "fin stats: " + fin_line)
        p = ledger(str(book), "stats", "--by", "sponsor", cwd=proj)
        expect("s" in p.stdout and "t" in p.stdout, "groups by sponsor too")
    return "top-3 rate and prize/hour per group"


def upsert_merges_lessons(e):
    with tempfile.TemporaryDirectory(prefix="uak-ledger-") as tmp:
        proj = Path(tmp)
        book = Path(tmp) / "l.jsonl"
        ledger(str(book), "add", "--event", "E", "--hours", "6", "--track", "x", "--idea", "i",
               "--place", "2", "--prize", "300", "--sponsor", "s",
               "--lessons", "first lesson; second lesson", cwd=proj)
        ledger(str(book), "add", "--event", "E", "--hours", "6", "--track", "x", "--idea", "i2",
               "--place", "3", "--prize", "300", "--sponsor", "s",
               "--lessons", "third lesson", cwd=proj)
        data = rows(book)
        expect(len(data) == 1, "same event upserts, not duplicates: %d" % len(data))
        expect(data[0]["idea"] == "i2" and data[0]["place"] == 3, "fields updated")
        expect(set(data[0]["lessons"]) == {"first lesson", "second lesson", "third lesson"},
               "lessons merge: %s" % data[0].get("lessons"))
    return "upsert by event, lessons merge"


def honest_edges(e):
    with tempfile.TemporaryDirectory(prefix="uak-ledger-") as tmp:
        proj = Path(tmp)
        book = Path(tmp) / "l.jsonl"
        p = ledger(str(book), "stats", cwd=proj, ok=(0, 1))
        expect("no" in p.stdout.lower() or "empty" in p.stdout.lower() or "0" in p.stdout,
               "empty ledger says so: " + p.stdout)
        ledger(str(book), "add", "--event", "E", "--hours", "6", "--track", "x", "--idea", "i",
               "--place", "tbd", "--prize", "soon", "--sponsor", "s", cwd=proj)
        p = ledger(str(book), "stats", cwd=proj)
        expect("E" in p.stdout or "x" in p.stdout, "non-numeric place/prize still listed")
    return "empty ledger and non-numeric fields stay honest"


def default_location_outside_project(e):
    with tempfile.TemporaryDirectory(prefix="uak-ledger-") as tmp:
        home = Path(tmp) / "home"
        home.mkdir()
        proj = Path(tmp) / "proj"
        proj.mkdir()
        env = dict(os.environ)
        env["HOME"] = str(home)
        env.pop("UAK_LEDGER", None)
        p = subprocess.run([resolve_binary("bash"), str(BIN), "add", "--event", "E", "--hours", "5",
                            "--track", "x", "--idea", "i", "--place", "1",
                            "--prize", "100", "--sponsor", "s"],
                           cwd=proj, env=env, capture_output=True, text=True, timeout=60)
        expect(p.returncode == 0, "default location works: " + p.stderr)
        found = list(home.rglob("ledger.jsonl"))
        expect(found, "ledger.jsonl under HOME, not the project: %s" % list(home.rglob("*")))
        expect(not any("proj" in str(f) for f in found), "never inside the project")
    return "default ~/.uak/ledger.jsonl outside any repo"


TESTS = [add_and_list, stats_math, upsert_merges_lessons, honest_edges, default_location_outside_project]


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
    print("LEDGER_RESULT %s passed=%d failed=%d" % ("PASS" if not failed else "FAIL", len(tests) - failed, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
