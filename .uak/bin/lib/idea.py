#!/usr/bin/env python3
"""uak idea: brainstorm against the PROJECT.md rubric.

    uak idea          write .uak/ideas.md once: the real rubric criteria with weights, the clock (hours to
                      freeze and deadline), and a candidates table scored on the four required dimensions —
                      Sponsor API, Wow live, Fits clock, Eval data — plus per-criterion rubric scores. The
                      agent generates 3-5 ideas; the human picks with `uak decision`.
    uak idea --check  enforce the contract: 3-5 filled candidates, numeric 1-5 scores, every official
                      criterion scored, one reasoned Pick. TODOs are listed, not failures.

The command scaffolds and validates; it never invents an idea or a score."""
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import project_md as pm

PREFIX = "IDEA"
DIMS = ("Sponsor API", "Wow live", "Fits clock", "Eval data")
IDEAS_FILE = ".uak/ideas.md"


def die(msg):
    print("%s_ERROR: %s" % (PREFIX, msg), file=sys.stderr)
    sys.exit(2)


def say(msg):
    print("%s_%s" % (PREFIX, msg))


def rubric_real(md):
    """Criteria that are actually filled (no placeholder angle brackets, no TODO)."""
    return [(n, w) for n, w in pm.rubric_criteria(md)
            if "<" not in n and "TODO" not in n and "<" not in w and "TODO" not in w]


def clock_line(md, now):
    freeze = pm.freeze_epoch(md)
    dl = pm.deadline_epoch(pm.event_value(md, "deadline"))
    parts = []
    if freeze:
        parts.append("freeze in %s" % pm.fmt_hours(pm.hours_until(freeze, now)).lstrip("+"))
    else:
        parts.append("freeze not set (run `uak clock \"START\" \"DEADLINE\" ZONE --write`)")
    if dl is not None:
        parts.append("deadline in %s" % pm.fmt_hours(pm.hours_until(dl, now)).lstrip("+"))
    else:
        v = pm.event_value(md, "deadline")
        parts.append("deadline TODO" if v and "TODO" in v else "deadline unknown (fill PROJECT.md with `uak rules`)")
    return " · ".join(parts)


def scaffold(md, now):
    event = pm.event_value(md, "Event / challenge") or "hackathon"
    event = event.strip("` ") or "hackathon"
    crit = rubric_real(md)
    lines = [
        "# IDEAS · %s" % event,
        "",
        "> Scores are 1-5 per cell. The command scaffolds and checks; the agent writes the ideas, the human",
        "> picks with `uak decision`. Generated %s." % datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "> Clock: %s." % clock_line(md, now),
        "> Read .uak/event-src.txt too when it exists (`uak rules` saved the event page there): sponsor APIs,",
        "> prizes and disqualification causes live there, not in this file.",
        "",
        "## Candidates",
        "| # | Idea (one line) | %s | Rubric | Total |" % " | ".join(DIMS),
        "|" + "---|" * 8,
    ]
    for i in (1, 2, 3):
        lines.append("| %d | TODO | TODO | TODO | TODO | TODO | TODO | TODO |" % i)
    lines += ["", "## Rubric fit detail"]
    if crit:
        header = "| Idea | " + " | ".join("%s (%s)" % (n, w.rstrip("%")) for n, w in crit) + " |"
        sep = "|" + "---|" * (len(crit) + 1)
        lines += [header, sep]
        for i in (1, 2, 3):
            lines.append("| %d | %s |" % (i, " | ".join(["TODO"] * len(crit))))
    else:
        lines += ["TODO: the rubric in .uak/PROJECT.md has no real criteria yet. Fill it (`uak rules <src>`)",
                  "and score each official criterion once it exists."]
    lines += ["", "## Recommendation", "- Pick: #TODO · why: TODO · main risk: TODO", ""]
    return "\n".join(lines)


# ---------- --check ----------

def candidates(md):
    """(filled_rows, all_rows) of the ## Candidates table: (idea_no, cells)."""
    bounds = pm.section_bounds(pm.lines_of(md), "Candidates")
    if bounds is None:
        return [], []
    rows, seen_header = [], False
    for l in pm.lines_of(md)[bounds[0]:bounds[1]]:
        if not l.startswith("|") or re.match(r"^\|[\s:|-]+\|?$", l):
            continue
        if not seen_header:
            seen_header = True   # the header row
            continue
        cells = pm.row_cells(l)
        if len(cells) >= 8:
            rows.append((cells[0], cells))
    filled = [(n, c) for n, c in rows if c[1] not in ("", "TODO") and "<" not in c[1]]
    return filled, rows


def score_num(v):
    try:
        return float(str(v).strip().rstrip("%"))
    except ValueError:
        return None


def check(ideas, project):
    errors, todos = [], []
    filled, all_rows = candidates(ideas)
    n = len(filled)
    if n == 0:
        todos.append("no candidates yet: write 3-5 ideas in the Candidates table")
    elif n < 3:
        errors.append("needs 3-5 ideas, found %d" % n)
    elif n > 5:
        errors.append("needs 3-5 ideas, found %d" % n)
    for num, cells in filled:
        for idx, name in ((2, DIMS[0]), (3, DIMS[1]), (4, DIMS[2]), (5, DIMS[3]), (6, "Rubric"), (7, "Total")):
            if score_num(cells[idx]) is None:
                errors.append("idea #%s: '%s' is not a number (score 1-5)" % (num, name))

    crit = rubric_real(project)
    if not crit:
        todos.append("the rubric in PROJECT.md is still TODO: score each criterion once `uak rules` fills it")
    else:
        bounds = pm.section_bounds(pm.lines_of(ideas), "Rubric fit detail")
        if bounds is None:
            errors.append("missing section: ## Rubric fit detail")
        else:
            dlines = pm.lines_of(ideas)[bounds[0]:bounds[1]]
            header = next((l for l in dlines if l.startswith("| Idea |")), None)
            if header is None:
                errors.append("## Rubric fit detail has no header row")
            else:
                heads = pm.row_cells(header)
                for name, _w in crit:
                    if not any(name in h for h in heads[1:]):
                        errors.append("rubric detail misses criterion '%s'" % name)
                for num, cells in filled:
                    row = next((l for l in dlines if l.startswith("|")
                                and pm.row_cells(l) and pm.row_cells(l)[0] == num), None)
                    if row is None:
                        errors.append("idea #%s has no rubric detail row" % num)
                        continue
                    dcells = pm.row_cells(row)
                    for i, (name, _w) in enumerate(crit):
                        if i + 1 >= len(dcells) or score_num(dcells[i + 1]) is None:
                            errors.append("idea #%s: criterion '%s' is not scored" % (num, name))
                            break

    bounds = pm.section_bounds(pm.lines_of(ideas), "Recommendation")
    if bounds is None:
        errors.append("missing section: ## Recommendation")
    else:
        rec = "\n".join(pm.lines_of(ideas)[bounds[0]:bounds[1]])
        m = re.search(r"Pick:\s*#?(\d+)", rec)
        if m:
            if filled and m.group(1) not in [num for num, _ in filled]:
                errors.append("recommendation picks #%s, which is not a filled candidate" % m.group(1))
        elif n == 0:
            todos.append("recommendation is TODO: pick one idea with reasons")
        else:
            errors.append("recommendation has no valid Pick (#N)")
        why = re.search(r"why:\s*([^·\n]+)", rec)
        if not why or "TODO" in why.group(1):
            (todos if n == 0 else errors).append("recommendation needs reasons (why: ...)")
    return errors, todos


# ---------- main ----------

def usage():
    print("Usage: uak idea          write .uak/ideas.md (3-5 candidates scored on the rubric)\n"
          "       uak idea --check   validate the candidates and the recommendation", file=sys.stderr)
    sys.exit(2)


def main(argv):
    if len(argv) > 1 or (argv and argv[0].startswith("-") and argv[0] != "--check"):
        usage()
    argv = argv or ["--scaffold"]
    p, md = pm.read_project(PREFIX)
    pm.require_mode(md, pm.HACKATHON_MODES, "idea", PREFIX)
    now = pm.now_epoch()
    if argv[0] == "--check":
        target = p.parent / "ideas.md"
        if not target.is_file():
            say("no .uak/ideas.md yet: run `uak idea` first")
            return 1
        errors, todos = check(target.read_text(encoding="utf-8"), md)
        for t in todos:
            say("TODO %s" % t)
        for e in errors:
            say("FAIL %s" % e)
        if errors:
            say("CHECK FAIL problems=%d todos=%d" % (len(errors), len(todos)))
            return 1
        say("CHECK PASS todos=%d" % len(todos))
        return 0

    target = p.parent / "ideas.md"
    if target.is_file():
        say("PROJECT .uak/ideas.md already exists; not overwritten (delete it to regenerate)")
    else:
        target.write_text(scaffold(md, now), encoding="utf-8")
        say("IDEAS .uak/ideas.md scaffolded: rubric criteria with weights, the clock, and the four dimensions")
    say("CLOCK %s" % clock_line(md, now))
    print("Next: write 3-5 candidates in .uak/ideas.md — one line each, scored 1-5 on Sponsor API, Wow live, "
          "Fits clock and Eval data, plus one score per rubric criterion in the detail table. Check sponsor "
          "APIs and wow moments against .uak/event-src.txt when `uak rules` saved it. Recommend one with "
          "reasons; the human decides with `uak decision`.")
    print("Then: bash .uak/bin/uak idea --check")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
