# Cómo probar Libreta y Chicharra

Hay dos rutas. El **bazar** corre en AWS y usa un catálogo de WooCommerce. La **clásica** es el bot del puesto. Hoy no está desplegada: la VPS se retiró y en Pop!_OS solo corre el [ensayo de WhatsApp sin cobros](ensayo-kapso.md). Cada paso se marca como simulación, ensayo operado, cobro humano o bloqueado.

## Simulación local

Sin credenciales, sin despliegue y sin dinero. Desde la raíz, con Python 3.12, Node 22 y uv:

```sh
PYTHONPATH=. uv run --no-project --python 3.12 python -m unittest discover -s tests
(cd infra && npm ci --ignore-scripts && npm run synth)
PYTHONPATH=. uv run --no-project --python 3.12 --with 'moto[dynamodb,sqs]==5.1.17' python -m unittest infra.test_bazar infra.test_flujo
```

WhatsApp, pey y WooCommerce se sustituyen. En `infra/test_flujo.py`:

- `test_venta`: catálogo, lote, bolsita, autorización, un solo QR y un solo pago conciliado.
- `test_incierta`: un timeout al emitir no genera un segundo QR.
- `test_woo_reintenta_solo_pago`: si Woo falla después del pago, se reintenta la sincronización y no el cobro.
- `test_tope_y_vencimiento` y `test_pago_tardio`: tope alterado, código vencido y pago fuera de tiempo.

## Ensayo operado del bazar, sin dinero

Lo hace una persona con los stacks `Bazar` y `ChicharraWp` desplegados y el secreto de [infra/README.md](../infra/README.md), con `habilitar_qr` en `false`. Solo datos ficticios. Las rutas son `CatalogoUrl`, `WhatsappUrl` y `PeyUrl`.

Usa un número de prueba exclusivo para Bazar. Conserva el webhook del bot clásico y no cambies de proveedor si quedan mensajes en cola, códigos, bolsas o pagos pendientes. Con Kapso, verifica que la agrupación esté desactivada. Envía «qué queda» desde la titular y comprueba que llega una sola respuesta por ese mismo canal antes de crear piezas.

Envía cada bloque como un mensaje privado desde el número de la titular. Usa los códigos y la referencia que devuelva el bot.

```text
catálogo
F1 morado $50
F1 verde $40
F2 collar $80

precio F1 verde $45

publicar <código>

apartados
F1 morado $50: Ana > Laura
F1 verde $45: Sofía
F2 collar $80: Ana

confirmar <código>

cerrar <referencia de Ana>

cerrar <referencia de Sofía>
```

Resultado esperado: Ana $130, Sofía $45 y Laura en fila por el morado. Al cerrar cada bolsita responde `Pedido guardado. QR bloqueado por tope o configuración.`, que es lo correcto. El catálogo muestra las tres piezas apartadas. Después prueba `entrega <referencia> 2026-12-19 Plaza Norte` y `entregas 2026-12-19`.

Cuidados:

- Los códigos vencen en 2 minutos.
- Solo entran 10 mensajes por minuto. El resto se descarta sin aviso.
- El precio del lote debe ser igual al publicado.
- Llena todo el secreto antes de empezar y entre ensayo y cobro cambia solo `habilitar_qr`. Cambiar otros datos de la tienda deja huérfanas las bolsitas y puede frenar la cola.
- Para repetir el ensayo usa otros números de foto, por ejemplo F3 y F4.
- Esta ruta solo lee texto. No lee fotos, pies de foto, audios ni grupos. Las imágenes entran como URL, según [infra/README.md](../infra/README.md).

Si Woo no responde al cerrar, el bot no contesta. La cola procesa un mensaje a la vez y lo intenta hasta tres veces con 9 minutos entre intentos, así que los mensajes siguientes esperan. Provocar esa caída en el despliegue es opcional y lo decide quien opera.

### Medición

| Dato | Simulación local | Ensayo operado |
| --- | --- | --- |
| Mensajes para dejar las dos bolsitas cerradas (2 fotos, 3 piezas, 4 solicitudes) | 7 | pendiente |
| Correcciones | 1 (precio del verde) | pendiente |
| Tiempo desde `catálogo` hasta el segundo `cerrar` | no medido | pendiente |

## Cobro humano

Solo una persona autorizada, con cuenta verificada, `habilitar_qr` en `true` y `PEY_MAX_AMOUNT` en `0.01`. El total de la bolsita debe ser un centavo, así que se usa una pieza aparte. El dinero no se devuelve.

```text
catálogo
F9 sticker $0.01

publicar <código>

apartados
F9 sticker $0.01: Eva

confirmar <código>

cerrar <referencia>

autorizar <código>
```

Paga desde el banco antes de 10 minutos. Espera `Pagada la bolsa … por $0.01 MXN.`, la pieza vendida en el catálogo y el pedido pagado en Woo. Ante `Emisión incierta` o `Pago sin conciliar`, revisa pey y no vuelvas a emitir. Conserva fecha, `transactionId` y estado sin datos personales.

## Bloqueos

| Falta | Impide | Quién lo resuelve |
| --- | --- | --- |
| Comprobar que los stacks estén desplegados. La demo de WordPress termina el 19 de diciembre | Ensayo operado y cobro | Persona del equipo |
| Un número exclusivo de Meta o Kapso conectado a `WhatsappUrl` | Ensayo operado y cobro | Persona del equipo |
| Decidir a dónde apunta el webhook de pey. Hay uno por llave: moverlo a `PeyUrl` deja sin aviso a la ruta clásica | Cobro en el bazar | Equipo |
| Cuenta de pey, llave y secreto completo | Cobro | Persona del equipo |

La hora de cierre y la elegibilidad siguen pendientes. Ver [paralelo.md](paralelo.md).

## Ruta clásica del puesto

El operador prepara la instancia con HTTPS, cuenta activa y secretos, y comparte por canal privado la URL, el acceso de WhatsApp, `MENSAJE_TOKEN` y `BOCINA_TOKEN`.

1. Abre `/bocina#token=<BOCINA_TOKEN>`, activa el audio y deja el celular despierto.
2. Escribe `atiende Ana` y `apunta 50 en efectivo`, confirma con el código y consulta `corte`.
3. `borra el último` quita solo efectivo.
4. Cobro humano: en `/calculadora#token=<MENSAJE_TOKEN>` captura `0.01` y confirma solo con autorización. También valen `cartón Prueba $0.01` y `link 0.01`, cada uno con su código.
5. Comprueba que el pago suene y aparezca una vez en el corte. Con autorización aparte, repite con `cobra 0.01 al <número consentido>`. Un segundo pago al QR de canasta debe advertirse y quedar fuera de ventas.
6. Desconecta y reconecta la bocina: avisa la pérdida y no repite anuncios.
7. Ante `inciertos`, revisa pey antes de `resolver <id>`. Usa `como fallida` solo si no se creó el cobro. `creada` exige el id de pey y no significa pagada. No repitas el cobro.
8. Abre una copia del respaldo SQLite de `respaldos` y compara.

Registra por separado resultados reales, errores y pasos no ejecutados.
