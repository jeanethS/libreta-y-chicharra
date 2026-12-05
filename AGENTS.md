# Agentes en este repo

Bot de WhatsApp que cobra con CoDi por pey. Python 3.12, solo stdlib. Lo que el bot hace y por qué está en `docs/producto.md` y `docs/roadmap.md`. Las reglas de dinero y seguridad están en `docs/guardrails.md`. Los campos de pey que sí usamos están en `docs/pey-api.md`: si un endpoint no está ahí, no se llama.

## Trabajo en paralelo

- Una sesión, un worktree, una rama. Nunca se trabaja en la carpeta de otra sesión ni se cambia de rama ahí. El checkout principal se queda en `main` solo para pull.
- La unidad de exclusividad es el archivo. Quién es dueño de qué archivo en cada ola está en `docs/paralelo.md`. Para tocar un archivo ajeno se le pide al dueño o se espera a la siguiente ola.
- `chicharra/agente.py`, `chicharra/server.py` y `chicharra/registro.py` los importa casi todo. Tienen un solo dueño por ola.
- Cada cambio entra por PR a `main`, de menos de 400 líneas, con rebase and merge. Se empuja la rama después de cada commit.
- Test primero: el test falla, luego se arregla. Todo bug arreglado deja su test.

## Dinero

- Ningún cobro sale sin el código de confirmación del dueño. El agente del bot nunca genera cobros solo.
- `PEY_MAX_AMOUNT` es el tope. Un texto o un test no sube el tope.
- Un timeout con pey deja la operación `incierta` y no se reintenta. pey no revierte pagos.
- No se hacen cobros reales desde una sesión de agente. Los hace una persona del equipo.

## Comandos

```bash
PYTHONPATH=. python3 -m unittest discover -s tests
PYTHONPATH=. python3 -m chicharra
```

## Despliegue

Merge a `main` no despliega. El paso a mano está en el README. Un agente no entra al VPS ni corre `sync-env.sh` sin que una persona del equipo lo pida para ese cambio.

## No va en git

`.env`, CLABEs, teléfonos reales, tickets de personas, secretos de webhook, `data/` y `avances/`. CI corre gitleaks antes de los tests; un falso positivo va a `.gitleaksignore` con su huella, nunca se apaga el paso.
