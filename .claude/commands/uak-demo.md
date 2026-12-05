---
model: sonnet
description: (sprint, solo) Use in the last hours of an event: freeze, clean rehearsal, plan-B video and the submission checklist.
---
Only when `Mode: sprint` or `Mode: solo`. Read `.uak/modes/<mode>.md` §Submission and the §Plan B section of `.uak/PROJECT.md`.
For solo the pitch is 2 minutes, not 3 — the script in step 4 is already timed for it.
1. `bash .uak/bin/uak digest`: list what is pending in REVIEW or BLOCKED, and propose to the human what to merge and what to cut (P0 first).
2. Clean clone: `git clone <origin> /tmp/uak-clean && cd /tmp/uak-clean && <README setup> && bash .uak/bin/smoke`. Record the result.
3. Walk the demo up to the wow with `webapp-testing`, reduced motion and 1280×720, and give a one-line verdict. Then walk it again with an input that is NOT in the fixtures (a judge will): if the result is the recorded one without saying so, that is a P0. Then the human walks it, timed. Every failure becomes a P0 task with `Freeze-Allowed: yes`.
4. Pitch script: solo gets 2 minutes — run `bash .uak/bin/uak demopack` to scaffold `docs/demo/` (video script timed to the rubric, judges README, submission checklist with one item per Descalificación cause); sprint keeps the classic 3 min or less: problem (20 s) → live demo to the wow (90 s or less) → how it works (40 s) → impact (30 s). Map each part to a rubric criterion.
5. Remind the human to record the videos (you can't) and to check the duration limits.
6. Tick the checklist with evidence, then `bash .uak/bin/uak demopack --check`: it fails on unticked items, TODOs left in the judges README and a repo name carrying a sponsor token (the real disqualifier). Fix what it names.
7. Only the human submits — never an agent, never a form. You prepare links and texts.
