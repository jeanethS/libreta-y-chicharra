#!/usr/bin/env python3
"""uak demopack — /uak-demo materials for sprint and solo.

`demopack` scaffolds docs/demo/ once with the three deliverables a solo
hackathon needs at T-2h: a 2-minute video script mapped to the official
rubric, a README for judges (problem, demo, how to run, evals, stack) and a
submission checklist with one unticked item per literal Descalificación cause.
Filled files are never rewritten.

`demopack --check` validates the delivery against PROJECT.md: every cause is
ticked with the TODOs gone, and the repo name does not carry a sponsor token
(the real Kavak x OpenAI disqualifier). It reports; the human still submits.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import project_md as pm  # noqa: E402

PREFIX = "DEMOPACK"
PACK = Path("docs") / "demo"
STOPWORDS = {"hackathon", "challenge", "buildathon", "build", "week", "demo", "day",
             "hack", "edition", "present", "presents", "hosted", "virtual", "online"}


def say(msg):
    print("%s_%s" % (PREFIX, msg))


def die(msg, code=2):
    print("%s_ERROR %s" % (PREFIX, msg), file=sys.stderr)
    raise SystemExit(code)


def causes(md):
    """Literal Descalificación bullet causes; TODO and prose skipped."""
    bounds = pm.section_bounds(pm.lines_of(md), "Descalificación")
    if not bounds:
        return []
    out = []
    for l in pm.lines_of(md)[bounds[0]:bounds[1]]:
        ls = l.strip()
        if ls.startswith("- ") and "TODO" not in ls:
            cause = ls[2:].strip()
            if cause and cause != "TODO":
                out.append(cause)
    return out


def event_name(md):
    raw = pm.event_value(md, "Event / challenge") or "hackathon"
    return raw.split(",")[0].strip(" `") or "hackathon"


def rubric_names(md):
    return [name for name, _w in pm.rubric_criteria(md) if name and "<" not in name and "TODO" not in name]


def sponsor_tokens(md):
    """Capitalized sponsor-ish words from the event name ('Kavak x OpenAI' -> {Kavak, OpenAI})."""
    import re
    name = event_name(md)
    parts = re.split(r"\s+[x×&]\s+|\s+and\s+|,", name)
    toks = set()
    for part in parts:
        for w in re.findall(r"[A-Za-z][A-Za-z0-9]{3,}", part):
            if w[:1].isupper() and w.lower() not in STOPWORDS:
                toks.add(w)
    return toks


def video_script(event, criteria):
    beats = [
        ("0:00–0:15", "Problem: who hurts and what it costs them today"),
        ("0:15–1:30", "Live demo straight to the wow — one real input, real output, no slides"),
        ("1:30–2:00", "How it works in one breath + the eval numbers that back it"),
    ]
    crit = ", ".join(criteria) if criteria else "TODO: fill the rubric criteria"
    lines = [
        "# Video script · %s — 2 minutes" % event,
        "",
        "Rubric criteria this video must evidence: %s." % crit,
        "Record one take, 1280x720, system audio. The wow beat is the only one that cannot be cut.",
        "",
    ]
    for t, beat in beats:
        lines.append("- [%s] %s" % (t, beat))
    lines += [
        "",
        "Checklist before recording: the Descalificación causes in docs/demo/checklist.md are all",
        "ticked, the repo name carries no sponsor token, and the video is under the event limit.",
        "",
    ]
    return "\n".join(lines)


def judges_readme(event, md):
    deadline = pm.event_value(md, "Official deadline") or "TODO"
    track = pm.event_rules_value(md, "Tracks and prizes") or "TODO"
    return "\n".join([
        "# %s — for judges" % event,
        "",
        "## Problem",
        "TODO: one paragraph — who hurts, what it costs them today, why now.",
        "",
        "## Demo",
        "TODO: the wow in two sentences + the video link (`docs/demo/video-script.md` is the script).",
        "",
        "## How to run",
        "TODO: exact commands from a clean clone (`git clone … && cd … && <setup>`).",
        "```bash",
        "# TODO",
        "```",
        "",
        "## Evals",
        "TODO: the numbers — baseline vs yours, seeds, val/test split (`runs/report.md` when it exists).",
        "",
        "## Stack",
        "TODO: languages, model/API used, and why each choice — one line each.",
        "",
        "Event: %s · Deadline: %s · Tracks/prizes: %s" % (event, deadline, track),
        "",
    ])


def checklist(event, md, crit, cs):
    lines = ["# Submission checklist — %s" % event, "",
             "Tick only with evidence. `demopack --check` fails on any unticked box.", "",
             "## Descalificación — every cause, literally", ""]
    for c in cs:
        lines.append("- [ ] %s — evidence: TODO" % c)
    if not cs:
        lines.append("- [ ] TODO: no literal causes in PROJECT.md yet (`uak rules <src>`)")
    lines += ["", "## Delivery", "",
              "- [ ] docs/demo/README.judges.md has no TODO left",
              "- [ ] demo video recorded and inside the event time limit",
              "- [ ] repo name checked against the sponsor tokens (`demopack --check` does this)",
              "- [ ] rubric criteria evidenced: " + (", ".join(crit) if crit else "TODO"),
              ""]
    return "\n".join(lines)


def scaffold(md):
    event = event_name(md)
    crit = rubric_names(md)
    cs = causes(md)
    pack = PACK
    written = []
    files = {
        "video-script.md": video_script(event, crit),
        "README.judges.md": judges_readme(event, md),
        "checklist.md": checklist(event, md, crit, cs),
    }
    for name, text in files.items():
        path = pack / name
        if path.exists():
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        written.append(str(path))
    if written:
        say("scaffolded %d file(s) in %s — fill the TODOs, tick the checklist, then `demopack --check`" % (len(written), pack))
    else:
        say("docs/demo/ already filled — nothing overwritten")
    return 0


def check(md):
    errors = []
    todos = []
    pack = PACK
    for name in ("video-script.md", "README.judges.md", "checklist.md"):
        if not (pack / name).exists():
            errors.append("missing %s — run `uak demopack` first" % (pack / name))
    if errors:
        for e in errors:
            print("%s_FAIL %s" % (PREFIX, e))
        return 1
    readme = (pack / "README.judges.md").read_text(encoding="utf-8")
    if "TODO" in readme:
        errors.append("README.judges.md still has TODO — judges read it first")
    check_md = (pack / "checklist.md").read_text(encoding="utf-8")
    unticked = [l.strip() for l in check_md.splitlines() if l.strip().startswith("- [ ]")]
    if unticked:
        errors.append("%d unticked checklist item(s), first: %s" % (len(unticked), unticked[0][:90]))
    cs = causes(md)
    low = check_md.lower()
    for c in cs:
        if c.lower() not in low:
            errors.append("Descalificación cause missing from checklist: %s" % c[:80])
    script = (pack / "video-script.md").read_text(encoding="utf-8")
    if "TODO" in script:
        todos.append("video-script.md still has TODO rubric criteria")
    # sponsor token vs repo name — the Kavak x OpenAI disqualifier
    repo = Path.cwd().resolve().name.lower()
    toks = sponsor_tokens(md)
    hits = [t for t in toks if t.lower() in repo]
    if hits:
        errors.append("repo name '%s' contains sponsor token(s) %s — rename before submitting" % (
            repo, ", ".join(sorted(hits))))
    for e in errors:
        print("%s_FAIL %s" % (PREFIX, e))
    for t in todos:
        print("%s_TODO %s" % (PREFIX, t))
    if errors:
        return 1
    say("CHECK PASS — delivery matches the Descalificación causes; the human submits")
    return 0


def main(argv):
    if len(argv) > 1 or (argv and argv[0] not in ("--check",)):
        print("Usage: uak demopack | uak demopack --check", file=sys.stderr)
        return 2
    try:
        _p, md = pm.read_project(PREFIX)
    except SystemExit:
        raise
    pm.require_mode(md, pm.HACKATHON_MODES, "demopack", PREFIX)
    if argv and argv[0] == "--check":
        return check(md)
    return scaffold(md)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
