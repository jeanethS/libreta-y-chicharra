# Roadmap de Libreta y Chicharra

Para la entrega de diciembre de 2026 seguimos el [plan de bazar](plan-bazar.md) y el [reparto por fases](paralelo.md). Las fases 0 a 3 de abajo describen el plan original para el tianguis.

Este roadmap ordena las features de [producto.md](./producto.md) y de la sesión de ideas del equipo. El orden sale de la tabla "Cada feature contra la rúbrica" de ese documento, con prioridad a las ideas de Jean, que son la base del producto. Las ideas de otros entran cuando suben score y caben en el mismo flujo.

El piloto es un puesto de **precio fijo** (ropa, juguetes, "todo a $20"). Con precio fijo cada cartón tiene un solo monto y el demo es más limpio que con venta por kilo.

**Owner** es quien propuso la idea y la defiende en las decisiones. Quién la construye se define cuando el equipo se reparta: las reglas permiten hasta 5 personas por equipo y somos 12.

## El producto en una imagen

```
Cartón de precio con QR impreso ("Playeras 3 x $100")
   └─ QR de pey con monto fijo que no vence
        └─ el cliente escanea y paga en la app de su banco
              └─ webhook confirma
                    ├─ bocina: "¡Cayeron 100, marchanta! Playeras · ref 4F2A"
                    ├─ libreta: el pago queda en ese cartón; corte por cartón y por quien atendió
                    └─ concepto del cobro: nombre del puesto y su ruta de días

Canasta mixta o regateo: el dueño dicta "cobra 250", autoriza con su código y sale un QR o push
Paga por alguien: el dueño manda un link de pago y lo paga otra persona desde su casa
Entre puestos: pedido repartido
```

**Por qué es del tianguis y no de cualquier comercio:**

- **El cartón ya es la interfaz.** El tianguis anuncia precios en cartones escritos con plumón. No pedimos catálogo ni inventario: cada cartón es un producto, y la libreta sabe qué se vendió.
- **El pregón.** El aviso suena como tianguis, no como banco. Lleva monto y referencia, así que una grabación no sirve para engañar.
- **"Si no gritó, no te pagaron."** Un QR falso pegado encima del cartón cobra a otra cuenta y nunca suena. La bocina es la defensa contra el QR adulterado.
- **El tianguis se mueve.** El concepto del cobro trae la ruta del puesto ("mar Col. Roma · sáb Portales"). El cliente la ve en su movimiento del banco y sabe dónde volver a encontrarlo. Es la tarjetita de Palomita sin app nueva.

**Cómo lo permite pey:** `POST /codi/qr` acepta un monto fijo y `expiration: 0`, que hace que el QR no venza (`docs/pey-api.md` de Varísimo). El pago lo inicia el cliente al escanear, así que no hay push no solicitado ni teléfonos que pedir.

**Base reutilizada:** Varísimo (repo `codi-informal`, hackatón del 7 y 8 nov) ya tiene el bot de WhatsApp, push, QR, webhook firmado, registro sin CLABE, nota de voz y foto de ticket. Se declara como trabajo previo en la entrega.

## Fases

### Fase 0. Núcleo y consultas a pey (16 al 22 nov)

| Feature | Owner | Score | Listo cuando |
| --- | --- | --- | --- |
| Cobro QR y push con webhook firmado, desde Varísimo | Jean | 8.2 | Un cobro real en producción se crea, se paga y se confirma una sola vez |
| Código de confirmación del dueño | Jean | parte del cobro | Ningún cobro sale sin código |
| Libreta registra CoDi sola | Jean | 6.0 | Cada pago confirmado aparece una vez, aunque el webhook se repita |
| Consultas a pey por escrito | Jean | | Respuesta sobre: ruta para varios puestos (proveedor tecnológico 3.8 o contrato de plataforma 5.4), si un puesto informal califica como integrador, pedido repartido entre puestos, y si un QR de monto fijo con `expiration: 0` se puede imprimir y usar por semanas |
| Alta de la CLABE del piloto en pey | Jean | | Cuenta en `ACTIVE` (webhook `bank.account.updated`). El alta tarda hasta 5 días hábiles, por eso va primero |
| Corte cuadrado contra pey | Jean | parte de la libreta | Si se pierde un webhook, el pago aparece al consultar `GET /transaction/codi/qr/{id}` |
| Aviso de privacidad propio | Jean | | Publicado antes del primer cobro real. Los términos nos hacen responsables de los datos del pagador (9.1, 9.2) |

### Fase 1. MVP para el demo (23 al 29 nov)

| Feature | Owner | Score | Listo cuando |
| --- | --- | --- | --- |
| Cartones que cobran | Jean | 9.0 | El dueño pide "hazme un cartón de 3 por 100", lo imprime y lo pega. Cada pago escaneado entra a la libreta bajo ese cartón (`numRef` del cartón, quien atendió en `metadata`). pey no cancela QR: si el cartón se da de baja o cambia de precio, sus pagos se marcan como "cartón retirado" |
| Pregón por bocina o altavoz | Jean, con el comentario de Adrián Balderas | 5.2 | El pago se anuncia con monto, cartón y referencia en una bocina Bluetooth común |
| Ruta del puesto en el concepto | Jean, con la idea de Diana Delgadillo | | El concepto del QR trae nombre y días del puesto. Verificar cuánto texto muestra cada banco |
| Canasta mixta o regateo | Jean | parte del cobro | "cobra 250" con código del dueño, QR en pantalla o push, como en Varísimo |
| Libreta con efectivo y corte | Jean | 6.0 | El dueño apunta efectivo, corrige y pide el corte del día, con total por cartón |
| Teclado tipo calculadora del vendedor | Jean y Adrián Balderas | 5.2 | El dueño cobra la canasta en la app sin escribir frases |

### Fase 2. Piloto (30 nov al 6 dic)

| Feature | Owner | Score | Listo cuando |
| --- | --- | --- | --- |
| Compras entre puestos, como pedido repartido | Jean | 9.5 | Un puesto que ya pagó un pedido le cobra su parte a cada vecino con un link de pago que le manda por WhatsApp, como venta propia, y los dos marcan entregado. No se piden números para push. El encargo antes del viaje queda fuera hasta que pey lo autorice por escrito |
| Guía para activar CoDi | Mauro Morales | 7.5 | Un cliente sin CoDi activo llega a pagar con la guía de su banco |
| Link de pago como respaldo | Jean | parte del cobro | "¿No tienes CoDi?": el dueño manda un link de pago de pey que acepta CoDi, tarjeta, Apple Pay y Google Pay. La guía sigue como primera opción. Antes de mostrarlo, confirmar con pey quién paga la comisión de tarjeta (`fee` en `amountBreakdown`) |
| Paga por alguien | Jean | 8.7 | El dueño pide "link 180", autoriza con su código y manda el link por WhatsApp. Otra persona lo paga a distancia, la bocina pregona y el pago entra a la libreta una sola vez. Usa el mismo link de pago y el webhook `payment_link.status_updated`; se construye junto con el respaldo |
| Etiquetas por empleado | Jean | 3.7 | El dueño marca quién atiende hoy y el corte separa ventas por persona, también las de cartón |

### Fase 3. Solo pitch

| Feature | Owner | Score | Por qué no se construye |
| --- | --- | --- | --- |
| Tanda sin bote | Jean | 9.5 | Los términos de pey prohíben cobrar a favor de cuentas de terceros sin autorización (3.3) y la captación de recursos no autorizada (Anexo C.1). Además cada integrante tendría que ser integrador con actividad empresarial. Se presenta como visión si pey no la autoriza por escrito |

### Después del hackatón

| Feature | Owner | Score |
| --- | --- | --- |
| Apartado con anticipo | Dylan Martínez y Joahan Morales | 7.7 |
| Tarjetita del vendedor | Diana Delgadillo | 7.2 |
| Pantalla en celular reciclado | Fernando Vargas | 6.2 |
| Pagos a proveedores y empleados | Adrián Balderas | 6.2 |
| Pantalla e-ink | Fernando Vargas, con la terminal de Cristopher Molina | 5.3 |
| Gastos y pronósticos | Dylan Martínez y Jean | 3.2 |
| Venta de recargas | Por definir | Sin puntuar |

Venta de recargas: el cliente pide "recarga 100 Telcel al 55…", elige entre los paquetes más vendidos de su compañía (Telcel, AT&T con Unefon, Movistar, Bait), paga con CoDi y, con el webhook de pago confirmado, el bot pide la recarga a un agregador de tiempo aire. La recarga queda en la libreta y la ganancia del puesto es la comisión. pey no tiene recargas, pago de servicios ni envío de dinero; solo recibe pagos. Hace falta un agregador con API, y el puesto carga un saldo con él, como en una tiendita.

Spec en [recargas.md](recargas.md). Antes de construirla:

- Comparar dos o tres agregadores mexicanos: API, comisión, catálogo de paquetes y requisitos de alta.
- Definir qué pasa si el cliente pagó y la recarga falla. pey no revierte pagos, así que la devolución es manual y necesita su propio estado, como el cobro `incierto`.
- Avisar antes de cobrar si el saldo con el agregador no alcanza.
- Preguntar a pey si se puede cobrar por un servicio de terceros.

### Fuera de este proyecto

| Feature | Owner | Por qué |
| --- | --- | --- |
| Máquinas de monedas | Joahan Morales | Score alto (9.2) pero no es del tianguis. Puede ser otro equipo con ElvIA |
| Cobro sin red | Joahan Morales | Roza crédito |
| Mapa de puestos vigentes | Joahan Morales y Dylan Martínez | Necesita muchos puestos para tener sentido |
| Inventario por voz y regateo | Joahan Morales | Casi no mueve la rúbrica |
| Alta por asociación civil | Eduardo Guzmán | Estrategia de adopción en paralelo, no feature |
| Contenido y entrevistas | Eduardo Guzmán | Corre en paralelo desde la fase 1. Produce las métricas y testimonios del criterio de impacto |

## Estado y brechas al 16 de noviembre

El código de las fases 0 a 2 ya está: cobro por QR y push, cartones, bocina, libreta con efectivo y corte, canasta, cuadrar, link de pago, pedido repartido, guía y aviso de privacidad. La validación es local; el aviso de privacidad sigue en borrador. Lo que sigue son brechas contra lo que este documento y las reglas del hackatón piden. No se ha hecho todavía ningún cobro real.

El teclado está implementado en `/calculadora`, protegido por `MENSAJE_TOKEN` y el código de confirmación. Sigue pendiente la ruta de varios puestos en un solo despliegue. El piloto mantiene una instancia por puesto.

### A. Antes de probar con usuarios

Sin esto, una prueba con un puesto real puede perder un pago, contarlo doble o quedarse muda.

| Brecha | Por qué importa | Listo cuando |
| --- | --- | --- |
| Despliegue con URL pública en HTTPS | Parcial: la VPS se retiró el 15 de diciembre y su URL no responde. En Pop!_OS corre solo el [ensayo de WhatsApp sin cobros](ensayo-kapso.md), con una URL temporal de Cloudflare. Los secretos vienen de Doppler (`libreta-y-chicharra/prd`) | Bot completo en un servidor estable con URL fija, y los webhooks de pey y de Kapso apuntando ahí |
| Actualizar el código en el servidor | El despliegue no se actualiza solo al mergear a main y `scripts/deploy.sh` apunta a la VPS retirada | Un paso documentado o automático que copia main al servidor nuevo y reinicia el bot |
| Número de WhatsApp propio | El bot usa el número y la cuenta de Kapso de Varísimo. Un número solo apunta a un webhook, así que los dos proyectos no pueden convivir | Chip dedicado sin WhatsApp personal activo, cuenta de Kapso del proyecto y sus tres variables (`KAPSO_API_KEY`, `KAPSO_PHONE_NUMBER_ID`, `KAPSO_WEBHOOK_SECRET`) en Doppler |
| Cuenta de pey activa y tope real | Nadie del equipo ha confirmado que inició el alta. El despliegue usa la llave del hackatón anterior, ligada a una cuenta de prueba de pey: sirve para cobros de $0.01, que no se devuelven, y el dinero no llega al equipo. El alta tarda hasta 5 días hábiles | Decidido quién pone su CLABE, alta iniciada en portal.pey.mx, cuenta en `ACTIVE`, `PEY_BANK_ACCOUNT_ID` configurado y `PEY_MAX_AMOUNT` en el tope del piloto ($500 propuesto) |
| Permiso para usar la cuenta de prueba | Las CLABEs preautorizadas se dieron para el evento del 7 y 8 de noviembre. No sabemos si valen para este hackatón | pey o los organizadores lo confirman por escrito, o se deja de usar en cuanto la cuenta propia esté activa |
| Un cobro real de punta a punta por cada tipo | Nada se ha probado contra pey en producción | Un pago real de cartón, canasta, push y link se crea, se paga, suena y aparece una sola vez en el corte |
| El id de `cuadrar` contra el del webhook | `cuadrar` asume que el id del listado de pey es el `transactionId` del webhook. Si no lo es y la fecha de pago tampoco coincide, cada `cuadrar` duplica los pagos de cartón | Con un pago real se comparan los dos ids y `docs/pey-api.md` deja de tenerlo como pendiente |
| Estado de cada transacción del link | Parcial: se rechazan estados explícitos distintos de PAID; sin estado por transacción solo se acepta un sobre paid/partial | Pruebas locales en test_payment_gaps.py. Falta confirmar el esquema real de pey; el fallback no prueba que cada intento haya sido pagado |
| Recuperar un link cuyo webhook se perdió | Implementado localmente en el mantenimiento: consulta links propios pendientes y reutiliza registrar_link sin duplicar | test_mantenimiento.py pasa. Falta verificar la respuesta real de GET /payment-link/{id} y el sonido en el puesto |
| `cuadrar` solo y con medida | Parcial: el servidor ejecuta una consulta por ciclo de 300 segundos, alterna operaciones y conserva el cursor de cada QR | Hay pruebas de paginación, cursor vencido y omisión de canastas pagadas. Falta validar límites y orden del API; al terminar un QR se vuelve a recorrer para detectar pagos nuevos |
| Destrabar un cobro incierto desde el chat | Implementado: inciertos y resolver <id> como fallida o creada, con código ligado al cambio. Creada exige un id de pey ya asociado | test_command_gaps.py pasa. Una creación incierta sin id conserva el bloqueo hasta que el operador la aclare; nunca se reintenta el POST a ciegas |
| La bocina no se duerme | Implementado: Wake Lock al activar y volver a pantalla; aviso visible y tono al perder acceso o conexión | Escenarios de navegador simulados en test_bocina_gaps.py. Pendiente probar Wake Lock, audio y Bluetooth en el celular real |
| Frases como las dice la gente | Implementado para las frases de la libreta, cartones sin $, link de y montos enteros dictados de 0 a 999 | test_command_gaps.py pasa y se conserva el flujo de transcripción. Pendiente probar notas de voz reales y frases nuevas del piloto |
| Libreta completa | Implementados borrar el último efectivo con confirmación, total semanal y medidor mensual del dinero registrado | test_libreta_gaps.py y test_command_gaps.py pasan. Se conserva el código para efectivo; producto.md lo refleja. El medidor no consulta saldo bancario ni un límite legal de cuenta |
| Textos de prueba fuera | Las confirmaciones y errores hablan del cobro y su tope permitido | Pruebas de copy pasan. Se mantiene el máximo real de $0.01; cambiar el texto no habilita montos mayores |
| Fecha de pago en los links | Implementado: se guarda datePaid por transacción y se usa para el día y la persona que atendía | Regresión de pago tardío y atribución histórica en test_payment_gaps.py |
| Segundo pago a una canasta | Implementado: queda en eventos sin sumar a ventas y avisa una sola vez por bocina y WhatsApp del dueño | Pruebas de replay en test_payment_gaps.py y test_servidor_gaps.py; modo discreto conserva la advertencia |
| Guarda de monto en el link, con test | Cubiertos cero, negativo, formato inválido y exceso del tope; no salen solicitudes inválidas | Regresión en test_pey_nuevo.py; el guard de base cero del webhook sigue cubierto por test_link.py |

### B. Antes del piloto en tianguis

| Brecha | Por qué importa | Listo cuando |
| --- | --- | --- |
| Respuesta escrita de pey | Están abiertas: si un puesto informal califica como integrador, la ruta para varios puestos, el pedido repartido (ya construido sin el visto bueno) si un QR con `expiration: 0` se puede usar por semanas y si un puesto puede cobrar recargas de un tercero | Respuesta guardada. Lo que no se autorice se apaga o sale del video |
| Contracargo en pagos con tarjeta | El link acepta tarjeta, quien paga está lejos y la mercancía se entrega al momento. Es el escenario de una tarjeta robada, y "pey no revierte pagos" se escribió pensando en CoDi | pey dice quién responde por una disputa. Mientras no conteste, paga por alguien se ofrece solo con CoDi |
| Comisión de tarjeta | No sabemos si la paga el puesto | Confirmado con pey antes de ofrecer tarjeta |
| Un despliegue por puesto | El bot atiende a un solo dueño. De tres a cinco puestos son de tres a cinco instancias y números de WhatsApp | Decidido: varias instancias para el piloto, o varios puestos en una sola si pey acepta la ruta 3.8 |
| Contador del piloto | Implementado localmente: métricas por jornada con pagos, monto, CoDi, efectivo e incompletos, por instancia | Pruebas en test_libreta_gaps.py. Faltan datos del piloto; una instancia no representa varios puestos |
| Clientes que repiten | El registro no guarda nada que identifique a quien paga, así que no se puede contar quién vuelve | Se revisa qué trae el webhook de pey y, si alcanza, se guarda un identificador que no sea dato personal, conforme al aviso de privacidad |
| Totales fuera de la pantalla | Implementado: la bocina muestra el último evento y ofrece modo discreto sin monto ni referencia | Escenarios de UI en test_bocina_gaps.py. Los totales se consultan por el canal privado del dueño |
| Respaldo de datos | Implementado: snapshot SQLite diario en data/respaldos, con archivo 0600 y carpeta 0700 | test_mantenimiento.py restaura el respaldo y verifica permisos. Falta definir una copia externa y probar restauración en el despliegue |
| Invita al negocio, sin puntos | Es la única palanca del lado de quien compra: el cliente lleva la invitación al puesto que todavía no cobra así | Un link o QR que el cliente enseña y que lleva al alta. Se cuenta cuántos puestos llegan por ahí |
| "Aquí se paga sin efectivo" | Quien compra solo deja el efectivo en casa si sabe que varios puestos aceptan | Letrero o página con los puestos del tianguis que cobran con CoDi |

### C. Entrega del hackatón

El congelamiento y el cierre de entregas son el 15 de diciembre de 2026. Consultar el [calendario del equipo](paralelo.md) para el ensayo y la hora de envío prevista.

| Brecha | Estado | Listo cuando |
| --- | --- | --- |
| Demo pública por enlace | Pendiente para el bot clásico: no hay una URL pública con calculadora y bocina desde que se retiró la VPS | Bot completo con URL HTTPS, credenciales entregadas por canal privado y un cobro real de punta a punta |
| Video de 3 minutos | Falta | Grabado con cobros reales en un puesto, del mensaje de cobro a la bocina |
| Nombre y descripción, 500 palabras | Borrador en descripcion.md, dentro del máximo | Revisar y usar en la postulación; no afirma validación del piloto |
| Instrucciones de prueba, 1000 palabras | Pasos en pruebas.md, dentro del máximo | Operador comparte URL y credenciales por canal privado; falta ejecutarlos en el despliegue |
| Declaración de componentes previos y de terceros | Documentada en componentes.md | Incluye Varísimo, pey, Meta o Kapso y OpenRouter; confirmar proveedor y modelo usados en la entrega |
| Lista de integrantes | Por confirmar | Verificar el equipo registrado antes del envío |
| Métricas y testimonios | Nada todavía | Salen del piloto y del contador |

### Orden de ataque

1. Iniciar el alta de la CLABE, que es lo único que no se puede acelerar. Mientras llega: apuntar los webhooks al despliegue, conseguir el número propio y hacer un cobro real de cada tipo a $0.01. Con eso se cierran las dos dudas del API (id de `cuadrar` y forma del webhook del link).
2. Probar en el celular la bocina, el mantenimiento y los comandos de operación incierta. El código tiene cobertura local; falta validación del flujo real.
3. Probar las frases, la libreta y la calculadora con un vendedor, sin subir todavía el tope de cobro.
4. Primera prueba con un puesto, con alguien del equipo en sitio.
5. Contador del piloto y acceso para jueces, mientras corren las jornadas.

## Por qué este orden

- La tanda tiene el score más alto, pero los términos de pey la dejan en riesgo muy alto. Pasa a visión del pitch.
- La libreta, la bocina y el teclado puntúan bajo y entran al MVP. Son baratos y sostienen el uso diario. Sin la bocina, los cartones pierden su gracia y su defensa: el vendedor no se entera del pago sin sacar el teléfono.
- Los cartones reemplazan al QR impreso con calculadora. Usan una capacidad nativa de pey, no necesitan página propia ni teléfono del cliente, y bajan el riesgo de los términos de medio-alto a bajo.
- Las máquinas de monedas salen aunque puntúan alto. No son del tianguis y diluyen el video de 3 minutos.

## El video de 3 minutos

1. El cliente escoge playeras y escanea el cartón "3 x $100".
2. Paga en la app de su banco. El dueño sigue atendiendo.
3. La bocina grita "¡Cayeron 100, marchanta! Playeras".
4. Alguien pega un QR falso encima de otro cartón: el pago no suena. "Si no gritó, no te pagaron."
5. El dueño pide el corte por WhatsApp: total por cartón y efectivo apuntado.
6. Cierre de 30 segundos: un puesto que ya compró aceite le cobra su parte a un vecino por CoDi.

## Riesgo según los términos del API de pey

Lectura de los [términos del API](https://dev.pey.mx/legal/terminos-api), versión del 13 de octubre de 2026. No es opinión legal. No leímos todavía la documentación ni el aviso de privacidad de pey, a los que los términos remiten.

| Feature o tema | Riesgo | Qué dicen los términos | Qué hacemos | Owner |
| --- | --- | --- | --- | --- |
| Quién puede cobrar | Alto para el piloto | El integrador es persona moral o persona física con actividad empresarial, con cuenta destino propia (1.2, 3.2, Anexo A). No mencionan cuentas solo con CURP | Preguntar a pey. Si los puestos no califican, el piloto usa la cuenta de alguien del equipo como puesto | Jean |
| Varios puestos en un solo producto | Medio-alto | Dos rutas: cada puesto es integrador y nosotros proveedor tecnológico informado a pey (3.8), o contrato de plataforma (5.4, Anexo C.2). Cuenta concentradora prohibida siempre | Ruta 3.8 para el hackatón. Cada puesto con sus credenciales; avisar a pey quiénes somos | Jean |
| Compras entre puestos | Alto en encargo, medio en pedido repartido | Prohibido actuar como dispersor para otros negocios (5.2 d) y cobrar a favor de cuentas de terceros (3.3) | Solo pedido repartido, presentado como venta propia de quien compró. Encargo antes del viaje espera respuesta escrita | Jean |
| Tanda | Muy alto | 3.3 y captación no autorizada (Anexo C.1) | Solo pitch | Jean |
| Cartones con QR fijo | Bajo | El cobro es una solicitud que el cliente acepta al escanear (2.2). Prohibido engañar sobre beneficiario o monto (5.2 b) | Nombre del puesto en el cartón y en el concepto. La bocina delata un QR falso. Sin teléfonos del cliente | Jean |
| Link de pago | Bajo | Lo abre el cliente; no se usa su teléfono | Solo con monto de una venta o de una parte del pedido | Jean |
| Paga por alguien | Bajo | Lo abre quien paga; no hay push ni teléfono guardado. pey no revierte pagos (2.7, 5.3) | Un link por venta, dentro del tope. Se entrega cuando suena la bocina. El producto no promete devoluciones | Jean |
| Canasta por push | Medio | Push no solicitado prohibido (5.2 c); consentimiento para usar teléfonos (9.2) | Push solo si el cliente da su número en el momento. Por defecto, QR en pantalla | Jean |
| Cobro sin red | Medio | El cobro es solo una solicitud que el pagador puede rechazar (2.2). Crédito no autorizado prohibido (Anexo C.1) | Fuera del proyecto | Joahan Morales |
| Bot de WhatsApp y agente | Medio | No se mencionan. Todo lo que pase con las credenciales es del integrador (3.4). Cobros masivos prohibidos (5.2 c) | Ningún cobro sin código del dueño. El agente nunca genera cobros solo | Jean |
| App que genera cobros | Medio | Pide prevenir ejecución en equipos con permisos alterados, revisión de seguridad y verificación de integridad (5.5) | Preferir web; revisar si 5.5 aplica a una web | por asignar |
| Devoluciones y apartado | Medio | pey no revierte pagos; el integrador devuelve desde su cuenta y responde ante el pagador (2.7, 5.3) | El producto no promete devoluciones. El apartado espera a después del hackatón | Dylan Martínez |
| Suspensión o cierre de cuenta | Medio | pey puede suspender sin aviso por riesgo (7.1) y al cerrar no entrega respaldos (7.5 d) | Exportar pagos y libreta periódicamente | por asignar |

Lo bueno: el acceso básico cuesta $0 y pey se compromete a no cobrar un porcentaje sobre los montos (6.1, Anexo B).

## Riesgos que mueven el roadmap

| Riesgo | Efecto | Owner |
| --- | --- | --- |
| Los puestos no califican como integradores | El piloto usa la cuenta de alguien del equipo como puesto | Jean |
| pey no acepta el pedido repartido | La fase 2 queda sin compras; el cierre del video cambia a la guía para activar CoDi | Jean |
| pey no permite usar el mismo QR fijo por semanas | El dueño reimprime cartones; el bot avisa cuándo | Jean |
| La comisión de tarjeta la paga el puesto | El link de pago queda solo para pedido repartido y el respaldo se limita a CoDi. Paga por alguien sigue, pero solo con CoDi | Jean |
| Un banco no muestra la ruta en el concepto | La ruta va impresa en el cartón | Jean |
| Acceso lento a la API de WhatsApp | La app sostiene el demo mientras llega el canal | por asignar |
