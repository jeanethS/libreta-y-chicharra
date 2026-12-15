# Guion del video: 3 minutos

Estado: sin grabar. No hay cobros reales ni piloto validados en la evidencia actual. Los pasos y bloqueos están en [pruebas.md](pruebas.md).

Cada toma lleva su etiqueta en pantalla:

- **Simulación:** pruebas locales. Nada se presenta como pago real.
- **Operado:** bazar desplegado, sin dinero. Bloqueado mientras no estén los stacks y el número de prueba de Meta o Kapso.
- **Cobro humano:** una persona paga un centavo. Bloqueado además por cuenta y webhook de pey.

Usa solo alias ficticios. Tapa teléfonos, códigos y datos bancarios.

## Guion del bazar

| Tiempo | Imagen y acción | Voz | Etiqueta |
| --- | --- | --- | --- |
| 0:00–0:20 | Publicación de un bazar con varios «mío» | «En un bazar por publicaciones, la vendedora junta a mano quién dijo mío primero y cuánto debe cada quien.» | Ejemplo ficticio |
| 0:20–0:50 | WhatsApp privado: `catálogo`, `precio F1 verde $45`, `publicar` | «Escribe sus piezas y precios. Corrige uno y publica con un código.» | Operado |
| 0:50–1:25 | Lote `apartados`, vista previa y `confirmar` | «Pega el orden de cada pieza. Ana lleva dos, Sofía una y Laura queda en fila. Nada se aparta hasta que la vendedora confirma.» | Operado |
| 1:25–1:45 | Catálogo de WordPress con las piezas apartadas | «La tienda muestra lo que ya está apartado, sin nombres de clientas.» | Operado |
| 1:45–2:05 | `cerrar` la bolsita de Ana: pedido en Woo y QR bloqueado por tope | «Cada bolsita es un pedido. En este piloto el cobro está limitado a un centavo, así que aquí no sale QR.» | Operado |
| 2:05–2:40 | Otra bolsita de $0.01: `autorizar`, pago desde el banco, aviso y pieza vendida | «La dueña autoriza el cobro. La clienta paga con CoDi y el pedido queda pagado una sola vez.» | Cobro humano |
| 2:40–3:00 | `entregas 2026-12-19` | «El día de entrega sabe qué dar, a quién y dónde.» | Operado |

## Si algo está bloqueado

- Sin despliegue: las tomas «Operado» se graban como **Simulación**, con la terminal corriendo `infra.test_flujo`, que solo imprime puntos y OK. Encima van como subtítulos las respuestas copiadas de [pruebas.md](pruebas.md). No se muestra un WhatsApp armado como si fuera real.
- Sin cobro: la toma de 2:05 muestra `test_venta` con el rótulo «Simulación: no se movió dinero» y la voz dice «en la prueba local, el pago se concilia una sola vez».

## Respaldo: ruta clásica del puesto

Si el bazar no se puede mostrar, usar estas tomas, con los mismos 3 minutos.

| Tiempo | Toma | Etiqueta |
| --- | --- | --- |
| 0:00–0:50 | El dueño pide un cartón por WhatsApp, confirma y una clienta paga desde su banco | Cobro humano |
| 0:50–1:35 | La bocina anuncia el pago. Un QR falso, sin pagarlo, no suena. Si no suena, se revisa pey antes de entregar | Cobro humano y demostración |
| 1:35–2:30 | `corte` con totales por cartón y efectivo | Operado |
| 2:30–3:00 | Guía para activar CoDi. El pedido repartido solo entra con autorización escrita de pey | Operado |
