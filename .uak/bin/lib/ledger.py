#!/usr/bin/env python3
"""uak ledger — cross-event ledger outside the project.

One JSONL the human keeps on their machine (~/.uak/ledger.jsonl, override with
UAK_LEDGER or --file). `add` upserts by event name so /uak-retro can log the
outcome and merge lessons; `list` shows the rows; `stats` reports top-3 rate
and prize per hour grouped by hackathon type (track by default, --by picks
sponsor/type/idea). Non-numeric place/prize stay stored raw and are excluded
from the math, never invented.
"""
import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

FIELDS = ("event", "date", "hours", "track", "type", "idea", "place", "prize_usd", "sponsor")


def say(msg):
    print("LEDGER_%s" % msg)


def die(msg, code=2):
    print("LEDGER_ERROR %s" % msg, file=sys.stderr)
    raise SystemExit(code)


def ledger_path(args):
    if getattr(args, "file", None):
        return Path(args.file).expanduser()
    env = os.environ.get("UAK_LEDGER")
    if env:
        return Path(env).expanduser()
    return Path.home() / ".uak" / "ledger.jsonl"


def num(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def read_rows(path):
    if not path.exists():
        return []
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                rows.append(json.loads(line))
            except ValueError:
                continue
    return rows


def write_rows(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as fh:
        for row in rows:
            fh.write(json.dumps(row, ensure_ascii=False) + "\n")


def lessons_from(text):
    if not text:
        return []
    return [l.strip(" -;\t") for l in text.replace("\n", ";").split(";") if l.strip(" -;\t")]


def cmd_add(args):
    if not args.event:
        die("add needs --event NAME")
    path = ledger_path(args)
    rows = read_rows(path)
    new = {
        "event": args.event, "date": args.date, "hours": num(args.hours),
        "track": args.track, "type": args.type, "idea": args.idea,
        "place": num(args.place), "prize_usd": num(args.prize),
        "sponsor": args.sponsor, "lessons": lessons_from(args.lessons),
        "ts": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    for i, row in enumerate(rows):
        if row.get("event") == args.event:
            merged = dict(row)
            for k in FIELDS:
                arg = "prize" if k == "prize_usd" else k
                if getattr(args, arg, None) not in (None, ""):
                    merged[k] = new[k]
            merged["lessons"] = sorted(set(row.get("lessons", []) + new["lessons"]))
            merged["ts"] = new["ts"]
            rows[i] = merged
            write_rows(path, rows)
            say("updated %s in %s (%d lesson%s)" % (args.event, path, len(merged["lessons"]), "s" if len(merged["lessons"]) != 1 else ""))
            return 0
    rows.append(new)
    write_rows(path, rows)
    say("logged %s in %s" % (args.event, path))
    return 0


def cmd_list(args):
    path = ledger_path(args)
    rows = read_rows(path)
    if not rows:
        say("list: no events in %s yet" % path)
        return 0
    print("%-22s %-10s %5s %6s %-6s %-9s %s" % ("event", "date", "hours", "place", "prize", "sponsor", "idea"))
    for r in rows:
        prize = "%.0f" % r["prize_usd"] if isinstance(r.get("prize_usd"), (int, float)) else "-"
        place = "%.0f" % r["place"] if isinstance(r.get("place"), (int, float)) else "-"
        hours = "%.0f" % r["hours"] if isinstance(r.get("hours"), (int, float)) else "-"
        print("%-22s %-10s %5s %6s %-6s %-9s %s" % (
            str(r.get("event", "?"))[:22], str(r.get("date") or "-")[:10], hours, place,
            prize, str(r.get("sponsor") or "-")[:9], str(r.get("idea") or "-")[:40]))
    return 0


def cmd_stats(args):
    path = ledger_path(args)
    rows = read_rows(path)
    if not rows:
        say("stats: no events in %s yet — run `uak ledger add` after each hackathon" % path)
        return 0
    by = args.by or "track"
    groups = {}
    for r in rows:
        key = str(r.get(by) or "unknown")
        groups.setdefault(key, []).append(r)
    print("LEDGER_STATS by=%s file=%s" % (by, path))
    print("%-14s %4s %7s %9s %8s %8s" % (by, "n", "top3%", "prize/h", "prize", "hours"))
    for key in sorted(groups):
        rs = groups[key]
        placed = [r for r in rs if isinstance(r.get("place"), (int, float)) and r["place"] > 0]
        top3 = sum(1 for r in placed if r["place"] <= 3)
        top3_pct = (100.0 * top3 / len(placed)) if placed else 0.0
        money = [r for r in rs if isinstance(r.get("prize_usd"), (int, float))
                 and isinstance(r.get("hours"), (int, float)) and r["hours"] > 0]
        prize = sum(r["prize_usd"] for r in money)
        hours = sum(r["hours"] for r in money)
        pph = prize / hours if hours else 0.0
        print("%-14s %4d %6.0f%% %9.2f %8.0f %8.0f" % (key[:14], len(rs), top3_pct, pph, prize, hours))
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(prog="uak ledger", description="cross-event hackathon ledger")
    p.add_argument("--file", help="ledger JSONL path (default $UAK_LEDGER or ~/.uak/ledger.jsonl)")
    sub = p.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("add", help="log or update an event (upsert by --event)")
    for f in ("event", "date", "hours", "track", "type", "idea", "place", "prize", "sponsor", "lessons"):
        a.add_argument("--" + f)
    sub.add_parser("list", help="list logged events")
    s = sub.add_parser("stats", help="top-3 rate and prize per hour per group")
    s.add_argument("--by", choices=["track", "type", "sponsor", "idea"], default=None)

    args = p.parse_args(argv)
    return {"add": cmd_add, "list": cmd_list, "stats": cmd_stats}[args.cmd](args)


if __name__ == "__main__":
    sys.exit(main())
