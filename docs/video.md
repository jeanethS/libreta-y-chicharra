# Guion para grabar Libreta y Chicharra

Duración prevista de 2 minutos y 45 segundos. Una persona enseña el puesto y narra. Otra prueba el chat en su celular. Pueden grabar las dos partes por separado.

## La última pulsera en WhatsApp

Deja el rótulo «Ensayo sin cobros» a la vista. Muestra solo la conversación con Chicharra, sin notificaciones ni números. Si alguien más va a aparecer en el video, pídele permiso antes de grabar.

| Tiempo | Qué se ve | Qué decimos |
| --- | --- | --- |
| 0:00 a 0:15 | Una pulsera en la mesa. | «Me queda una sola pulsera y dos personas me pusieron “mío”. Ana fue la primera, pero ya no me contestó. Ahora a quién le toca?» |
| 0:15 a 0:35 | Muestra la tarjeta en la compu. Desde el celular escanea el QR, manda `Quiero probar Chicharra` y elige `2`. | «Mi hermana y yo hicimos Chicharra para llevar los apartados por WhatsApp. Vamos a probarlo con una pulsera de ejemplo.» |
| 0:35 a 0:50 | Se ven Ana y Luz. Envía `PASAR` y espera a que cambie el turno. | «Aquí veo que sigue Luz. Le paso la pulsera y ya queda a su nombre.» |
| 0:50 a 1:05 | Manda `SIMULAR` y después `RESUMEN`. Deja el corte en pantalla. | «Si Luz me pagara, así se vería la venta en el corte. Estos 80 pesos son de ejemplo.» |

## Un cobro distinto, con CoDi

Antes de esta toma, comprueba que el servidor clásico tenga una clave de pey exclusiva del proyecto, un receptor activo con el alias correcto y un webhook firmado que reciba sus avisos. El ensayo de WhatsApp está aislado de pey. El QR que abre el chat nunca sirve para pagar.

La titular activa el sonido en [la bocina](../README.md#bocina) y abre la [calculadora](../README.md#calculadora-y-mantenimiento). Revisa el corte inicial. Acuerden con quien paga el importe y el destino. Incluso con la cuenta de prueba de pey se mueve dinero real y el pago no se devuelve. No soliciten este pago a quienes prueben el chat en el bazar.

| Tiempo | Qué se ve | Qué decimos |
| --- | --- | --- |
| 1:05 a 1:30 | Rótulo «Cobro real de $0.01 MXN». La titular captura el importe en la calculadora y verifica el destino. Pausa la grabación mientras confirma con su código. | «Ahora sí vamos a hacer un cobro aparte, de un centavo. Yo reviso a qué cuenta va y lo autorizo.» |
| 1:30 a 2:05 | Muestra la generación del QR CoDi y el estado pendiente. Quien aceptó la prueba escanea el QR original y paga desde su banco, fuera de cámara. Cubre el QR en la copia que vas a publicar. | «Ya salió el QR. Todavía no entregaría la pieza porque falta la confirmación.» |
| 2:05 a 2:25 | Graba la reacción de la bocina sin hablar encima. Conserva el aviso solo si corresponde al cobro de esta toma. | Cuando se confirme, «Ahí sonó. Ya le llegó al puesto el aviso de pago.» |
| 2:25 a 2:45 | Abre el corte del puesto y compara con el inicio. Muestra el cambio de un centavo una sola vez. | «Aquí quedó el centavo que acabamos de cobrar. Ya puedo entregar.» |

Recorta las esperas. Mantén fuera del video la pantalla del banco, saldos, códigos, teléfonos y enlaces privados. Si el cobro queda incierto, revisa su estado en pey antes de seguir. No emitas otro cobro para repetir la toma.

Si falta la confirmación, guarda el primer clip como ensayo. Las [reglas del hackatón](https://hackatonmexico.com/reglas) piden ver el cobro generado por el proyecto y cómo reacciona al resultado en un video de hasta tres minutos. El clip del chat por sí solo queda incompleto.

## Recorrido alternativo del bazar

Si cuentan con el canal privado del bazar y WooCommerce configurados, pueden sustituir el ensayo de la pulsera por la [prueba de la última pieza](pruebas.md). Conserven la distinción entre los importes del catálogo y el cobro humano de un centavo.

| Tiempo | Toma y diálogo | Rótulo |
| --- | --- | --- |
| 0:00 a 0:20 | Muestra la publicación de ejemplo. «Aquí varias pusieron mío en la misma foto. Vamos a ver qué le toca a cada una.» | Ejemplo ficticio |
| 0:20 a 0:50 | En el chat privado usa `catálogo`, `precio F1 verde $45` y `publicar`. Oculta el código. «Antes de publicar puedo corregir el precio.» | Bazar en vivo |
| 0:50 a 1:25 | Prepara el lote con `apartados`, revisa la vista previa y confirma en privado. «Ana lleva dos piezas. Sofía, una. Laura se queda en la fila.» | Bazar en vivo |
| 1:25 a 1:45 | Muestra el catálogo público. «Aquí ya se ve qué piezas están apartadas. Los nombres se quedan en el chat.» | Bazar en vivo |
| 1:45 a 2:05 | Cierra la bolsita de Ana y muestra el pedido en WooCommerce. «Esta bolsa pasa del límite de un centavo, por eso no salió un QR.» | Bazar en vivo |
| 2:05 a 2:40 | Sigue la [prueba de cobro humano](pruebas.md#cobro-humano) con otra bolsita de un centavo. Después de la autorización privada y el pago, muestra la confirmación y el cambio del pedido. | Cobro real |
| 2:40 a 3:00 | Muestra `entregas 2026-12-19` con alias de ejemplo. «El día de la entrega ya sé qué lleva cada quien.» | Bazar en vivo |

Solo usen el rótulo «Bazar en vivo» si el canal y los pedidos están funcionando. Si graban pruebas locales, identifíquenlas como simulación. No mezclen los dos servidores en la misma toma de cobro. Cada clave de pey tiene un solo webhook.
