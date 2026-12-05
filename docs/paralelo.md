# Trabajo en paralelo

Reparto de archivos entre sesiones para la semana de la entrega. Postulación el 10 de diciembre y entrega el 12, a las 23:59 de CDMX. Depende de `roadmap.md`, `recargas.md` y `guardrails.md`.

## Reglas

Las de `AGENTS.md`. Además:

- Cada archivo tiene un solo dueño por ola. Lo que no aparece en la tabla no se toca en esa ola.
- Si una sesión necesita cambiar un archivo ajeno, se lo pide al dueño con el archivo, el cambio y el porqué.
- Los commits se serializan entre sesiones del mismo clon. Si aparece `index.lock`, no se borra: se confirma que la otra sesión está quieta.

## Ola 1: en paralelo

| Sesión | Rama | Archivos propios |
| --- | --- | --- |
| A. Despliegue y arreglos del piloto | `chore/deploy-script` | `scripts/` (nuevo), sección Despliegue del `README.md`, `chicharra/agente.py`, `chicharra/server.py`, `chicharra/registro.py` y sus tests |
| B. Recargas, módulo puro | `feature/recargas` | `chicharra/recargas.py` y `chicharra/agregador.py` (nuevos), `tests/test_recargas.py`, `docs/recargas.md` |
| C. Entrega | `docs/entrega` | `docs/descripcion.md`, `docs/pruebas.md`, `docs/componentes.md`, `docs/video.md` (nuevo) |
| Revisión e integración | `chore/reglas-agentes` | `AGENTS.md`, `.github/`, `.gitleaksignore`, `docs/paralelo.md`, `docs/roadmap.md` |

### A. Despliegue y arreglos del piloto

1. `scripts/deploy.sh`: el paso del README como script. Se niega si `main` local no es igual a `origin/main` o hay cambios sin commit. Al final pide `/health` y sale con error si no responde `{"ok": true}`.
2. `--dry-run` imprime cada paso sin conectarse.
3. Los arreglos que salgan de probar en el celular y en el puesto entran aquí, con su test. Esta sesión es la única que toca `agente.py`, `server.py` y `registro.py` en la ola 1.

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

## Ola 2: integración, serializada

Entra cuando B está en `main` y A suelta `agente.py`, `server.py` y `registro.py`.

1. B conecta recargas al bot: el dictado "recarga 100 Telcel 55…", el código del dueño, el QR de canasta y la recarga solo con el webhook de pago confirmado.
2. La libreta apunta la recarga como venta de tipo recarga. `libreta.py` pasa a B en esta ola.
3. Detrás de una variable de entorno apagada por omisión, porque falta la respuesta de pey sobre cobrar por un servicio de terceros.

## Si falta tiempo, se recorta en este orden

1. Ola 2 completa: recargas se queda como módulo.
2. `--dry-run` del script de despliegue.
3. Nada de C: la entrega no se recorta.
