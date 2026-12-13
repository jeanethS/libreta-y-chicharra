# PROJECT · Hackatón México de pey (solo mode)

> uak reads the flat fields of the last block from the remote `main`, so a stale worktree can never change permissions.
> Una persona dirige y varias identidades de agente construyen y se revisan entre sí en claims (`.uak/modes/solo.md`).

## Event
| Field | Value |
|---|---|
| Event / challenge | Hackatón México de pey, tema libre con cobro CoDi por el API de pey · https://hackatonmexico.com/ |
| Start | 2026-11-14 00:00 America/Mexico_City |
| Official deadline | 2026-12-15, hora por confirmar · resultados 2026-12-19 · [Premios de pey](https://pey.build/prizes) |
| Freeze | 2026-12-14 18:00 America/Mexico_City · para el reloj usamos el inicio del 15 como límite conservador |
| Clean rehearsal / plan B | 2026-12-14 22:00 |
| Internal submission | 2026-12-14 23:00 |
| Human | Gio · el repo es de Jeaneth (`jeanethS`), que también mergea. Postulación y entrega las hace una persona |
| Agents | Una identidad `UAK_AGENT` por sesión, ver `docs/paralelo.md`. Se revisan entre sí, nunca al autor |
| Machines | Mac de Gio · el bot local usa 8787; cada worktree tiene su puerto |

## Official rubric (weights sum to 100)
De `docs/producto.md`, sección Reglas del hackatón.

| ID | Criterion | Weight | Evidence in the demo |
|---|---|---:|---|
| C1 | Uso de CoDi y del API de pey | 30 | QR y push en producción, cada estatus del webhook, cobros reales en el video |
| C2 | Impacto y relevancia | 25 | Piloto en tianguis con pagos contados y testimonios |
| C3 | Ejecución técnica | 15 | Firmas HMAC, código de confirmación, estado incierto, interruptor general |
| C4 | Experiencia y diseño | 15 | La bocina y el chat por voz |
| C5 | Originalidad | 15 | Punto de cobro sin app ni terminal, sobre WhatsApp |

## Event rules
| Topic | Confirmed rule | Source |
|---|---|---|
| AI use / prior code | Se declaran componentes previos y de terceros: Varísimo, pey, Meta o Kapso, OpenRouter (`docs/componentes.md`) | https://hackatonmexico.com/ |
| Data and licenses | Solo se cobra a favor del titular de las credenciales. Sin reventa del API | `docs/producto.md` |
| Format and video limits | Descripción 500 palabras, instrucciones 1000, video de 3 min con un cobro CoDi completo, demo pública | `docs/producto.md` |
| Descalificación | El proyecto debe funcionar en producción. El nombre no puede sugerir que es oficial de pey o de Banxico. TODO: causas literales que la página no dice | `docs/producto.md` |

## Plan B
- Video de todo el flujo con cobros reales. Si falla la red o pey en el demo, se usa el video.

## Reglas de este repo
- Bot de WhatsApp que cobra con CoDi por pey. Python 3.12, solo stdlib. Tests: `PYTHONPATH=. python3 -m unittest discover -s tests`.
- La spec manda: `docs/producto.md`, `docs/roadmap.md`, `docs/recargas.md`. Dinero y seguridad: `docs/guardrails.md`. Solo se llaman endpoints de pey que estén en `docs/pey-api.md`.
- Ningún cobro sale sin el código del dueño. `PEY_MAX_AMOUNT` es el tope y un texto o un test no lo sube. Un timeout con pey queda `incierta` y no se reintenta.
- Los cobros reales y la entrada al VPS los hace una persona. Merge a `main` no despliega.
- `chicharra/agente.py`, `chicharra/server.py` y `chicharra/registro.py` tienen un solo dueño por ola (`.uak/OWNERS.md`).
- No van en git: `.env`, CLABEs, teléfonos reales, tickets de personas, secretos, `data/`. CI corre gitleaks; un falso positivo va a `.gitleaksignore` con su huella.

## Executable config
A human sets `yes`. A missing field means `no`.

```text
Mode: solo
Backlog-Proposed-Epoch: 0
Backlog-Approved: no
Autonomy: yes
Auto-Merge: no
Review-Mode: claims
Plan-Channel: claims
Freeze-Epoch: 1797292800
Lease-Seconds: 2700
Review-Lease-Seconds: 14400
Events-Per-Session: 100
Checkpoint-Percent: 60
Merge-Lease-Seconds: 1800
Merge-Wait-Seconds: 180
Merge-Adopt-Seconds: 300
Max-Parallel-Subagents: 4
Opus-Subagents-Per-Session: 2
Pace: auto
Subagent-Hard-Cap: 6
Strong-Hard-Cap: 3
Subagents-Per-Session: 40
Subagents-Per-Machine: 8
Subagent-Burst-Per-Minute: 6
Max-Worktree-Agents: 6
Blackbox: on
Additive-Paths: -
Test-First: yes
```
