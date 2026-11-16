# Cómo probar Libreta y Chicharra

## Verificación local sin mover dinero

Desde el repo, con Python 3.12:

```sh
PYTHONPATH=. python3 -m unittest discover -s tests -v
```

La suite sustituye los servicios externos. No necesita credenciales ni hace cobros reales.

## Prueba operada del despliegue

El operador prepara una instancia exclusiva del puesto con HTTPS, cuenta activa y secretos configurados. Comparte por un canal privado la URL, el acceso de WhatsApp autorizado, `MENSAJE_TOKEN` y `BOCINA_TOKEN`. No se publican credenciales en el repo. Sin esos datos este recorrido queda pendiente.

1. Abre `/bocina#token=<BOCINA_TOKEN>` y activa la bocina. Si el navegador niega mantener la pantalla encendida, deja el celular despierto manualmente. Prueba audio y conexión antes de cobrar.
2. Desde el WhatsApp del dueño escribe `atiende Ana`.
3. Escribe `apunta 50 en efectivo`. Revisa el importe y responde `confirmar <código>`. Consulta `corte`, `esta semana`, `medidor del mes` y `métricas`.
4. Escribe `borra el último`, revisa el apunte y confirma. Los pagos digitales deben permanecer.
5. Abre `/calculadora#token=<MENSAJE_TOKEN>`. Introduce `0.01`, revisa el borrador y confirma únicamente si el operador autorizó el pago real. Comparte el QR cuando pey proporcione su imagen. El pago mueve dinero real y no se devuelve.
6. Para las otras modalidades, el operador repite el recorrido con `cartón Prueba $0.01`, `cobra 0.01 al <número consentido>` y `link 0.01`. Cada una requiere su propio código. Paga desde el banco o checkout y compara el registro con pey.
7. Comprueba que cada pago se anuncie y aparezca una vez en el corte. Conserva evidencia de `transactionId`, fecha y estado sin publicar datos personales. Un segundo pago al mismo QR de canasta debe advertirse y quedar fuera de ventas.
8. Desconecta la bocina, observa el aviso, reconecta y verifica recuperación sin repetir anuncios. Repite con modo discreto.
9. Consulta `inciertos` si hubo un timeout. Después de revisar pey, usa `resolver <id> como fallida` solo si no se creó el cobro. `creada` exige un id de pey asociado; no significa pagada. No repitas el cobro incierto.
10. Verifica el respaldo SQLite en la carpeta `respaldos` junto al registro, abre una copia y compara pagos y efectivo. Conserva el original durante esta comprobación.

El operador registra por separado resultados reales, errores y pasos no ejecutados. Las pruebas locales no sustituyen este recorrido.
