"""uak demopack (solo/sprint): the /uak-demo materials. `demopack` scaffolds
docs/demo/ with a 2-minute video script mapped to the rubric, a judges README
(problem, demo, how to run, evals, stack) and a checklist with one item per
literal Descalificación cause; `demopack --check` validates the delivery
against those causes — unticked items, TODOs and a repo name carrying the
sponsor name all fail. Red until .uak/bin/demopack exists.
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

from test_hack import resolve_binary

BIN = Path(__file__).resolve().parents[1] / "bin" / "demopack"

PROJECT = """# PROJECT · Kavak x OpenAI Hackathon (sprint mode)

## Event
| Field | Value |
|---|---|
| Event / challenge | `Kavak x OpenAI Hackathon, buildathon, https://example.com` |
| Official deadline | `2026-03-15 23:59 America/Los_Angeles` |

## Official rubric (weights sum to 100)
| ID | Criterion | Weight | Evidence in the demo |
|---|---|---:|---|
| C1 | Technical execution | 40 | live demo |
| C2 | Design | 30 | UI |
| C3 | Impact | 30 | story |

## Descalificación
- Using the sponsor name as the repository name
- No working demo video

## Executable config
```text
Mode: sprint
```
"""


def expect(cond, msg):
    if not cond:
        raise AssertionError(msg)


def project(root, name="demo-app", md=PROJECT):
    d = Path(root) / name
    (d / ".uak").mkdir(parents=True)
    (d / ".uak" / "PROJECT.md").write_text(md, encoding="utf-8")
    return d


def pack(d, *args, ok=(0,)):
    p = subprocess.run([resolve_binary("bash"), str(BIN), *args], cwd=d, capture_output=True, text=True, timeout=60)
    expect(p.returncode in ok, "rc %s not in %s: %s %s" % (p.returncode, ok, p.stdout[-800:], p.stderr[-800:]))
    return p


def scaffold_carries_real_context(e):
    with tempfile.TemporaryDirectory(prefix="uak-demopack-") as tmp:
        d = project(tmp)
        p = pack(d)
        demo = d / "docs" / "demo"
        for f in ("video-script.md", "README.judges.md", "checklist.md"):
            expect((demo / f).exists(), "scaffolds %s" % f)
        script = (demo / "video-script.md").read_text(encoding="utf-8")
        expect("2" in script and "min" in script.lower(), "2-minute script: " + script[:200])
        expect("Technical execution" in script and "Impact" in script, "mapped to rubric criteria")
        readme = (demo / "README.judges.md").read_text(encoding="utf-8")
        for section in ("Problem", "Demo", "Run", "Eval", "Stack"):
            expect(section.lower() in readme.lower(), "judges README has %s" % section)
        expect("Kavak" in readme, "real event name filled: " + readme[:200])
        check = (demo / "checklist.md").read_text(encoding="utf-8")
        expect("sponsor name" in check and "demo video" in check, "every cause is a checklist item")
        expect(check.count("- [ ]") >= 2, "items start unticked")
    return "script, judges README and checklist carry the real rubric and causes"


def check_fails_until_delivery_is_clean(e):
    with tempfile.TemporaryDirectory(prefix="uak-demopack-") as tmp:
        d = project(tmp, name="kavak-inspector")
        pack(d)
        p = pack(d, "--check", ok=(1,))
        out = p.stdout + p.stderr
        expect("sponsor" in out.lower() or "kavak" in out.lower(), "repo name with sponsor fails: " + out)
        expect("checklist" in out.lower() or "tick" in out.lower() or "[ ]" in out, "unticked items named: " + out)
        # fill everything
        demo = d / "docs" / "demo"
        (demo / "checklist.md").write_text(
            (demo / "checklist.md").read_text().replace("- [ ]", "- [x]"), encoding="utf-8")
        (demo / "README.judges.md").write_text(
            (demo / "README.judges.md").read_text().replace("TODO", "filled"), encoding="utf-8")
        clean = project(tmp, name="damage-inspector")
        import shutil
        shutil.copytree(d / "docs", clean / "docs")
        shutil.copytree(d / ".uak", clean / ".uak", dirs_exist_ok=True)
        p = pack(clean, "--check")
        expect("PASS" in p.stdout.upper(), "clean delivery passes: " + p.stdout + p.stderr)
    return "sponsor repo name, unticked items and TODOs fail; clean passes"


def rerun_preserves_the_fill(e):
    with tempfile.TemporaryDirectory(prefix="uak-demopack-") as tmp:
        d = project(tmp)
        pack(d)
        f = d / "docs" / "demo" / "README.judges.md"
        f.write_text("HUMAN WROTE THIS", encoding="utf-8")
        pack(d)
        expect(f.read_text(encoding="utf-8") == "HUMAN WROTE THIS", "filled README kept on re-run")
    return "re-run keeps the filled pack"


def marathon_is_refused(e):
    with tempfile.TemporaryDirectory(prefix="uak-demopack-") as tmp:
        d = project(tmp, md="# PROJECT (marathon mode)\n\n## Executable config\n```text\nMode: marathon\n```\n")
        pack(d, ok=(2,))
    return "marathon refused"


TESTS = [scaffold_carries_real_context, check_fails_until_delivery_is_clean,
         rerun_preserves_the_fill, marathon_is_refused]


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
    print("DEMOPACK_RESULT %s passed=%d failed=%d" % ("PASS" if not failed else "FAIL", len(tests) - failed, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
