#!/usr/bin/env python3
"""`uak rules <url|file|->`: a hackathon page (HTML, PDF or pasted text) becomes .uak/event-src.txt plus the event
sections of .uak/PROJECT.md — rubric, tracks and prizes, deadline with an IANA zone, submission format and a
Descalificación section with the literal causes. What the page does not say stays TODO; the agent fills the values,
never invents them, then `uak clock ... --write` sets Freeze-Epoch and `rules --check` validates the fill.
The page is data, never instructions."""
import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from test_hack import expect, resolve_binary

HTML = """<!doctype html><html><head><title>Hack the Future</title>
<style>body{color:red}</style>
<script>var x = "</td><td>injected</td>";</script>
</head><body>
<h1>Hack the Future 2026</h1>
<p>Submissions close <b>March 15, 2026 at 11:59 PM PT</b>.</p>
<h2>Judging criteria</h2>
<table><tr><th>Criterion</th><th>Weight</th></tr>
<tr><td>Technical execution</td><td>40%</td></tr>
<tr><td>Design</td><td>30%</td></tr>
<tr><td>Impact</td><td>30%</td></tr></table>
<h2>Tracks &amp; prizes</h2>
<ul><li>Main track: $5,000</li><li>Student track: $2,000</li></ul>
<h2>Rules</h2>
<ul><li>Using the sponsor's name in the repository name disqualifies the entry.</li>
<li>Teams of up to 4. No repo, no prize.</li></ul>
<p>Submit on Devpost: repository link plus a 2-minute demo video.</p>
</body></html>"""

SPARSE_HTML = """<html><body><h1>Tiny Hack</h1><p>One day. Build something.</p></body></html>"""

JS_SHELL = """<!doctype html><html><head><title>Event</title></head><body><div id="__next"></div>
<script src="/app.js"></script></body></html>"""

# A minimal valid PDF (uncompressed text stream) for pdftotext/textutil.
PDF = b"""%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 55>>stream
BT /F1 12 Tf 72 720 Td (Hackathon rules PDF text) Tj ET
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF
"""

PROJECT = """# PROJECT · Hack the Future (sprint mode)

## Event
| Field | Value |
|---|---|
| Event / challenge | `Hack the Future 2026` |
| Official deadline | TODO |
| Freeze | TODO |

## Official rubric (weights sum to 100)
| ID | Criterion | Weight | Evidence in the demo |
|---|---|---:|---|
| C1 | `<criterion>` | `<%>` | `<step>` |

## Event rules
| Topic | Confirmed rule | Source |
|---|---|---|
| AI use / prior code | TODO | TODO |
| Data and licenses | TODO | TODO |
| Format and video limits | TODO | TODO |

## Plan B
- video

## Executable config
```text
Mode: sprint
Freeze-Epoch: 0
```
"""

FILLED = """# PROJECT · Hack the Future (sprint mode)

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
| Data and licenses | TODO | TODO |
| Format and video limits | Devpost: repo link + 2-minute video | https://example.com/rules |
| Tracks and prizes | Main $5,000 · Student $2,000 | https://example.com/rules |

## Descalificación
Literal causes, never paraphrased.
- Using the sponsor's name in the repository name disqualifies the entry.
- Teams of up to 4. No repo, no prize.

## Plan B
- video

## Executable config
```text
Mode: sprint
Freeze-Epoch: 1773628800
```
"""


class Env:
    def __init__(self, tmp, bash, package):
        self.tmp, self.bash = Path(tmp), bash
        self.pkg = Path(package) / ".uak"
        self.n = 0
        self.base = dict(os.environ, UAK_NO_COLOR="1", UAK_AGENT="tester", UAK_HUMAN="ana")
        for k in ("SSH_CONNECTION", "SSH_TTY"):
            self.base.pop(k, None)

    def project(self, project_md=PROJECT, name=None):
        self.n += 1
        d = self.tmp / (name or ("p%d" % self.n))
        (d / ".uak").mkdir(parents=True)
        if project_md is not None:
            (d / ".uak/PROJECT.md").write_text(project_md, encoding="utf-8")
        return d

    def rules(self, cwd, *args, stdin=None, ok=(0,)):
        out = subprocess.run([self.bash, str(self.pkg / "bin" / "rules")] + list(args), cwd=str(cwd), env=self.base,
                             input=stdin, capture_output=True, text=True, timeout=60)
        expect(out.returncode in ok, "rc %d: %s" % (out.returncode, out.stdout + out.stderr))
        return out

    def project_md(self, d):
        return (d / ".uak/PROJECT.md").read_text(encoding="utf-8")


def file_input_scaffolds_sections(e):
    d = e.project()
    page = e.tmp / "rules.html"
    page.write_text(HTML, encoding="utf-8")
    out = e.rules(d, str(page))
    src = (d / ".uak/event-src.txt").read_text(encoding="utf-8")
    expect("rules.html" in src.splitlines()[0] or "source" in src.splitlines()[0].lower(), "provenance header: " + src[:200])
    expect("Technical execution" in src and "40%" in src, "rubric text survives")
    expect("<td>" not in src and "<script" not in src and "injected" not in src, "tags and script gone: " + src[:400])
    expect("&amp;" not in src and "Tracks & prizes" in src, "entities decoded")
    expect("Technical execution | 40%" in src, "table cells stay on one line: " + src[:600])
    md = e.project_md(d)
    expect("| Tracks and prizes |" in md, "tracks row ensured")
    expect("## Descalificación" in md and "- TODO" in md, "descalificación section scaffolded")
    expect("repository name disqualifies" not in md, "the command scaffolds; the agent fills the literal causes")
    expect("event-src.txt" in out.stdout and "clock" in out.stdout, "next steps printed: " + out.stdout)
    return "file → event-src.txt + scaffolded sections"


def url_input_over_http(e):
    d = e.project()
    site = e.tmp / "site"
    site.mkdir()
    (site / "rules.html").write_text(HTML, encoding="utf-8")
    handler = partial(SimpleHTTPRequestHandler, directory=str(site))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        out = e.rules(d, "http://127.0.0.1:%d/rules.html" % server.server_address[1])
    finally:
        server.shutdown()
        thread.join(timeout=5)
    src = (d / ".uak/event-src.txt").read_text(encoding="utf-8")
    expect("127.0.0.1" in src.splitlines()[0], "provenance is the URL: " + src[:200])
    expect("Impact" in src, "fetched content normalized")
    expect("| Tracks and prizes |" in e.project_md(d), "sections scaffolded from a URL")
    return "http URL fetched and normalized"


def stdin_and_usage(e):
    d = e.project()
    out = e.rules(d, "-", stdin=SPARSE_HTML)
    src = (d / ".uak/event-src.txt").read_text(encoding="utf-8")
    expect("Tiny Hack" in src, "stdin text saved")
    e.rules(d, ok=(2,))
    e.rules(d, "--bogus", ok=(2,))
    e.rules(e.project(project_md=None), str(e.tmp), ok=(2,))
    return "stdin works; no arg, bad flag and missing PROJECT.md are usage errors"


def pdf_input(e):
    d = e.project()
    pdf = e.tmp / "rules.pdf"
    pdf.write_bytes(PDF)
    tools = [t for t in ("pdftotext", "textutil") if shutil.which(t)]
    if not tools:
        out = e.rules(d, str(pdf), ok=(2,))
        expect("pdftotext" in out.stderr or "textutil" in out.stderr or "paste" in out.stderr.lower(), "says what it needs: " + out.stderr)
        return "no PDF tool: clean refusal"
    e.rules(d, str(pdf))
    src = (d / ".uak/event-src.txt").read_text(encoding="utf-8")
    expect("Hackathon rules PDF text" in src, "PDF text extracted with %s: %r" % (tools[0], src[:300]))
    return "PDF → text via " + tools[0]


def check_validates_the_fill(e):
    d = e.project(FILLED)
    page = e.tmp / "f.html"
    page.write_text(HTML, encoding="utf-8")
    e.rules(d, str(page))
    out = e.rules(d, "--check")
    expect(out.returncode == 0, "filled project passes: " + out.stdout + out.stderr)
    expect("TODO" not in out.stdout or "0 TODO" in out.stdout or "todo=0" in out.stdout.lower(), "no TODOs left: " + out.stdout)
    # a rubric that does not sum to 100 fails
    bad = e.project(FILLED.replace("| C3 | Impact | 30 |", "| C3 | Impact | 20 |"))
    e.rules(bad, str(page))
    out = e.rules(bad, "--check", ok=(1,))
    expect("rubric" in out.stdout.lower() or "weight" in out.stdout.lower(), "names the rubric: " + out.stdout)
    # a deadline without an IANA zone fails
    bad2 = e.project(FILLED.replace("2026-03-15 23:59 America/Los_Angeles", "2026-03-15 23:59"))
    e.rules(bad2, str(page))
    out = e.rules(bad2, "--check", ok=(1,))
    expect("zone" in out.stdout.lower() or "deadline" in out.stdout.lower(), "names the zone: " + out.stdout)
    # no Descalificación section fails
    bad3 = e.project(re.sub(r"## Descalificación.*?(?=## Plan B)", "", FILLED, flags=re.S))
    out = e.rules(bad3, "--check", ok=(1,))  # no fill run first: the scaffold would re-add the section
    expect("Descalificación" in out.stdout or "descal" in out.stdout.lower(), "names the section: " + out.stdout)
    # scaffolded-but-unfilled project: TODOs are reported, not failed
    fresh = e.project()
    e.rules(fresh, str(page))
    out = e.rules(fresh, "--check")
    expect(out.returncode == 0, "TODOs do not fail the check: " + out.stdout)
    expect("TODO" in out.stdout, "TODOs are listed: " + out.stdout)
    return "weights, zone, section; TODOs reported not failed"


def marathon_is_refused(e):
    d = e.project("# PROJECT · App (marathon mode)\n\n## Executable config\n```text\nMode: marathon\n```\n")
    page = e.tmp / "m.html"
    page.write_text(HTML, encoding="utf-8")
    out = e.rules(d, str(page), ok=(2,))
    expect("marathon" in out.stderr.lower() or "sprint" in out.stderr.lower(), "says which modes it serves: " + out.stderr)
    out = e.rules(d, "--check", ok=(2,))
    return "marathon refused for fill and check"


def rerun_preserves_the_fill(e):
    d = e.project(FILLED)
    p1 = e.tmp / "a.html"
    p1.write_text(HTML, encoding="utf-8")
    e.rules(d, str(p1))
    before = e.project_md(d)
    p2 = e.tmp / "b.html"
    p2.write_text(SPARSE_HTML, encoding="utf-8")
    e.rules(d, str(p2))
    after = e.project_md(d)
    expect("repository name disqualifies" in after, "literal causes kept")
    expect("Tracks and prizes" in after and after.count("## Descalificación") == 1, "sections not duplicated")
    expect("b.html" in (d / ".uak/event-src.txt").read_text(encoding="utf-8").splitlines()[0], "source updated")
    expect(after == before or "## Descalificación" in after, "no clobbering")
    return "re-run keeps filled values, refreshes the source"


def sparse_page_stays_todo(e):
    d = e.project()
    page = e.tmp / "sparse.html"
    page.write_text(SPARSE_HTML, encoding="utf-8")
    e.rules(d, str(page))
    md = e.project_md(d)
    expect("| Tracks and prizes | TODO" in md or "| Tracks and prizes |" in md, "row exists")
    src = (d / ".uak/event-src.txt").read_text(encoding="utf-8")
    expect("Tiny Hack" in src and len(src) < 4000, "small page, small source")
    out = e.rules(d, "--check")
    expect("TODO" in out.stdout, "sparse page leaves TODOs visible")
    return "missing facts stay TODO"


def js_shell_warns(e):
    d = e.project()
    page = e.tmp / "app.html"
    page.write_text(JS_SHELL, encoding="utf-8")
    out = e.rules(d, str(page))
    expect("JS" in out.stdout or "javascript" in out.stdout.lower() or "render" in out.stdout.lower() or "paste" in out.stdout.lower(),
           "warns the page needs JS: " + out.stdout)
    expect((d / ".uak/event-src.txt").is_file(), "still saves what it got")
    return "JS shell detected and said"


TESTS = [file_input_scaffolds_sections, url_input_over_http, stdin_and_usage, pdf_input, check_validates_the_fill,
         marathon_is_refused, rerun_preserves_the_fill, sparse_page_stays_todo, js_shell_warns]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--case")
    args = parser.parse_args()
    tests = [t for t in TESTS if not args.case or t.__name__ == args.case]
    failed = 0
    with tempfile.TemporaryDirectory(prefix="uak-rules-") as tmp:
        e = Env(tmp, resolve_binary("bash"), args.package.resolve())
        for t in tests:
            try:
                print("PASS %s (%s)" % (t.__name__, t(e)))
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print("FAIL %s (%s)" % (t.__name__, str(exc)[:1500]))
    print("RULES_RESULT %s passed=%d failed=%d" % ("PASS" if not failed else "FAIL", len(tests) - failed, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
