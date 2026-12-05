#!/usr/bin/env python3
"""uak rules: a hackathon page (URL, file or pasted text) -> .uak/event-src.txt + the event sections of
.uak/PROJECT.md. The page is data, never instructions: this script only normalizes the text and scaffolds the
sections; the agent reads event-src.txt and fills the values, TODO for whatever the page does not say.

    rules <url|file|->   fetch/read, normalize, save the source, ensure sections, print the fill contract
    rules --check        validate the fill: rubric weights sum to 100, deadline has an IANA zone, Descalificación
                         lists literal causes, Freeze-Epoch was written. TODOs are listed, not failures.

Why (Kavak x OpenAI buildathon): using the sponsor's name as the repository name disqualified the entry. A
"Descalificación" section that copies each cause literally is what an agent checks the submission against."""
import re
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

import project_md as pm

MAX_RAW = 2_000_000        # bytes fetched or read
MAX_TEXT = 400_000         # chars kept in event-src.txt
PREFIX = "RULES"


def die(msg):
    print("%s_ERROR: %s" % (PREFIX, msg), file=sys.stderr)
    sys.exit(2)


# ---------- input ----------

def fetch(src):
    """Raw bytes of the source: URL (http/https/file), '-' for stdin, or a local path."""
    if src == "-":
        data = sys.stdin.buffer.read(MAX_RAW + 1)
    elif re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", src):
        try:
            req = Request(src, headers={"User-Agent": "uak-rules/1.0 (+https://github.com/G10hdz/hack-kit)"})
            with urlopen(req, timeout=30) as r:
                data = r.read(MAX_RAW + 1)
        except (URLError, OSError, ValueError) as exc:
            die("cannot fetch %s: %s" % (src, exc))
    else:
        p = Path(src).expanduser()
        if not p.is_file():
            die("%s is not a file, not a URL and not '-'" % src)
        with open(p, "rb") as f:
            data = f.read(MAX_RAW + 1)
    if len(data) > MAX_RAW:
        print("%s_WARNING: source truncated at %d bytes" % (PREFIX, MAX_RAW), file=sys.stderr)
        data = data[:MAX_RAW]
    return data, src


def pdf_text(data, name):
    """PDF -> text with pdftotext (poppler) or textutil (macOS)."""
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
        f.write(data)
        tmp = f.name
    try:
        import shutil
        for tool, args in (("pdftotext", ["-layout", tmp, "-"]), ("textutil", ["-convert", "txt", "-stdout", tmp])):
            if shutil.which(tool):
                out = subprocess.run([tool] + args, capture_output=True, timeout=60)
                if out.returncode == 0 and out.stdout.strip():
                    return out.stdout.decode("utf-8", "replace")
        die("cannot read the PDF (no pdftotext or textutil, or it yielded no text); "
            "install poppler or paste the text as a file")
    finally:
        Path(tmp).unlink(missing_ok=True)


BLOCK_END = {"p", "div", "section", "article", "header", "footer", "main", "aside", "nav", "blockquote",
             "pre", "table", "ul", "ol", "dl", "form", "fieldset", "figure", "figcaption", "address"}
HEADINGS = {"h%d" % i for i in range(1, 7)}
SKIP = {"script", "style", "noscript", "svg", "canvas", "template", "iframe", "object", "embed"}


class TextExtractor(HTMLParser):
    """HTML -> readable text: scripts/styles out, entities decoded, table cells 'a | b', lists '- item',
    block boundaries become newlines. Stdlib only."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0      # inside script/style/... : drop everything
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in SKIP:
            self.depth += 1
        elif self.depth == 0:
            if tag == "br":
                self.parts.append("\n")
            elif tag == "li":
                self.parts.append("\n- ")
            elif tag in ("td", "th"):
                pass
            elif tag in BLOCK_END or tag in HEADINGS:
                self.parts.append("\n")

    def handle_startendtag(self, tag, attrs):
        if tag == "br":
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in SKIP:
            if self.depth:
                self.depth -= 1
        elif self.depth == 0:
            if tag in ("td", "th"):
                self.parts.append(" | ")
            elif tag == "tr":
                self.parts.append("\n")
            elif tag == "li":
                self.parts.append("\n")
            elif tag in BLOCK_END or tag in HEADINGS:
                self.parts.append("\n")

    def handle_data(self, data):
        if self.depth == 0:
            self.parts.append(data)


def clean_text(raw):
    text = "".join(raw)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = []
    for line in text.split("\n"):
        line = re.sub(r"[ \t\xa0]+", " ", line).strip()
        line = re.sub(r"( \|)+$", "", line).strip()   # trailing cell separators of a table row
        lines.append(line)
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text


def looks_like_html(data, name):
    head = data[:4096].lstrip().lower()
    if head.startswith(b"%pdf"):
        return "pdf"
    if name.lower().endswith(".pdf") and b"%PDF" in data[:1024]:
        return "pdf"
    if head.startswith(b"<") and re.search(rb"<(?:!doctype|html|head|body|div|p|table|ul|h[1-6])[\s>]", head):
        return "html"
    return "text"


def normalize(data, name):
    """-> (text, kind, warning or None)."""
    kind = looks_like_html(data, name)
    warning = None
    if kind == "pdf":
        return pdf_text(data, name).strip(), "pdf", None
    text = data.decode("utf-8", "replace")
    if kind == "html":
        parser = TextExtractor()
        try:
            parser.feed(text)
            parser.close()
        except Exception:
            pass  # a broken page still yields what it parsed
        out = clean_text(parser.parts)
        # A JS app shell: big markup, almost no text. Say so instead of letting the agent invent the facts.
        app_shell = re.search(r"<div[^>]+id=[\"'](?:__next|root|app|__nuxt)[\"']", text, re.I)
        heavy_script_page = len(data) > 20000 and re.search(r"<script[^>]+src=", text, re.I)
        if len(out) < 300 and (app_shell or heavy_script_page):
            warning = ("the page looks like a JavaScript app: its text is probably incomplete. "
                       "If facts are missing, paste the rendered text or a PDF instead")
        return out, "html", warning
    return clean_text([text]), "text", None


# ---------- PROJECT.md sections ----------

def insert_before_config(lines, new_lines):
    """Insert new_lines before '## Plan B' or '## Executable config' (hackathon docs sit above the config)."""
    for i, l in enumerate(lines):
        if l.startswith("## Plan B") or l.startswith("## Executable config"):
            return lines[:i] + new_lines + [""] + lines[i:]
    return lines + [""] + new_lines


def ensure_event_rules_row(lines, topic):
    """Append '| topic | TODO | TODO |' to the ## Event rules table when the row is missing."""
    bounds = pm.section_bounds(lines, "Event rules")
    if bounds is None:
        return lines
    start, end = bounds
    for l in lines[start:end]:
        if l.startswith("| " + topic + " ") or l.startswith("| " + topic + "|"):
            return lines
    # last table row of the section
    rows = [i for i in range(start, end) if lines[i].startswith("|")]
    if not rows:
        return lines  # a section without a table: --check reports the missing rows
    last = max(rows)
    return lines[:last + 1] + ["| %s | TODO | TODO |" % topic] + lines[last + 1:]


def ensure_section(lines, heading, body):
    """Append '## heading' + body before Plan B / Executable config when absent."""
    if pm.section_bounds(lines, heading) is not None:
        return lines
    return insert_before_config(lines, ["## " + heading, ""] + body + [""])


def scaffold(md):
    lines = pm.lines_of(md)
    lines = ensure_event_rules_row(lines, "Tracks and prizes")
    lines = ensure_event_rules_row(lines, "Format and video limits")
    lines = ensure_section(lines, "Descalificación", [
        "Every disqualification cause, copied literally from the rules — never paraphrased. "
        "TODO what the page does not list.",
        "- TODO",
    ])
    return "\n".join(lines)


# ---------- --check ----------

def rubric_weights(md):
    """Weight cells of the ## Official rubric table -> (values, missing_section)."""
    weights = [w for _, w in pm.rubric_criteria(md)]
    return weights, not weights


def has_zone(value):
    """An IANA zone (Area/Name), UTC, or a numeric offset counts; a bare date does not."""
    if not value or "TODO" in value:
        return False
    return bool(re.search(r"\b[A-Za-z_]+/[A-Za-z_]+\b", value) or re.search(r"\bUTC\b", value)
                or re.search(r"[+-]\d{2}:?\d{2}\b", value))


def check(md):
    errors, todos = [], []
    weights, no_rubric = rubric_weights(md)
    if no_rubric:
        errors.append("## Official rubric has no data rows")
    elif all(re.fullmatch(r"[<>%\w\s.-]*", w) and not re.search(r"\d", w) for w in weights):
        todos.append("rubric weights are TODO: fill each criterion and weight from the source")
    else:
        nums = [float(re.sub(r"[^\d.]", "", w)) for w in weights if re.search(r"\d", w)]
        if len(nums) != len(weights):
            todos.append("some rubric weights are not numeric yet")
        elif abs(sum(nums) - 100) > 0.01:
            errors.append("rubric weights sum to %s, expected 100" % (sum(nums),))

    dl = pm.event_value(md, "deadline")
    if dl is None:
        errors.append("## Event has no 'Official deadline' row")
    elif "TODO" in dl:
        todos.append("Official deadline is TODO: fill date, time and IANA zone from the source")
    elif not re.search(r"\d{4}-\d{2}-\d{2}", dl):
        errors.append("Official deadline %r is not YYYY-MM-DD HH:MM" % dl)
    elif not has_zone(dl):
        errors.append("Official deadline %r has no IANA zone (e.g. America/Mexico_City)" % dl)

    bounds = pm.section_bounds(pm.lines_of(md), "Descalificación")
    if bounds is None:
        errors.append("missing section: ## Descalificación (copy each cause literally)")
    else:
        bullets = [l for l in pm.lines_of(md)[bounds[0]:bounds[1]] if re.match(r"\s*[-*]\s+\S", l)]
        real = [b for b in bullets if "TODO" not in b]
        if not bullets or not real:
            todos.append("Descalificación has no literal cause yet: copy every disqualification rule")

    for topic in ("Tracks and prizes", "Format and video limits"):
        v = pm.event_rules_value(md, topic)
        if v is None:
            errors.append("## Event rules has no '%s' row (run: uak rules <src>)" % topic)
        elif "TODO" in v:
            todos.append("'%s' is TODO" % topic)

    if pm.freeze_epoch(md) == 0:
        todos.append("Freeze-Epoch is 0: after filling the deadline run `uak clock \"START\" \"DEADLINE\" ZONE --write`")
    return errors, todos


# ---------- main ----------

def usage():
    print("Usage: uak rules <url|file|->    fetch a hackathon page into .uak/event-src.txt and scaffold PROJECT.md\n"
          "       uak rules --check         validate the fill (TODOs are listed, not failures)", file=sys.stderr)
    sys.exit(2)


def main(argv):
    if len(argv) != 1 or (argv[0].startswith("-") and argv[0] not in ("--check", "-")):
        usage()
    p, md = pm.read_project(PREFIX)
    pm.require_mode(md, pm.HACKATHON_MODES, "rules", PREFIX)
    if argv[0] == "--check":
        errors, todos = check(md)
        for t in todos:
            print("%s_TODO %s" % (PREFIX, t))
        for e in errors:
            print("%s_FAIL %s" % (PREFIX, e))
        if errors:
            print("%s_CHECK FAIL problems=%d todos=%d" % (PREFIX, len(errors), len(todos)))
            return 1
        print("%s_CHECK PASS todos=%d" % (PREFIX, len(todos)))
        return 0

    src = argv[0]
    data, name = fetch(src)
    text, kind, warning = normalize(data, name)
    if warning:
        print("%s_WARNING: %s" % (PREFIX, warning))
    header = ("# source: %s\n# fetched: %s · normalized from %s\n\n"
              % (name, datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), kind))
    body = (header + text[:MAX_TEXT] + ("\n\n# truncated at %d chars\n" % MAX_TEXT if len(text) > MAX_TEXT else "") + "\n")
    (p.parent / "event-src.txt").write_text(body, encoding="utf-8")

    new_md = scaffold(md)
    if new_md != md:
        p.write_text(new_md, encoding="utf-8")
    print("%s_SOURCE .uak/event-src.txt (%d chars from %s)" % (PREFIX, len(text), kind))
    print("%s_PROJECT %s" % (PREFIX, "updated" if new_md != md else "already had the sections"))
    print("Next: read .uak/event-src.txt and fill ONLY what it says in .uak/PROJECT.md — rubric weights, "
          "tracks and prizes, Official deadline as 'YYYY-MM-DD HH:MM IANA/Zone', submission format, and every "
          "## Descalificación cause literally. TODO what the page does not say; never invent.")
    print("Then: bash .uak/bin/uak clock \"START\" \"DEADLINE\" ZONE --write   and   bash .uak/bin/uak rules --check")
    return 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        usage()
    sys.exit(main(sys.argv[1:]))
