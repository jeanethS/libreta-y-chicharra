# Trabajo en paralelo

Reparto de archivos entre sesiones para la semana de la entrega. Postulación el 10 de diciembre y entrega el 12, a las 23:59 de CDMX. Depende de `roadmap.md`, `recargas.md` y `guardrails.md`.

Cada sección es una tarea de `.uak/TASKS.md`, con sus criterios y su `Verify`. Quién la tiene se ve con `uak status`, y los dueños de archivo están en `.uak/OWNERS.md`.

## Reglas

Las de `AGENTS.md`. Además:

- Cada archivo tiene un solo dueño por ola. Lo que no aparece en la tabla no se toca en esa ola.
- Si una sesión necesita cambiar un archivo ajeno, se lo pide al dueño con el archivo, el cambio y el porqué.
- Los commits se serializan entre sesiones del mismo clon. Si aparece `index.lock`, no se borra: se confirma que la otra sesión está quieta.

## Ola 1: en paralelo

| Sesión | Rama | Archivos propios |
| --- | --- | --- |
| A. Despliegue (LYC-001) | la que crea `wt new` | `scripts/` (nuevo), `tests/test_deploy.py`, `README.md` |
| B. Recargas, módulo puro (LYC-002) | la que crea `wt new` | `chicharra/recargas.py` y `chicharra/agregador.py` (nuevos), `tests/test_recargas.py`, `docs/recargas.md` |
| C. Entrega (LYC-003) | la que crea `wt new` | `docs/descripcion.md`, `docs/pruebas.md`, `docs/componentes.md`, `docs/video.md` (nuevo) |
| Revisión e integración | fuera del backlog | `AGENTS.md`, `.uak/`, `.github/`, `.gitleaksignore`, `docs/paralelo.md`, `docs/roadmap.md` |

### A. Despliegue

1. `scripts/deploy.sh`: el paso del README como script. Se niega si `main` local no es igual a `origin/main` o hay cambios sin commit. Al final pide `/health` y sale con error si no responde `{"ok": true}`.
2. `--dry-run` imprime cada paso sin conectarse.

Listo cuando: `--dry-run` muestra los pasos, el script se niega con un árbol sucio y el README lo nombra. Correrlo contra el VPS lo hace una persona del equipo.

### B. Recargas, módulo puro

Recargas no entra en la entrega del 12 (`recargas.md`). Se construye detrás del módulo, sin tocar el flujo del bot.

1. `agregador.py`: cliente con interfaz fija (`saldo`, `catalogo`, `recargar(referencia, ...)`, `estado(referencia)`) y un doble para los tests. Sin agregador real hasta que se elija uno.
2. `recargas.py`: los estados de `recargas.md`, de `cotizada` a `aplicada`, `fallida` o `incierta`. Referencia única por venta. Un timeout queda `incierta` y se consulta por referencia, sin reintento. Sin saldo no cotiza. Solo guarda los últimos cuatro dígitos del número.
3. Los tests cubren los cuatro puntos de "Listo cuando" de `recargas.md` con el doble.

Listo cuando: `tests/test_recargas.py` pasa y ningún archivo fuera de la tabla cambió.

### C. Entrega

1. `descripcion.md` en menos de 500 palabras y `pruebas.md` en menos de 1000, sin afirmar que el piloto se validó.
2. `componentes.md` declara Varísimo, pey, Meta o Kapso y OpenRouter, con el modelo que se usa de verdad.
3. `video.md`: guion de 3 minutos con las escenas de `roadmap.md`, marcando qué toma necesita un cobro real.

Listo cuando: los conteos de palabras están dentro del límite y cada afirmación tiene respaldo en el repo o queda marcada como pendiente.

Los arreglos que salgan de probar en el celular y en el puesto entran como tareas nuevas `Type: bug`, cada una con su test. Si tocan `agente.py`, `server.py`, `registro.py` o `libreta.py`, se avisa al dueño con `uak msg LYC-004 --kind request`.

## Ola 2: integración, serializada (LYC-004)

Entra cuando LYC-002 está INTEGRATED.

1. B conecta recargas al bot: el dictado "recarga 100 Telcel 55…", el código del dueño, el QR de canasta y la recarga solo con el webhook de pago confirmado.
2. La libreta apunta la recarga como venta de tipo recarga.
3. Detrás de una variable de entorno apagada por omisión, porque falta la respuesta de pey sobre cobrar por un servicio de terceros.

## Si falta tiempo, se recorta en este orden

1. Ola 2 completa: recargas se queda como módulo.
2. `--dry-run` del script de despliegue.
3. Nada de C: la entrega no se recorta.
