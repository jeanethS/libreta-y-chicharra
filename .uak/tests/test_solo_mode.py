#!/usr/bin/env python3
"""Mode: solo — one human running several agent identities through a hackathon.
install.sh --mode solo installs the solo template, settings and mode file; doctor, start and lint accept the
mode; the freeze rule and the design deadline warning apply as in sprint; the mode file moves human submission
ownership to T-2h and keeps claims review between different agent identities (never the author's context).
Installer tests need the source repository's install.sh and skip without it, like test_v57_install."""
import argparse
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from test_hack import Runner, expect, resolve_binary

T0 = 1800000000


def installer(r):
    inst = r.package.parent / "install.sh"
    def repo(name):
        d = r.scratch / ("solo-" + name); d.mkdir(parents=True); r.g(d, "init", "-q", "-b", "main"); return d
    run = lambda *a: subprocess.run([r.bash, str(inst), *map(str, a)], capture_output=True, text=True, errors="replace",
                                    env=r.env, timeout=180, stdin=subprocess.DEVNULL)
    return inst, repo, run


def skip_unless_installer(r, inst):
    if not inst.exists():
        return {"skipped": "no install.sh next to the kit (an installed project)"}
    return None


def install_accepts_solo_mode(r):
    """--mode solo was refused: install.sh, doctor and start knew only sprint|marathon."""
    inst, repo, run = installer(r)
    skipped = skip_unless_installer(r, inst)
    if skipped:
        return skipped
    d = repo("basic")
    out = run("--mode", "solo", "--harness", "claude,codex", d)
    expect(out.returncode == 0, "install --mode solo: rc=%d\n%s\n%s" % (out.returncode, out.stdout[-800:], out.stderr[-800:]))
    project = (d / ".uak/PROJECT.md").read_text(encoding="utf-8")
    expect("Mode: solo" in project, "PROJECT.md declares Mode: solo:\n" + project[-500:])
    expect("Review-Mode: claims" in project, "solo reviews on claims (GitHub never lets a solo human approve their own PR)")
    expect("Freeze-Epoch:" in project, "solo keeps the sprint freeze")
    expect((d / ".uak/modes/solo.md").is_file(), "the solo mode file is installed")
    expect((d / ".claude/commands/uak-demo.md").is_file(), "solo keeps /uak-demo (it is a hackathon mode)")
    expect(not (d / ".claude/commands/uak-spec.md").exists(), "solo drops /uak-spec (marathon only)")
    expect(not (d / ".claude/agents/security-reviewer.md").exists(), "solo drops the marathon security reviewer")
    expect(not (d / ".codex/agents/security-reviewer.toml").exists(), "solo drops it for Codex too")
    expect(not (d / ".github/CODEOWNERS.example").exists(), "solo has no CODEOWNERS (marathon only)")
    solo_settings = json.loads((d / ".claude/settings.json").read_text(encoding="utf-8"))
    expect(solo_settings.get("effortLevel") == "medium", "solo uses the sprint effort level")
    codex = (d / ".codex/config.toml").read_text(encoding="utf-8") if (d / ".codex/config.toml").exists() else ""
    return {"mode": "solo", "settings": solo_settings.get("effortLevel"), "codex": "solo" in codex}


def doctor_and_start_accept_solo(r):
    """doctor said 'PROJECT.md lacks Mode: sprint|marathon' and start offered to install the kit again."""
    inst, repo, run = installer(r)
    skipped = skip_unless_installer(r, inst)
    if skipped:
        return skipped
    d = repo("accept")
    expect(run("--mode", "solo", "--harness", "claude,codex", d).returncode == 0, "install failed")
    doc = subprocess.run([r.bash, str(d / ".uak/bin/doctor")], capture_output=True, text=True, errors="replace",
                         env=r.env, cwd=d, timeout=120, stdin=subprocess.DEVNULL)
    expect("Mode: solo" in doc.stdout and "lacks Mode" not in doc.stdout,
           "doctor rejects solo:\n" + (doc.stdout + doc.stderr)[-800:])
    st = subprocess.run([r.bash, str(d / ".uak/bin/start")], capture_output=True, text=True, errors="replace",
                        env=r.env, cwd=d, timeout=120, stdin=subprocess.DEVNULL)
    expect("kit installed (solo" in st.stdout, "start rejects solo:\n" + (st.stdout + st.stderr)[-800:])
    return {"doctor": "Mode: solo", "start": "kit installed (solo"}


def lint_freeze_rule_covers_solo(r):
    """lint required Freeze-Epoch only for Mode sprint*: a solo project could sprint to the deadline unfrozen."""
    inst, repo, run = installer(r)
    skipped = skip_unless_installer(r, inst)
    if skipped:
        return skipped
    d = repo("lint")
    expect(run("--mode", "solo", "--harness", "claude,codex", d).returncode == 0, "install failed")
    lint = subprocess.run([r.bash, str(d / ".uak/bin/uak"), "lint"], capture_output=True, text=True, errors="replace",
                          env=r.env, cwd=d, timeout=120, stdin=subprocess.DEVNULL)
    out = lint.stdout + lint.stderr
    expect("Freeze-Epoch" in out and "solo" in out,
           "lint does not hold solo to the freeze rule:\n" + out[-800:])
    return {"lint": "freeze required for solo"}


def solo_files_carry_the_mode(r):
    """The kit ships modes/solo.md, templates/PROJECT.solo.md, settings.solo.json and codex.solo.toml."""
    pkg = r.package / ".uak"
    mode_md = (pkg / "modes/solo.md")
    expect(mode_md.is_file(), "kit/.uak/modes/solo.md missing")
    text = mode_md.read_text(encoding="utf-8")
    expect("T-2h" in text or "T−2" in text, "solo.md: the human owns submission from T-2h, not T-8h")
    expect("sprint.md" in text, "solo.md says which sprint rules it keeps")
    expect("claims" in text and "review" in text.lower(), "solo.md documents claims review between agent identities")
    project = (pkg / "templates/PROJECT.solo.md").read_text(encoding="utf-8")
    expect("Mode: solo" in project and "Review-Mode: claims" in project, "PROJECT.solo.md declares solo + claims review")
    expect("T−2" in project or "T-2" in project, "PROJECT.solo.md: submission owner starts at T-2h")
    expect((pkg / "settings/settings.solo.json").is_file(), "settings.solo.json missing")
    json.loads((pkg / "settings/settings.solo.json").read_text(encoding="utf-8"))
    expect((pkg / "settings/codex.solo.toml").is_file(), "codex.solo.toml missing")
    return {"files": "mode, template, settings, codex"}


def deadline_warning_covers_solo(r):
    """design_metrics.deadline_warning fired only for Mode sprint: a solo design round could land after the freeze."""
    lib = r.package / ".uak/bin/lib"
    sys.path.insert(0, str(lib))
    import design_metrics as dm
    with tempfile.TemporaryDirectory(prefix="uak-solo-dm-") as tmp:
        d = Path(tmp)
        (d / ".uak").mkdir()
        freeze_soon = T0 + 20 * 60
        (d / ".uak/PROJECT.md").write_text("Mode: solo\nFreeze-Epoch: %d\n" % freeze_soon, encoding="utf-8")
        w = dm.deadline_warning(d, 35, now_epoch=T0)
        expect(w and "35 min" in w and "20 min left" in w, "solo gets the sprint freeze warning: %s" % w)
        expect(dm.deadline_warning(d, 35, now_epoch=freeze_soon + 60).startswith("WARNING: the freeze"),
               "after the freeze it still warns")
        (d / ".uak/PROJECT.md").write_text("Mode: marathon\nFreeze-Epoch: %d\n" % freeze_soon, encoding="utf-8")
        expect(dm.deadline_warning(d, 35, now_epoch=T0) is None, "marathon still has no deadline warning")
    return {"warning": "solo warns like sprint"}


def clock_scales_to_solo_events(r):
    """Solo events run 6 to 12 hours: clock already scales by percentage; lock the range in."""
    clock = r.package / ".uak/bin/clock"
    out = subprocess.run([r.bash, str(clock), "2027-03-01 09:00", "2027-03-01 17:00", "UTC"],
                         capture_output=True, text=True, errors="replace", env=r.env, timeout=30,
                         stdin=subprocess.DEVNULL)
    expect(out.returncode == 0, "clock failed: " + out.stderr)
    expect("CLOCK 8h00m event" in out.stdout, "an 8 h solo event: " + out.stdout)
    expect("freeze" in out.stdout and "submit" in out.stdout, "freeze and submit are printed")
    out12 = subprocess.run([r.bash, str(clock), "2027-03-01 09:00", "2027-03-01 21:00", "UTC"],
                           capture_output=True, text=True, errors="replace", env=r.env, timeout=30,
                           stdin=subprocess.DEVNULL)
    expect("CLOCK 12h00m event" in out12.stdout, "a 12 h solo event: " + out12.stdout)
    return {"clock": "8h and 12h events scale"}


TESTS = [install_accepts_solo_mode, doctor_and_start_accept_solo, lint_freeze_rule_covers_solo,
         solo_files_carry_the_mode, deadline_warning_covers_solo, clock_scales_to_solo_events]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--case", action="append")
    args = parser.parse_args()
    tests = [t for t in TESTS if not args.case or t.__name__ in args.case]
    results = []
    with tempfile.TemporaryDirectory(prefix="uak-solo-") as tmp:
        runner = Runner(args.package.resolve(), Path(tmp), resolve_binary("bash"), resolve_binary("git"))
        for test in tests:
            started = time.monotonic()
            try:
                test(runner)
                results.append((test.__name__, True, "%.2fs" % (time.monotonic() - started)))
            except Exception as exc:  # noqa: BLE001
                results.append((test.__name__, False, str(exc)[:1500]))
    for name, ok, info in results:
        print(("PASS " if ok else "FAIL ") + name + " (" + info + ")")
    passed = sum(1 for _, ok, _ in results if ok)
    print("SOLO_MODE_RESULT %s passed=%d failed=%d" % ("PASS" if passed == len(results) else "FAIL", passed, len(results) - passed))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
