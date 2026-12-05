# Solo mode · one human, several agents, a hackathon deadline

Goal: same as sprint — win the rubric with a demo people remember — with ONE human and several agent identities doing the building and the reviewing. Read `.uak/modes/sprint.md` first: every sprint rule applies unless this file changes it. `AGENTS.md` still applies.

## What changes vs sprint
| Sprint rule | Solo rule | Why |
|---|---|---|
| A team of humans + agents; review rotation across people | ONE human; review is auto-assigned on claims to an agent identity that is never the author and never shares its context | There is no second human to review. A different `UAK_AGENT` is a different session and context by construction; the author's own worktree cannot review (`guard` blocks it). |
| A human owns submission from T−8 h | The human owns submission from T−2 h | T−8 h assumed a human team that needs lead time to brief forms, roster and video. Solo, the human is the only one who can submit and every earlier hour is build time. |
| Clock scales to the event length | Clock scales to 6–12 h events (`uak clock` already works in percentages; under 6 h it prints the SHORT EVENT warning) | Solo hackathons are a day or an evening, not a week. |
| At most 2 agents per human | Agents are the whole team; the session and machine caps (`Subagent-*`, `Max-Worktree-Agents`) bound them, not a per-human count | The 2-agent cap protected humans from coordination overload; solo has no second human, and claims + OWNERS keep agents off each other's files. |

## Review in solo
1. `Review-Mode: claims` is required: GitHub never lets a PR's author approve it, and the human is the only GitHub account.
2. `done` offers the SHA to a reviewer agent (the rotation skips the author). Any eligible identity — an active claim or a registered reviewer role — may take it with `uak review ID --start`; first verdict on the SHA stands.
3. The reviewer never shares the author's context: it reviews from its own session or worktree, reads the diff and runs Verify itself. An approval from the author's identity is refused.
4. OWNERS and claims are unchanged: two agents still never edit the same file; a conflict goes through `uak msg`, not a race.

## Clock (T = official deadline, events of 6–12 h)
| When | What | Who |
|---|---|---|
| T0 | The human chose `solo` at install. `/uak-setup`: PROJECT.md (rubric, times, the one human, the agent identities) and `uak clock START DEADLINE ZONE --write`, `uak doctor` PASS. | human + agent |
| T0 | Product name and brand fixed in `IDEA.md`. Renaming after T-50% needs a human `uak decision`. | human |
| first claim (`clock`) | `/uak-plan` wave 1: contracts and mocks, walking skeleton, spikes. `uak graph --min-wave1 <agents>` passes. | planner |
| T0+1h | `/uak-design-lock`: 3 visual directions with screenshots; the human picks one; `web/DESIGN.md` and tokens frozen. | design agent + human |
| T0+2h | End-to-end walking skeleton up to the wow moment, on labeled mocks, deployed (`uak deploy --write`): judges open a URL, not a laptop. | agent + human (the host account) |
| T-50% | First plan-B video of the whole flow. Wave 2 via `uak plan`. | demo |
| T-2h | **A HUMAN owns submission**: forms, platforms, videos, repo name, roster. Agents stop feature work and support rehearsal. Never an agent low on tokens. | human |
| freeze (`clock`: 15% of the event) | `Freeze-Epoch`: only `Freeze-Allowed: yes` or `uak allow` tasks. `uak next` says FREEZE; agents review, rehearse, then stop. | all + human |
| deadline − 30 min | Submission sent and receipt saved. The human does it; no agent fills forms. | human |

## Plan
1. Sprint §Plan applies, except: there is one human, so every `UAK_HUMAN=` call uses that name, and waves are planned for the agent identities that will actually run (one session each).
2. Review capacity is the bottleneck, not build capacity: keep wave width such that every `done` finds a free reviewer agent within `Review-Offer-Seconds`.

## Speed, test-first, frontend, AI products
Sprint §Speed, §Test-first, §A stunning frontend and §AI products apply unchanged. The solo differences that matter most:
- Merge as soon as there is an `approve` and the gates are green (`Auto-Merge: yes`); the human gets a `digest`, not pings.
- Stuck for 20 min → `uak decision` with the reversible fallback, and move on; the human is not a help desk mid-event.
- The wow moment, the deployed URL and the plan-B video are P0 from wave 1: with one human there is no second pair of hands at T-2h.

## Defaults (`PROJECT.md`)
`Mode: solo` · `Autonomy: yes` · `Auto-Merge: yes` · `Review-Mode: claims` · `Plan-Channel: claims` · `Lease-Seconds: 2700` · `Review-Lease-Seconds: 14400` · `Freeze-Epoch` required (`uak lint` and `uak doctor` fail without it) · the sprint subagent caps.

## Submission checklist
Sprint's checklist applies, with these solo edits:
- [ ] Repo name checked against EVERY disqualification rule in the event page (`Descalificación`): using a sponsor's name in the repo name descalified a real entry.
- [ ] The human personally owns forms, video upload, roster and final submit from T-2h; agents never fill registration or submission forms.
- [ ] `/uak-retro` within 48 h: lessons go back into this file and the rubric math, so the next event starts smarter.
