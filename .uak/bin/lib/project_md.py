#!/usr/bin/env python3
"""One reader for .uak/PROJECT.md, shared by the python uak commands (rules, idea).

The bash side has lib/config.sh (uak_cfg_var); this is its python twin: same flat executable config block,
same tables, same physical-path care. Everything here returns data or dies with RULES-style exit 2 — callers
print their own prefix."""
import os
import re
import subprocess
import sys
from pathlib import Path

HACKATHON_MODES = ("sprint", "solo")  # the modes with an event page and a rubric; marathon has neither


def die(msg, prefix="PROJECT"):
    print("%s_ERROR: %s" % (prefix, msg), file=sys.stderr)
    sys.exit(2)


def project_dir():
    """Repo root: git toplevel when there is one, else the current directory (tests, a fresh folder)."""
    try:
        out = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, timeout=10)
        if out.returncode == 0 and out.stdout.strip():
            return Path(out.stdout.strip())
    except (OSError, subprocess.TimeoutExpired):
        pass
    return Path.cwd()


def project_md(prefix="PROJECT"):
    p = project_dir() / ".uak" / "PROJECT.md"
    if not p.is_file():
        die("no .uak/PROJECT.md here; run /uak-setup first", prefix)
    return p


def read_project(prefix="PROJECT"):
    p = project_md(prefix)
    return p, p.read_text(encoding="utf-8")


def config_mode(md):
    """Mode of the executable config block (the last fenced block), like uak_cfg."""
    blocks = re.findall(r"```(?:text)?\n(.*?)```", md, re.S)
    for block in reversed(blocks):
        m = re.search(r"(?m)^Mode:\s*([A-Za-z-]+)", block)
        if m:
            return m.group(1).lower()
    return ""


def require_mode(md, modes, what, prefix="PROJECT"):
    """Die unless Mode is one of `modes`; the message names what the command is for and the modes it serves."""
    mode = config_mode(md)
    if mode in modes:
        return mode
    die("%s needs a hackathon project (Mode: %s); this project is Mode: %s" %
        (what, " or ".join(modes), mode or "unknown"), prefix)


def lines_of(md):
    return md.split("\n")


def section_bounds(lines, heading):
    """(start, end) line indexes of '## heading' up to the next '## ' or EOF. A parenthetical after the
    heading is allowed ('## Official rubric (weights sum to 100)'); '## Event' never matches '## Event rules'."""
    pat = re.compile(r"^##\s+" + re.escape(heading) + r"(\s*\(.*\))?\s*$", re.I)
    start = next((i for i, l in enumerate(lines) if pat.match(l.strip())), None)
    if start is None:
        return None
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")), len(lines))
    return start, end


def table(md, heading):
    """Data-ish rows of the '## heading' table: lines starting with '|', minus the |---| separator."""
    bounds = section_bounds(lines_of(md), heading)
    if bounds is None:
        return []
    lines = lines_of(md)[bounds[0]:bounds[1]]
    return [l for l in lines if l.startswith("|") and not re.match(r"^\|[\s:|-]+\|?$", l)]


def row_cells(row):
    return [c.strip().strip("`") for c in row.strip().strip("|").split("|")]


def find_row(rows, needle):
    """First row whose joined cells contain needle (case-insensitive)."""
    for l in rows:
        if needle.lower() in " ".join(row_cells(l)).lower():
            return l
    return None


def cell_value(row, index=1):
    cells = row_cells(row)
    return cells[index] if len(cells) > index else ""


def rubric_criteria(md):
    """[(name, weight)] of the ## Official rubric table, placeholders and header skipped."""
    out = []
    for l in table(md, "Official rubric"):
        cells = row_cells(l)
        if len(cells) >= 3 and cells[0] != "ID":
            out.append((cells[1], cells[2]))
    return out


def event_value(md, needle):
    """Second cell of the ## Event table row containing needle (e.g. 'deadline')."""
    row = find_row(table(md, "Event"), needle)
    return cell_value(row) if row else None


def event_rules_value(md, topic):
    """Second cell of the ## Event rules row named exactly `topic`."""
    for l in table(md, "Event rules"):
        if l.startswith("| " + topic + " ") or l.startswith("| " + topic + "|"):
            return cell_value(l)
    return None


def freeze_epoch(md):
    m = re.search(r"(?m)^Freeze-Epoch:\s*(\d+)", md)
    return int(m.group(1)) if m else 0


def deadline_epoch(value):
    """'YYYY-MM-DD HH:MM IANA/Zone' -> epoch, via the same dual date syntax as `uak clock`.
    Returns None when the value is TODO or the zone does not parse."""
    if not value or "TODO" in value:
        return None
    m = re.search(r"(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})", value)
    if not m:
        return None
    zone = value[m.end():].strip().strip("`") or os.environ.get("TZ", "UTC")
    zone = zone.split()[0] if zone else "UTC"
    stamp = "%s %s:00" % (m.group(1), m.group(2))
    env = dict(os.environ, TZ=zone)
    for cmd in (["date", "-d", stamp, "+%s"], ["date", "-j", "-f", "%Y-%m-%d %H:%M:%S", stamp, "+%s"]):
        try:
            out = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=10)
        except (OSError, subprocess.TimeoutExpired):
            continue
        if out.returncode == 0 and out.stdout.strip().isdigit():
            return int(out.stdout.strip())
    return None


def hours_until(epoch, now):
    if epoch is None:
        return None
    return round((epoch - now) / 3600.0, 1)


def now_epoch():
    try:
        return int(os.environ.get("UAK_NOW") or "")
    except ValueError:
        pass
    return int(subprocess.run(["date", "+%s"], capture_output=True, text=True).stdout.strip())


def fmt_hours(h):
    if h is None:
        return "unknown"
    return "%+.1f h" % h


def main(argv):  # pragma: no cover - library
    die("project_md.py is a library, not a command")


if __name__ == "__main__":
    main(sys.argv[1:])
