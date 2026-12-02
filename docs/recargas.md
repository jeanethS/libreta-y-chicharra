# Venta de recargas

Spec para después del hackatón. Nada de esto está construido ni entra en la entrega del 12 de diciembre.

## Contexto

En el tianguis la gente compra recargas en la tiendita, en efectivo. Si el puesto ya cobra con CoDi, puede vender recargas igual: el cliente paga sin billetes y el puesto gana la comisión.

pey solo recibe pagos. No tiene recargas, pago de servicios ni envío de dinero (revisado en docs.pey.mx el 30 de noviembre). La recarga la hace un segundo proveedor: un agregador de tiempo aire con API. El puesto le carga un saldo y cada recarga se descuenta de ahí.

## Flujo

El bot atiende al dueño, no al cliente. El cliente le dice al dueño qué quiere y el dueño lo dicta.

1. El dueño dicta "recarga 100 Telcel 5512345678".
2. El bot revisa que el saldo con el agregador alcance. Si no, contesta que no hay saldo y no cobra.
3. El bot contesta con el paquete que corresponde, el monto y el número leído en grupos ("55 1234 5678"). Si el monto no existe para esa compañía, ofrece los paquetes más vendidos.
4. El dueño confirma con su código, igual que cualquier cobro.
5. El bot crea un QR de canasta por el monto (vence en 600 segundos) y la bocina lo muestra.
6. El cliente paga con CoDi.
7. Llega el webhook de pago confirmado. Hasta entonces no se pide la recarga.
8. El bot pide la recarga al agregador con una referencia propia.
9. Con la recarga confirmada, la bocina pregona "Recarga aplicada" y la libreta la apunta como venta de tipo recarga.

## Estados

| Estado | Qué significa | Sale a |
| --- | --- | --- |
| `cotizada` | El dueño dictó y el bot contestó, falta el código | `cobrando` o se descarta a los 10 minutos |
| `cobrando` | QR creado, esperando el pago | `pagada` o vence con el QR |
| `pagada` | pey confirmó el pago | `recargando` |
| `recargando` | Se pidió la recarga al agregador | `aplicada`, `fallida` o `incierta` |
| `aplicada` | El agregador confirmó | Final |
| `fallida` | El agregador rechazó | Devolución manual |
| `incierta` | El agregador no contestó a tiempo | Se consulta por referencia hasta saber |

Un pago que llega a `fallida` o queda `incierta` avisa al dueño por WhatsApp y suena distinto en la bocina, para que no entregue un "ya quedó" que no quedó.

## Reglas

- La recarga se pide solo con el pago confirmado por webhook, nunca con una captura.
- Si la llamada al agregador termina en timeout, no se repite. Se consulta el estado por la referencia, igual que el cobro `incierto` con pey. Un reintento a ciegas puede recargar dos veces.
- La referencia es única por venta. Un segundo webhook del mismo pago no pide otra recarga.
- El número se confirma antes de cobrar. Una recarga a un número equivocado no se recupera.
- pey no revierte pagos. Si la recarga falla, la devolución la hacen el puesto y el cliente fuera del producto. El bot lo deja dicho en el aviso: "La recarga no salió. Regrésale $100 al cliente".
- Respeta el tope por cobro (`PEY_MAX_AMOUNT`) y los límites de `guardrails.md`.
- El bot no guarda el número completo. La libreta muestra los últimos cuatro dígitos. El número completo solo viaja al agregador.

## Paquetes

- Compañías del inicio: Telcel, AT&T (incluye Unefon), Movistar y Bait.
- El catálogo sale del API del agregador y se refresca una vez al día. Los precios no se escriben a mano.
- "Más vendidos" al principio es una lista corta por compañía en un archivo de configuración. Cuando haya ventas, se ordena por lo que el puesto vende.

## Lo que pedimos al agregador

- API para recargar con una referencia nuestra, y para consultar el estado por esa referencia.
- Catálogo por compañía con montos y vigencias.
- Consulta del saldo disponible.
- Comisión por recarga y forma de cargar saldo (de preferencia SPEI o CoDi).
- Alta posible para una persona física sin local fijo.

## Qué no hace

- No vende pago de servicios (luz, agua). Si el agregador lo ofrece, va en otro spec.
- No presta saldo ni vende a crédito.
- No guarda la recarga si el cliente no pagó.

## Por verificar

- Si los términos de pey permiten que un puesto cobre por un servicio de terceros. Va en las preguntas por escrito a pey del roadmap.
- Qué agregador: comparar dos o tres por API, comisión, catálogo y requisitos de alta.
- Cuánto tarda una recarga en confirmarse, para saber cuánto espera el cliente frente al puesto.
- Si el aviso de privacidad cubre mandar el número del cliente al agregador.

## Listo cuando

- Una recarga real de cada compañía se cobra, se aplica, suena una sola vez y aparece en el corte.
- Un timeout simulado del agregador deja la venta en `incierta` y no recarga dos veces.
- Una recarga rechazada avisa al dueño con el monto a devolver.
- Sin saldo con el agregador, el bot no cobra.
