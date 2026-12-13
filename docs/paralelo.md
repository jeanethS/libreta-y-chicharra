# Trabajo en paralelo

El 15 de diciembre de 2026 congelamos los cambios y vence la entrega. La hora de cierre sigue por confirmar. El [calendario de pey](https://pey.build/) anuncia los resultados para el 19.

El 14 de diciembre mantenemos el ensayo de las 22:00 y la meta de envío a las 23:00, hora de CDMX. Son metas internas. Una persona del equipo envía el proyecto y guarda el comprobante.

## Fase 1. Verificación en paralelo

La prioridad es demostrar la [venta de bazar](plan-bazar.md) con datos ficticios. Cada rama parte de `main` en su propio worktree. El [roadmap](roadmap.md) conserva las brechas del piloto de tianguis.

| Frente | Rama y archivos propios | Listo cuando |
| --- | --- | --- |
| Ensayo y entrega (B6) | `chore/bazar-ensayo` en `docs/pruebas.md`, `docs/video.md` y `docs/componentes.md` | Instrucciones de menos de 1000 palabras y guion de tres minutos. Distinguen simulación, cobro autorizado y pruebas pendientes. |
| Cobro y conciliación (A5, B5) | `fix/bazar-conciliacion` en `lambdas/flujo.py` e `infra/test_flujo.py` | Un código ajeno, vencido o usado no emite QR. Un timeout queda incierto. Un reenvío no duplica el pago y un monto distinto no liquida la bolsa. |
| Catálogo y pedido (A3, A4) | `fix/bazar-woo` en `wordpress/`, `chicharra/woo.py` y `tests/test_woo.py` | Repetir la bolsa conserva un pedido. Cambiar piezas o importe provoca un rechazo. Si falla el catálogo, el stock queda por confirmar. |
| Integración (A6) | `chore/bazar-fases` en `docs/paralelo.md`, `docs/roadmap.md`, `docs/producto.md` y `docs/recargas.md` | Un solo calendario, rutas sin solapes y pruebas locales de referencia para comparar con la integración. |

Para pedir un cambio en un archivo ajeno, indicar al responsable el archivo, el cambio y el motivo por el buzón de Orca. Registrar decisiones que afecten a otras ramas en el PR correspondiente, con la prueba que las respalda. Si dos sesiones necesitan escribir en el mismo archivo, la segunda espera la integración de la primera.

## Fase 2. Integración y ensayo

1. Revisar los cambios de cada rama contra `main`. Correr `PYTHONPATH=. python3.12 -m unittest discover -s tests`, las [pruebas del bazar y síntesis CDK](../infra/README.md) y las [pruebas de Woo](../wordpress/README.md) en una instalación aislada. Marcar como pendiente lo que no se pudo ejecutar.
2. Ensayar F1 y F2 con dos fotos, tres piezas y cuatro solicitudes. Ana suma $130, Sofía $45 y Laura queda en fila. Esos importes solo ilustran el reparto. Probar el pago simulado por separado dentro del tope.
3. Repetir el evento y simular una caída de Woo. Comprobar una reserva por pieza, un pedido por bolsa y un solo pago. Medir tiempo, mensajes y correcciones. Detener el ensayo ante una doble asignación o un cobro sin autorización.

## Fase 3. Entrega y congelamiento

Antes del envío, confirmar la hora límite, el acceso a la demo, el equipo y las evidencias disponibles. Un cobro real requiere intervención de la persona titular. Mantener el tope de pey y señalar en el video qué partes se simularon. El 15 se conserva la versión entregada y su comprobante.

[Recargas](recargas.md) queda para después del hackatón. La integración con el bot depende de validar el agregador y aclarar con pey el cobro por servicios de terceros.
