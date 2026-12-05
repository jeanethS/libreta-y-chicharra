# Stack · AI agent: MCP server + evals (Python)

Setup for the first task and structure reference. Conventions: the `stack-ai-agent` skill (+ `mcp-builder` with `--skills ai`).

## Structure

```text
server/main.py              # owner: setup; FastMCP server that registers every tools/<f>.py
server/tools/<f>.py         # one tool module per task: def register(mcp) adds its tools
evals/cases/<f>.jsonl       # its eval cases: {"input": ..., "expect": ..., "split": "val"|"test", "online": bool}
evals/run.py                # copy .uak/stacks/ai-agent/evals/run.py here at setup; gate + experiment modes
tests/test_<f>.py           # unit tests of the tool functions (no model calls)
pyproject.toml · uv.lock    # single owner (setup)
```
A task reserves `server/tools/<f>.py, evals/cases/<f>.jsonl, tests/test_<f>.py`.

## Setup (~5 min)

```bash
uv init --bare --name agent --python 3.12 --pin-python .
uv add "mcp[cli]" httpx && uv add --dev pytest ruff
mkdir -p server/tools evals/cases tests && touch server/__init__.py server/tools/__init__.py
```

`server/main.py`:

```python
import importlib
import pkgutil

from mcp.server.fastmcp import FastMCP

from server import tools

mcp = FastMCP("agent")
for module in pkgutil.iter_modules(tools.__path__):
    getattr(importlib.import_module(f"{tools.__name__}.{module.name}"), "register")(mcp)

if __name__ == "__main__":
    mcp.run()
```

## Product smoke

```bash
bash .uak/bin/uak init-smoke --command "uv run ruff check . && uv run pytest -q && uv run python evals/run.py --offline"
```
`--offline` runs the deterministic cases (tool functions on fixtures); model-graded cases run by hand, with keys, never in the gate.

## Serious evals (the protocol that won Kavak x OpenAI 2026)

`evals/run.py` ships the full protocol; copy it from `.uak/stacks/ai-agent/evals/run.py` at setup. Systems are `module:function` with signature `fn(input, seed=0, **kw)`; the runner always sends `seed` and `temperature=0` (providers that honor them get deterministic runs). Cases carry `"split": "val"|"test"` — tune on val, the test split stays closed until `--promote` after the best val mean clears `--threshold` (recorded in `runs/promotion.json`).

```bash
# gate (smoke): deterministic pass rate, exit 1 under --threshold
uv run python evals/run.py --offline --system evals.system:run

# experiment: baseline + versions + ablations, N seeds, mean and sd
uv run python evals/run.py --systems baseline=evals.sys:const,v1=evals.v1:agent,v2=evals.v2:agent \
    --seeds 3 --split val --out runs --threshold 0.5
uv run python evals/run.py --systems v2=evals.v2:agent --split test --promote --chart
```

Every run writes `runs/<ts>-<system>-<split>.jsonl` rows (system, seed, split, pass, expected, predicted), `summary.json`, `report.md` (the slide table), `chart-*.png` (bar chart with sd, pure stdlib) and appends losers to `runs/NEGATIVES.md` — negative results go in the pitch too, never hide them. An ablation that shows no effect is a negative result; log it.

## Run
`uv run mcp dev server/main.py` (inspector) · `uv run python server/main.py` (stdio)
