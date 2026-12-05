#!/usr/bin/env python3
"""`uak idea`: brainstorm against the PROJECT.md rubric. `uak idea` writes .uak/ideas.md with the real rubric
criteria, the clock (hours to freeze and deadline) and a candidates table scored on the four required
dimensions (sponsor API, live wow, fits the clock, evaluation data) plus per-criterion rubric scores; the
human picks with `uak decision`. `uak idea --check` enforces 3-5 filled candidates, numeric scores and one
reasoned recommendation. TODOs are reported, not invented."""
import argparse
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from test_hack import expect, resolve_binary

PROJECT = """# PROJECT · Hack the Future (sprint mode)

## Event
| Field | Value |
|---|---|
| Event / challenge | `Hack the Future 2026` |
| Official deadline | `2026-03-15 23:59 America/Los_Angeles` |
| Freeze | `Freeze-Epoch` |

## Official rubric (weights sum to 100)
| ID | Criterion | Weight | Evidence in the demo |
|---|---|---:|---|
| C1 | Technical execution | 40 | live demo |
| C2 | Design | 30 | live demo |
| C3 | Impact | 30 | live demo |

## Event rules
| Topic | Confirmed rule | Source |
|---|---|---|
| AI use / prior code | TODO | TODO |
| Format and video limits | TODO | TODO |
| Tracks and prizes | TODO | TODO |

## Descalificación
- TODO

## Plan B
- video

## Executable config
```text
Mode: sprint
Freeze-Epoch: 1800000000
```
"""

# 3 filled candidates in the scaffolded format, scores 1-5.
FILLED_IDEAS = """# IDEAS · Hack the Future

## Candidates
| # | Idea (one line) | Sponsor API | Wow live | Fits clock | Eval data | Rubric | Total |
|---|---|---|---|---|---|---|---|
| 1 | Voice copilot for judges | 5 | 5 | 4 | 4 | 4 | 22 |
| 2 | Repo health dashboard | 3 | 3 | 5 | 4 | 3 | 18 |
| 3 | PR risk predictor | 4 | 4 | 3 | 5 | 4 | 20 |

## Rubric fit detail
| Idea | Technical execution (40) | Design (30) | Impact (30) |
|---|---|---|---|
| 1 | 5 | 4 | 4 |
| 2 | 3 | 3 | 4 |
| 3 | 4 | 4 | 5 |

## Recommendation
- Pick: #1 · why: the wow is visible in the first 45 s and the sponsor API carries the demo · main risk: mic fallback
"""


class Env:
    def __init__(self, tmp, bash, package):
        self.tmp, self.bash = Path(tmp), bash
        self.pkg = Path(package) / ".uak"
        self.n = 0
        self.base = dict(os.environ, UAK_NO_COLOR="1", UAK_AGENT="tester", UAK_HUMAN="ana", UAK_NOW="1800000000")
        for k in ("SSH_CONNECTION", "SSH_TTY"):
            self.base.pop(k, None)

    def project(self, project_md=PROJECT, name=None):
        self.n += 1
        d = self.tmp / (name or ("p%d" % self.n))
        (d / ".uak").mkdir(parents=True)
        if project_md is not None:
            (d / ".uak/PROJECT.md").write_text(project_md, encoding="utf-8")
        return d

    def idea(self, cwd, *args, ok=(0,)):
        out = subprocess.run([self.bash, str(self.pkg / "bin" / "idea")] + list(args), cwd=str(cwd), env=self.base,
                             capture_output=True, text=True, timeout=60)
        expect(out.returncode in ok, "rc %d: %s" % (out.returncode, out.stdout + out.stderr))
        return out


def scaffold_carries_the_real_context(e):
    d = e.project()
    out = e.idea(d)
    ideas = (d / ".uak/ideas.md").read_text(encoding="utf-8")
    expect("Technical execution" in ideas and "Design" in ideas and "Impact" in ideas, "rubric criteria by name")
    expect("(40)" in ideas and "(30)" in ideas, "weights next to the criteria")
    expect("Sponsor API" in ideas and "Wow live" in ideas and "Fits clock" in ideas and "Eval data" in ideas,
           "the four required dimensions")
    expect("freeze" in ideas.lower() and re.search(r"\d+(\.\d+)?\s*h", ideas), "hours to freeze/deadline: " + ideas[:400])
    expect("event-src" in out.stdout, "next steps mention the saved event page: " + out.stdout)
    e.idea(d, "--check")  # scaffolded TODOs are a valid intermediate state
    return "rubric, weights, clock and the four dimensions"


def check_enforces_filled_candidates(e):
    d = e.project()
    e.idea(d)
    (d / ".uak/ideas.md").write_text(FILLED_IDEAS, encoding="utf-8")
    out = e.idea(d, "--check")
    expect(out.returncode == 0, "filled ideas pass: " + out.stdout + out.stderr)
    # two ideas is below the spec's 3-5
    two = FILLED_IDEAS.replace("| 3 | PR risk predictor | 4 | 4 | 3 | 5 | 4 | 20 |\n", "")
    two = two.replace("| 3 | 4 | 4 | 5 |", "")
    (d / ".uak/ideas.md").write_text(two, encoding="utf-8")
    out = e.idea(d, "--check", ok=(1,))
    expect("3" in out.stdout and "idea" in out.stdout.lower(), "names the count: " + out.stdout)
    # a non-numeric required score fails
    bad = FILLED_IDEAS.replace("| 2 | Repo health dashboard | 3 |", "| 2 | Repo health dashboard | high |")
    (d / ".uak/ideas.md").write_text(bad, encoding="utf-8")
    out = e.idea(d, "--check", ok=(1,))
    expect("Sponsor API" in out.stdout or "score" in out.stdout.lower(), "names the column: " + out.stdout)
    # six ideas is above the spec
    six = FILLED_IDEAS.replace("## Rubric fit detail",
        "| 4 | A | 1 | 1 | 1 | 1 | 1 | 5 |\n| 5 | B | 1 | 1 | 1 | 1 | 1 | 5 |\n| 6 | C | 1 | 1 | 1 | 1 | 1 | 5 |\n\n## Rubric fit detail")
    (d / ".uak/ideas.md").write_text(six, encoding="utf-8")
    out = e.idea(d, "--check", ok=(1,))
    expect("5" in out.stdout or "3-5" in out.stdout, "names the cap: " + out.stdout)
    # a missing recommendation fails
    (d / ".uak/ideas.md").write_text(FILLED_IDEAS.replace(
        "- Pick: #1 · why: the wow is visible in the first 45 s and the sponsor API carries the demo · main risk: mic fallback",
        "- Pick: TODO"), encoding="utf-8")
    out = e.idea(d, "--check", ok=(1,))
    expect("Pick" in out.stdout or "ecommend" in out.stdout, "names the recommendation: " + out.stdout)
    return "3-5 filled, numeric scores, one reasoned pick"


def rubric_detail_must_cover_every_criterion(e):
    d = e.project()
    e.idea(d)
    # detail table missing the Impact column
    bad = FILLED_IDEAS.replace("| Idea | Technical execution (40) | Design (30) | Impact (30) |",
                               "| Idea | Technical execution (40) | Design (30) |")
    bad = bad.replace("| 1 | 5 | 4 | 4 |", "| 1 | 5 | 4 |").replace("| 2 | 3 | 3 | 4 |", "| 2 | 3 | 3 |").replace("| 3 | 4 | 4 | 5 |", "| 3 | 4 | 4 |")
    (d / ".uak/ideas.md").write_text(bad, encoding="utf-8")
    out = e.idea(d, "--check", ok=(1,))
    expect("Impact" in out.stdout, "names the missing criterion: " + out.stdout)
    return "every official criterion scored"


def missing_deadline_and_freeze_stay_honest(e):
    project = PROJECT.replace("`2026-03-15 23:59 America/Los_Angeles`", "TODO").replace("Freeze-Epoch: 1800000000", "Freeze-Epoch: 0")
    d = e.project(project)
    out = e.idea(d)
    ideas = (d / ".uak/ideas.md").read_text(encoding="utf-8")
    expect("TODO" in ideas or "unknown" in ideas.lower() or "not set" in ideas.lower(), "unknown clock said, not invented")
    return "TODO deadline and freeze reported honestly"


def marathon_is_refused(e):
    d = e.project("# PROJECT · App (marathon mode)\n\n## Executable config\n```text\nMode: marathon\n```\n")
    out = e.idea(d, ok=(2,))
    expect("marathon" in out.stderr.lower() or "sprint" in out.stderr.lower(), "says which modes: " + out.stderr)
    return "marathon refused"


def rerun_keeps_the_filled_ideas(e):
    d = e.project()
    e.idea(d)
    (d / ".uak/ideas.md").write_text(FILLED_IDEAS, encoding="utf-8")
    e.idea(d)
    ideas = (d / ".uak/ideas.md").read_text(encoding="utf-8")
    expect("Voice copilot" in ideas and ideas.count("## Candidates") == 1, "filled file not scaffolded over")
    return "re-run does not clobber"


TESTS = [scaffold_carries_the_real_context, check_enforces_filled_candidates, rubric_detail_must_cover_every_criterion,
         missing_deadline_and_freeze_stay_honest, marathon_is_refused, rerun_keeps_the_filled_ideas]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--case")
    args = parser.parse_args()
    tests = [t for t in TESTS if not args.case or t.__name__ == args.case]
    failed = 0
    with tempfile.TemporaryDirectory(prefix="uak-idea-") as tmp:
        e = Env(tmp, resolve_binary("bash"), args.package.resolve())
        for t in tests:
            try:
                print("PASS %s (%s)" % (t.__name__, t(e)))
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print("FAIL %s (%s)" % (t.__name__, str(exc)[:1500]))
    print("IDEA_RESULT %s passed=%d failed=%d" % ("PASS" if not failed else "FAIL", len(tests) - failed, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
