# Chicharra y libreta: cobro CoDi para el tianguis

Actualizado: 16 de noviembre de 2026

## Resumen

Un bot de WhatsApp que convierte un puesto de tianguis en un punto de cobro CoDi, sin app y sin terminal. Es la propuesta para el Hackatón México 2026 y tiene cuatro partes:

- **El cobro por chat.** El dueño le escribe o le dicta al bot "cobra 85", confirma con un código y el cliente paga desde la app de su banco, por QR o por notificación.
- **La chicharra.** Una pantalla en el puesto que muestra el QR del monto y avisa en voz alta cuando el pago entra. Ataca el comprobante de transferencia falso.
- **La libreta.** El bot apunta también las ventas en efectivo, da el corte del día y dice cuánto lleva el puesto recibido por medios digitales en el mes. Sirve desde el primer día, aunque ningún cliente pague con CoDi.
- **La comunidad.** La misma capa de cobro para lo que el tianguis ya hace entre sí: compras entre puestos y tandas donde nadie guarda el bote.

Se prueba con un piloto: de tres a cinco puestos de un mismo tianguis, con pagos reales contados. Es la evidencia del criterio de impacto.

El usuario es quien cobra. Quien paga usa la app de su banco y no instala nada. El dinero va de cuenta a cuenta por CoDi a través del API de pey; el producto no lo toca.

## Problema y por qué ahora

En el tianguis se cobra en efectivo o con transferencias que nadie confirma. Eso deja cuatro problemas al que vende:

- **No sabe si le pagaron.** El cliente enseña una captura de pantalla y se va. La captura puede ser falsa o de una transferencia que nunca salió.
- **No puede atender y revisar el celular a la vez.** Con fila, abrir la app del banco por cada venta no es viable.
- **Quien atiende no tiene el banco.** El dueño no le da su contraseña al hijo o al empleado, así que nadie más en el puesto puede confirmar un pago. Hipótesis por validar en entrevistas.
- **No sabe cuánto vendió.** El cuaderno, cuando existe, no separa efectivo de transferencias ni da el total del día.

Las terminales de tarjeta resuelven la confirmación, pero cobran comisión por venta y requieren un aparato. CoDi no cobra comisión al comercio y solo necesita una cuenta bancaria, pero casi nadie lo usa.

Tres cambios de 2026 abren la ventana:

1. **Ley de Economía Digital para Pagos Digitales y Electrónicos**, vigente desde el 5 de noviembre de 2026. Empuja el pago digital en gobierno y en sectores que Hacienda defina.
2. **Circular 9/2026 de Banxico.** Los bancos tienen hasta el 14 de diciembre de 2026 para homologar cómo se paga con CoDi y DiMo en sus apps. Baja la fricción del que paga, que es la parte que ningún tercero puede arreglar.
3. **Cuenta nivel dos bis.** Permite a un negocio pequeño recibir hasta unos 130 mil pesos al mes, de los cuales unos 105 mil deben entrar por medios de pago digitales. Quien vende en la informalidad necesita una forma de cobrar digital para aprovechar ese tope.

El detalle y las reservas de cada punto están en la sección de marco legal.

## Usuario y realidad mexicana

El usuario es el dueño de un puesto: vende solo o con familia, cobra montos chicos y ya usa WhatsApp todo el día.

| Realidad | Consecuencia para el producto |
| --- | --- |
| WhatsApp es la app que ya se usa | No hay app nueva. Todo pasa en el chat |
| Celulares de gama baja, muchos sin NFC | El cobro es por QR o por push. La cámara basta |
| Datos móviles irregulares en la calle; 79.3% de quienes usan celular están en prepago (ENDUTIH 2025, INEGI) | La chicharra debe mostrar que perdió conexión y nunca anunciar un pago que no llegó. Revisar el banco en cada venta gasta datos |
| El cliente paga desde la app de su banco | No diseñamos la experiencia del que paga. Solo podemos guiarlo la primera vez |
| CoDi hay que activarlo en la app del banco | El primer pago de cada cliente es el más difícil. Los clientes que repiten valen más |
| Mucha gente con poca lectura o prisa | Voz de entrada (notas de voz) y voz de salida (la chicharra) |
| Desconfianza a lo digital y al fisco | El bot no guarda CLABEs y el dinero nunca pasa por el producto |

**Estado de CoDi.** Opera desde el 30 de septiembre de 2019. Un estudio de NBER lo ubica en 2 a 3% de adopción activa a fines de 2024. Una nota de septiembre de 2026 reporta unas 23.2 millones de cuentas contra una meta de 37 millones. Las causas que se repiten en los análisis: los bancos no ganan nada con él, navegar hasta CoDi en las apps cuesta trabajo y la adopción se quedó en usuarios de ingreso alto.

**Iniciación de pagos.** Según el organizador en la sesión presencial, Banxico todavía no publica el esquema y se estima para fines de 2027. El producto no depende de él.

## Producto 1: la chicharra

La chicharra es una página web del puesto, abierta en un celular viejo o una tablet recargada en el mostrador. Muestra el QR del cobro y anuncia en voz alta cada pago confirmado.

```
+------------------------+
|   Tacos Doña Mari      |
|                        |
|        [ QR ]          |
|        $85.00          |
|   Escanea con tu banco |
+------------------------+
|  RECIBISTE $85.00      |   voz: "recibiste ochenta y cinco pesos"
|  12:17 · ref. 4821     |
+------------------------+
```

### Un cobro, paso a paso

1. El dueño le escribe o le dicta al bot: "cobra 85", y confirma con un código de un solo uso.
2. El bot pide a pey el cobro CoDi y la pantalla muestra el QR con el monto.
3. El cliente escanea con la app de su banco y autoriza.
4. pey avisa al bot por webhook firmado.
5. La pantalla cambia a "RECIBISTE $85.00", suena la voz y el bot lo confirma en el chat.
6. El pago queda en la libreta.

Si el cliente no trae cámara a la mano o está lejos, el bot también puede mandar el cobro por push al número del cliente.

### Estados de la pantalla

| Estado | Qué muestra | Sonido |
| --- | --- | --- |
| En espera | Nombre del puesto y último pago recibido | Ninguno |
| Cobrando | QR, monto y tiempo restante | Ninguno |
| Pagado | Monto, hora y referencia corta | Voz con el monto |
| Vencido o rechazado | "No se completó" | Tono corto distinto |
| Sin conexión | Aviso visible en toda la pantalla | Ninguno |

### Reglas que no se negocian

- La pantalla solo anuncia un pago cuando llegó el webhook firmado de pey. Nunca por lo que el cliente enseñe.
- Sin conexión, la pantalla lo dice. No se queda mostrando un "pagado" viejo.
- La dirección de la página lleva un identificador difícil de adivinar y no muestra teléfonos ni cuentas.
- El anuncio lleva hora y referencia para que no se confunda con una grabación. En India hubo fraudes imitando el sonido de la bocina; por eso la confirmación es pantalla más voz más chat, no solo sonido.
- La pantalla nunca tiene la llave del API de pey ni acceso a la cuenta del banco. Por eso se le puede dejar a quien atiende.

### Cartones que cobran

Decisión del 16 de noviembre: el piloto es un puesto de precio fijo (ropa, juguetes, "todo a $20").

El tianguis anuncia precios en cartones escritos con plumón. A cada cartón se le pega un QR de pey con monto fijo y `expiration: 0`, que no vence. El cliente escanea el cartón y paga en la app de su banco; el vendedor no saca el teléfono. Cuando llega el webhook:

1. La bocina pregona: "¡Cayeron 100, marchanta! Playeras 3 x 100", con referencia.
2. La libreta apunta el pago bajo ese cartón. El corte dice cuánto se vendió de cada cosa sin catálogo.
3. El concepto del QR lleva el nombre del puesto y su ruta de días, para que el cliente lo encuentre después.

```
+----------------------+
|  3 x $100            |
|  PLAYERAS            |
|   [ QR ]             |
|  Ropa Mari           |
|  mar Roma · sáb Port.|
+----------------------+
```

- **Una pieza:** el cliente escanea el cartón.
- **Canasta mixta o regateo:** el dueño dicta "cobra 250", autoriza con su código y el cliente paga un QR en pantalla o un push.
- **Defensa:** un QR falso pegado encima cobra a otra cuenta y nunca suena. "Si no gritó, no te pagaron."
- **Riesgo con los términos de pey:** bajo. El cliente inicia el pago al escanear y no se piden teléfonos.

Esto reemplaza la variante del QR impreso con calculadora y link de pago, propuesta por Jean como el modelo de China. Con precio fijo no hace falta que el cliente escriba el monto.

Por verificar: si pey permite usar el mismo QR fijo por semanas, y cuánto texto del concepto muestra cada banco.

### Paga por alguien

Decisión del 16 de noviembre. Quien va al tianguis no siempre es quien trae el dinero: un niño mandado por un encargo, una persona mayor, un empleado que va por insumos. Con efectivo hay que darle billetes para el camino. Aquí va sin nada y paga otra persona desde su casa. Es algo que el efectivo no puede hacer, y es el argumento de seguridad del producto frente al asalto en la calle o en el transporte.

1. El dueño dicta "link 180" y autoriza con su código.
2. El bot le contesta con un link de pago de pey por ese monto.
3. El dueño lo manda por WhatsApp a quien compra, o directo a quien va a pagar si quien compra no trae teléfono.
4. Quien paga abre el link donde esté y paga con CoDi, tarjeta, Apple Pay o Google Pay.
5. Llega el webhook `payment_link.status_updated`, la bocina pregona y el dueño entrega.

Reglas:

- La mercancía se entrega cuando suena la bocina, no cuando alguien enseña una captura.
- El link es por el monto de una venta y respeta el tope por cobro.
- El pago lo inicia quien abre el link. No se manda push y el bot no guarda el número de quien paga.
- Sin devoluciones desde el producto: pey no revierte pagos. Si hay que regresar dinero, lo arreglan el puesto y quien pagó.
- Sirve también para quien no tiene CoDi activo, porque el link acepta tarjeta.

Por verificar: quién paga la comisión cuando el pago es con tarjeta (`fee` en `amountBreakdown`), cuánto dura vivo un link y cuánto tarda el webhook en un pago con tarjeta. Si la comisión cae en el puesto, el link se ofrece solo con CoDi.

### Bocina

Propuesta de Jean, con el comentario de Adrián Balderas. El uso principal de la app es el aviso: el teléfono en altavoz o conectado a una bocina anuncia cada pago y el vendedor sigue atendiendo sin ver la pantalla, como en China. Con los cartones, el único hardware nuevo es una bocina barata. Adrián propuso que funcione con las bocinas que el puesto ya usa para música, antes de pensar en una terminal propia.

### Dos versiones de la pantalla

Viene de la propuesta Sello, de Fernando Vargas. La chicharra es la misma página; cambia dónde se muestra.

| Versión | Qué es | Para quién |
| --- | --- | --- |
| Celular viejo | Página a pantalla completa con animación y voz, en un celular del cajón sobre un soporte | Gratis. Segunda vida para un equipo que ya existe |
| E-ink con chip propio | Pantalla de tinta electrónica con su propio internet (chip o wifi) | Versión premium. Se lee al sol, gasta casi nada de batería y deja el historial en pantalla |

La pantalla muestra "PAGADO", el monto, hora, folio corto y el conteo de pagos del día. El reciclaje de celulares suma al argumento de impacto: México genera más de un millón de toneladas de basura electrónica al año (SEMARNAT, comunicado 176/20, octubre de 2020; verificar antes de citar).

### Decisiones propuestas para quien construye

Estas son propuestas nuestras, no decisiones cerradas:

- La voz sale del navegador (síntesis de voz nativa), sin servicio externo. El dueño toca una vez "activar sonido" porque los navegadores bloquean el audio automático.
- La página pregunta al servidor cada par de segundos en vez de mantener una conexión abierta. Es más simple de operar y aguanta mejor los datos irregulares.
- La pantalla se mantiene encendida con la función nativa del navegador.
- El aparato dedicado (e-ink o ESP32 con bocina y pantalla) es un extra para el video y el pitch. La entrega no depende de él, porque el jurado tiene que poder probar por enlace. En la sesión se propuso optimizar primero la bocina (que funcione con las que ya tienen para música) antes que una terminal propia.

## Producto 2: la libreta

La libreta hace útil al bot aunque ningún cliente pague con CoDi. El dueño apunta por texto o por voz, y el bot lleva la cuenta.

```
Dueño:  apunta 50 en efectivo
Bot:    Va. Hoy llevas $1,240
        efectivo $890 · CoDi $350

Dueño:  corte
Bot:    Corte del domingo 22 nov
        18 ventas · $2,310
        efectivo $1,640 · CoDi $670
        Este mes por CoDi: $9,800 de $105,000
```

### Qué hace

| Frase | Respuesta |
| --- | --- |
| "apunta 50 en efectivo" | Registra la venta y da el acumulado del día |
| "borra el último" | Quita el último apunte en efectivo |
| "qué vendí hoy" / "esta semana" | Total, separado en efectivo y CoDi |
| "corte" | Cierre del día con número de ventas y totales |
| "cuánto llevo del mes" | Lo recibido por CoDi contra el tope que el dueño configuró |

### Reglas

- Los pagos CoDi entran solos a la libreta, desde el webhook. El efectivo lo apunta el dueño.
- Apuntar y borrar efectivo pide código de confirmación para evitar cambios accidentales en la libreta. Cobrar también lo pide.
- Los apuntes en efectivo se pueden borrar. Los pagos CoDi no, porque son el registro de algo que sí pasó.
- El medidor del mes solo cuenta lo cobrado con el bot. No ve otros depósitos a la cuenta, y el bot lo dice así.
- El tope lo escribe el dueño en pesos. No asumimos qué tipo de cuenta tiene.

### Por qué importa

Un puesto nuevo va a tener días sin un solo pago CoDi. Si el bot solo sirve para CoDi, esos días el dueño lo deja de abrir. Con la libreta lo abre en cada venta, y el día que un cliente quiere pagar con el celular, el cobro ya está a una frase.

## Producto 3: comunidad

El tianguis ya es una red: los puestos se compran entre sí, juntan pedidos de insumos y arman tandas. Todo eso corre por confianza y sin registro. La comunidad usa la misma capa de cobro para esas operaciones; no es otra app de tandas.

Es también la palanca que le faltaba al marco teórico: cada vendedor cobra y paga, así que la red crece desde adentro del tianguis y no depende solo de los clientes.

### Compras entre puestos

Los puestos compran juntos de dos maneras. En las dos, quien hace la compra cobra con CoDi a los demás, el dinero cae en su propia cuenta y el producto se entrega en el tianguis.

**Encargo antes del viaje.** Alguien va a La Merced o a la Central de Abasto y avisa. Los demás le encargan, le pagan antes de que salga y reciben su producto cuando regresa.

```
Mari:   voy a la Merced mañana, ¿quién encarga?
Bot:    Aviso a los puestos de tu grupo. Cierro encargos hoy a las 8 pm.
Chuy:   encargo 2 cajas de jitomate, $600
Bot:    Mari, Chuy te encarga 2 cajas de jitomate por $600.
        ¿Le mando el cobro? Código 4821
Mari:   4821
Bot:    Chuy pagó $600. Llevas 3 encargos pagados, $1,850.
        (al día siguiente)
Mari:   entregado a Chuy
Bot:    Chuy, Mari marcó tu encargo como entregado. ¿Lo recibiste?
```

**Pedido repartido.** Varios puestos piden el mismo insumo y uno hace el pedido. El bot reparte la cuenta y cobra a cada quien su parte.

```
Dueña:  pedido de aceite, 3 cajas, $2,400
        entre Mari, Chuy y Lupe
Bot:    Son $800 por puesto.
        Mando el cobro a Chuy y a Lupe. ¿Confirmas? Código 4821
Dueña:  4821
Bot:    Chuy pagó $800 · Lupe pendiente
```

Reglas para las dos:

- Cada puesto paga solo su parte. Nunca el total repetido.
- Quien compra autoriza cada cobro con su código. El cobro llega como notificación CoDi al celular de quien encarga.
- Quien compra ve quién pagó y quién falta antes de salir. Un encargo sin pagar no entra a la lista de compra.
- El aviso de pago llega a quien cobra y a quien pagó.
- El encargo se cierra cuando quien compra lo marca como entregado y quien encargó lo confirma. Mientras tanto aparece como "pagado, por entregar" para los dos.
- Si el precio cambió, la diferencia se arregla con un cobro nuevo o entre ellos. pey no tiene reembolsos ni permite modificar un cobro, así que el bot no promete devoluciones.
- En la libreta, lo que entra por encargos se muestra aparte de las ventas. No es ingreso del puesto.
- Los encargos tienen su propio tope por cobro, distinto al de las ventas. El monto está por definir con los puestos.

### Tanda

Las reglas de una tanda son concretas: integrantes, monto por integrante, orden de turnos y calendario. El bot las ejecuta.

- En cada fecha, el bot manda el cobro a cada integrante. El dinero cae directo en la cuenta de quien tiene el turno.
- No existe una cuenta común ni una persona que junte el dinero. Si quien organiza desaparece, nadie pierde un bote.
- Cada integrante autoriza su propio cobro al unirse, con un código que solo vale para él, su monto y su fecha. Sin esa autorización no hay cobro.
- A quien no paga le llega como máximo un recordatorio al día, hasta que pague o quien organiza lo detenga.
- Sin penas, intereses ni cargos automáticos. El bot avisa al grupo y el grupo decide.
- La tanda no se marca como completa si falta un pago.

### Mandado y puntos comunitarios

Un punto de la comunidad recibe encargos de vecinos. Cuando el pago se confirma, el aviso llega al punto y a quien pidió. Se queda como visión para el pitch, no para el piloto.

### Qué entra al hackatón

Propuesta nuestra, por tiempo y por reglas:

| Parte | Alcance | Por qué |
| --- | --- | --- |
| Compras entre puestos (encargo y pedido repartido) | Piloto, si pey confirma que no es concentración de pagos | Usa a los mismos puestos, no necesita clientes con CoDi y demuestra el bucle entre pares |
| Tanda | Demo con el equipo, si pey lo autoriza | Cada integrante necesita su propia cuenta pey, y el tema se acerca a ahorro |
| Mandado y puntos | Pitch | No cabe en cuatro semanas |

### Límites de reglas

- Quien recibe siempre es titular de sus propias credenciales de pey. En la tanda, eso obliga a que cada integrante tenga cuenta pey activa.
- Las reglas del hackatón prohíben la concentración de pagos. En el pedido repartido, quien armó el pedido cobra a su propia cuenta lo que ya pagó. En el encargo cobra antes de comprar, y junta dinero de varios puestos en su cuenta: es el caso más cercano a la prohibición. Hay que confirmar los dos con pey por escrito antes de construirlos.
- Quien compra recibe dinero ajeno por unas horas. El producto registra quién pagó y qué se entregó, pero no garantiza la entrega ni resuelve disputas: eso sigue siendo confianza entre vecinos.
- Nada de esto es crédito: no hay intereses, penas ni saldo retenido.

## Piezas del producto

Son ocho piezas. La que más condiciona al resto es atender varios puestos, cada uno con su propia cuenta.

| Pieza | Qué hace |
| --- | --- |
| Puerta de WhatsApp | Recibe texto, notas de voz y fotos de ticket, y responde en el mismo chat |
| Cobro CoDi con pey | Genera el cobro por QR o por push y reacciona a cada estatus del webhook |
| Varios puestos | Cada puesto con su dueño, sus credenciales de pey y sus límites |
| La chicharra | Página del puesto con QR, estado del cobro y aviso de voz |
| La libreta | Pagos CoDi y efectivo apuntado, corte del día y medidor del mes |
| Comunidad | Reparte un cobro entre varios puestos y ejecuta el calendario de una tanda |
| Guardas | Código de confirmación por cobro, tope por cobro, interruptor general y firma de webhooks |
| Contador del piloto | Puestos activos, pagos y clientes que repiten, por tianguis |

### Guardas

- Nada se cobra sin el código de confirmación de un solo uso del dueño.
- Hay un tope por cobro y un interruptor general que pausa los cobros nuevos sin dejar de conciliar los que van en camino.
- Los webhooks de WhatsApp y de pey se verifican con firma HMAC.
- Si pey no contesta a tiempo, el cobro queda como incierto y se revisa antes de permitir otro.
- No se guardan CLABEs y los registros no imprimen teléfonos ni llaves.

### Base técnica propuesta

Lo más simple que sirve: un solo servicio en un servidor chico, con base de datos en archivo y sin dependencias que no hagan falta. Es propuesta, no decisión cerrada.

## Marco teórico

Una red de pagos con pocos usuarios tiende a morir sola, y una que pasa cierto tamaño crece sola. El diseño del producto y del piloto sale de esa idea.

### Mercados de dos lados

Rochet y Tirole (2003) describen mercados donde un grupo solo obtiene valor si el otro participa. Un medio de pago sin comercios no le sirve al cliente, y sin clientes no le sirve al comercio. La salida usual es cobrar poco o nada al lado más sensible al precio.

### Umbral de Allee

En ecología, una población por debajo de cierta densidad decrece hasta desaparecer, porque sus miembros no se encuentran. Por encima, crece hasta el límite que aguanta el ambiente. El modelo logístico con efecto Allee:

$$ \frac{dN}{dt} = r N \left(1 - \frac{N}{K}\right)\left(\frac{N - A}{K}\right) $$

N es la población, r la tasa de crecimiento, K la capacidad de carga y A el umbral. Si N es menor que A, el crecimiento es negativo.

Llevado a pagos: N son los puestos y clientes que usan CoDi en un lugar, A es la masa crítica y K es el total de ventas de ese lugar. La analogía viene de un ensayo de trabajo del equipo, sin datos propios. La usamos para ordenar decisiones y contar la historia, no como prueba.

### Qué hicieron los que cruzaron el umbral

| Caso | Qué hizo | Resultado reportado |
| --- | --- | --- |
| Pix, Brasil | El banco central obligó a los bancos grandes a ofrecerlo y lo hizo casi gratuito para personas | Más de 170 millones de usuarios y 7.4 mil millones de operaciones en marzo de 2026 |
| UPI, India | Comisión cero al comercio | Proliferación de QR en comercios (según el ensayo; no verificado aquí) |
| Alipay y WeChat Pay, China | QR impreso ligado a la cuenta, dentro de una app que la gente ya usaba | Adopción desde grandes cadenas hasta vendedores ambulantes |
| Bocinas, India | Aviso de voz del pago, rentado al comercio | Paytm reporta unos 15 millones de comercios con suscripción de dispositivo |

En Pix, más de la mitad de los pagos ya inician con un QR de comercio, y pagar a negocios superó a pagar entre personas.

### Por qué CoDi no lo cruzó

- La participación de los bancos fue voluntaria y varios grandes tardaron en integrarlo.
- Los bancos no ganan con él, así que no lo promueven.
- Llegar a CoDi dentro de la app del banco cuesta varios pasos.
- Se quedó en usuarios de ingreso alto. Pix y Sinpe Móvil de Costa Rica sí bajaron a ingreso bajo (Argente et al., NBER).

### Qué tomamos para el producto

Un equipo de hackatón no puede obligar bancos ni repartir subsidios. Sí puede aplicar las palancas que usan las empresas privadas:

| Palanca | En el producto |
| --- | --- |
| Utilidad para un solo jugador | La libreta sirve sin clientes con CoDi |
| Costo cero al lado sensible | El que cobra no paga terminal ni comisión |
| Estar donde ya está la gente | Todo ocurre en WhatsApp |
| Confianza | La chicharra confirma con el webhook, no con una captura |
| Densidad local | Un solo tianguis, no puestos dispersos |
| Bucle entre pares | Compras entre puestos y tandas: cada vendedor cobra y paga |

Lo que no podemos mover es el lado del banco. Para eso contamos con la Circular 9/2026.

## Marco legal

La ley de noviembre no obliga al tianguis a cobrar digital, pero mueve todo lo de alrededor. Lo que sigue viene de notas de prensa y de un despacho, no del texto del Diario Oficial. Hay que verificarlo en la fuente antes de citarlo en el pitch.

### Ley de Economía Digital para Pagos Digitales y Electrónicos

- Publicada en el DOF el 4 de noviembre de 2026 (edición vespertina) y vigente desde el 5. Tiene 22 artículos y 5 transitorios.
- **Comercios:** aceptar medios digitales es voluntario ("podrán implementar", art. 11).
- **Sectores estratégicos:** Hacienda definirá sectores donde el pago digital "podrá ser la única forma de pago" (art. 13). Tiene 15 días hábiles desde la entrada en vigor, lo que por cálculo nuestro cae a fines de noviembre de 2026. No encontramos la lista publicada.
- **Gobierno:** los tres órdenes deben aceptar medios digitales en trámites y servicios.
- **Terminales:** Banxico y la CNBV podrán exigir que quien ofrece terminal de tarjeta acepte también QR. Sin plazo fijado.
- **Efectivo:** la ley no lo elimina. En contingencias se permite efectivo o cheque.
- **Sanciones:** no trae régimen sancionador propio. Tampoco encontramos incentivos fiscales.
- **Comisiones:** ninguna fuente leída menciona topes.

Los medios que reconoce incluyen QR, NFC, tarjetas, transferencias y domiciliación. CoDi y DiMo aparecen como infraestructura existente que la ley busca aprovechar.

### Circular 9/2026 de Banxico

- Publicada en el DOF el 17 de junio de 2026 y vigente desde el 18.
- Modifica las reglas de SPEI para que enviar dinero desde el celular se vea y funcione igual en cualquier banco: por CLABE, por número celular (DiMo) y por QR (CoDi).
- Los participantes de SPEI tienen hasta el 14 de diciembre de 2026 para cumplir.
- Los pasos y tiempos exactos de la pantalla homologada no los tenemos verificados.

El 14 de diciembre es también el día en que el hackatón anuncia resultados.

### Cuenta nivel dos bis

- Regulación de Banxico emitida el 17 de junio de 2026, obligatoria para la banca comercial.
- Recibe hasta 15 mil UDIS al mes, unos 130 mil pesos. El tope anterior de las cuentas nivel dos era de 3 mil UDIS, unos 27 mil pesos.
- De ese total, 12 mil UDIS (unos 105 mil pesos) deben venir de medios de pago digitales.
- Fuente única: una nota de Imagen Radio. No sabemos si pide RFC ni desde cuándo se puede abrir.

### Iniciación de pagos

El esquema que permitiría iniciar un pago a nombre del usuario no está publicado. El organizador estimó fines de 2027. Por eso el cobro es por QR o push y el cliente autoriza en su banco.

### Qué significa para el producto

| Hecho | Uso |
| --- | --- |
| La ley no obliga al tianguis | El producto tiene que convencer por utilidad, no por obligación |
| Las apps de banco se homologan el 14 dic | El primer pago del cliente se vuelve más fácil justo al cierre del piloto |
| Nivel dos bis exige ingresos digitales | El medidor del mes en la libreta |
| Gobierno debe aceptar pago digital | Camino de escala: mercados públicos, con SEDECO como aliado del hackatón |

## Reglas del hackatón

El tema es libre. El único requisito es cobrar con CoDi usando el API de pey y que el proyecto sea legal. Datos leídos de [hackatonmexico.com](https://hackatonmexico.com/) y su página de reglas el 15 de noviembre de 2026.

### Fechas

| Fecha | Qué pasa |
| --- | --- |
| 14 nov 2026 | Arranque |
| 30 nov 2026 | Fecha aproximada de bases de bounties (no verificado) |
| 10 dic 2026, 23:59 CDMX | Cierre de postulación. Se congela la lista de integrantes |
| 12 dic 2026, 23:59 CDMX | Cierre de entregas. No hay entregas tardías |
| 14 dic 2026 | Resultados |

### Entregables obligatorios

- [ ] Nombre y descripción, con cómo usa el API de pey. Máximo 500 palabras
- [ ] Demo pública por enlace, sin invitación. Si pide acceso, incluir credenciales de prueba
- [ ] Video de máximo 3 minutos con un cobro CoDi completo, del mensaje de cobro a la reacción del proyecto
- [ ] Declaración de componentes previos y de terceros
- [ ] Instrucciones de prueba. Máximo 1000 palabras
- [ ] Lista final de integrantes

Opcionales: pitch deck, sitio, métricas y testimonios. El piloto alimenta los dos últimos.

### Rúbrica y cómo se llena

| Criterio | Peso | Cómo lo cubrimos |
| --- | --- | --- |
| Uso de CoDi y del API de pey | 30% | QR y push en producción, reacción a cada estatus del webhook, cobros reales en el video |
| Impacto y relevancia | 25% | Piloto en tianguis con pagos reales contados y testimonios |
| Ejecución técnica | 15% | Firmas HMAC, código de confirmación, estado incierto, interruptor general |
| Experiencia y diseño | 15% | La chicharra y el chat por voz |
| Originalidad | 15% | Punto de cobro sin app ni terminal, sobre WhatsApp, y tanda sin bote |

El desempate se decide primero por el puntaje de uso de CoDi y luego por impacto. Ningún diseño asegura la calificación completa, porque la ponen jueces. El objetivo es no dejar puntos fáciles en ningún criterio.

### Restricciones que nos tocan

- El proyecto debe funcionar en producción. Una integración simulada no cuenta.
- Prohibido cobrar a favor de cuentas que no sean del titular de las credenciales. Cada puesto necesita su propia cuenta pey.
- Prohibido revender el API u ofrecerlo como servicio a terceros, y construir infraestructura de cobros CoDi que compita con él.
- Giros restringidos: préstamos no autorizados, entidades financieras, apuestas, cripto y otros.
- El nombre no puede sugerir que es oficial de pey o de Banco de México. El nombre final tiene que cumplirlo.
- Equipo de 1 a 5 personas.
- El API de pey es gratuito durante el hackatón, con límites de solicitudes.

## Piloto en tianguis

El piloto busca una sola cosa: números reales de un lugar real para el criterio de impacto. De tres a cinco puestos del mismo tianguis, durante las jornadas que quepan antes del 12 de diciembre.

### Por qué un solo tianguis

Cinco puestos juntos comparten clientes. Quien activó CoDi para pagar los tacos ya puede pagar la fruta de al lado. Cinco puestos dispersos no se ayudan entre sí.

### Calendario propuesto

| Semana | Trabajo |
| --- | --- |
| 16 al 22 nov | Elegir tianguis y puestos. Consulta a pey. Varios puestos en el bot. Alta de cuentas pey de cada dueño |
| 23 al 29 nov | Chicharra y libreta listas. Primera jornada con uno o dos puestos |
| 30 nov al 6 dic | Jornadas con todos los puestos. Ajustes. Recoger testimonios |
| 7 al 12 dic | Grabar video, escribir entregables, postular antes del 10 y entregar antes del 12 |

### Qué medimos

| Métrica | De dónde sale |
| --- | --- |
| Puestos activos por jornada | Registro del bot |
| Pagos CoDi: número y monto | Webhooks de pey |
| Clientes distintos y clientes que repiten | Registro de pagos, sin guardar datos personales de más |
| Pagos entre puestos: número y monto | Registro de compras entre puestos |
| Porcentaje de la venta que entra por CoDi | Libreta: CoDi contra efectivo apuntado |
| Días en que el dueño usó la libreta | Registro del bot |
| Cobros que no se completaron y por qué | Estatus del webhook y notas de campo |

Los cobros fallidos importan tanto como los logrados: dicen dónde se atora el cliente la primera vez.

### Condiciones

- Cada dueño participa con su propia cuenta pey y sabe que es una prueba.
- Los testimonios y fotos se usan solo con permiso.
- Hay un tope por cobro. Proponemos 500 pesos durante el piloto.
- El interruptor general queda disponible como freno.
- Alguien del equipo acompaña en sitio la primera jornada de cada puesto.

Si el piloto sale chico, se reporta chico. Tres puestos con veinte pagos reales valen más que una proyección.

## Ideas de la sesión del equipo

El 15 de noviembre el equipo presentó ocho propuestas. La tabla suma la tanda, que no se presentó pero ya estaba en este documento. Casi todas coinciden en el mismo centro: cobrar con CoDi, confirmar con el webhook de pey y avisar al que vende sin que revise su banco. Lo que cambia es lo que cada una pone alrededor. Esta tabla registra qué tomamos; la prioridad y el orden se deciden aparte.

| Propuesta | Presentó | Idea central | Qué tomamos | Dónde queda |
| --- | --- | --- | --- | --- |
| Libreta y Chicharra | Jean | Bot de WhatsApp y app sencilla: cobro con aviso por voz, libreta de efectivo, etiquetas por empleado | Base de este documento | Núcleo |
| Tanda sin bote | Jean | Tanda donde cada integrante paga directo a la cuenta de quien tiene el turno; nadie guarda el dinero | Reglas de la sección Tanda | Depende de que pey la autorice por escrito |
| ElvIA | Joahan Morales | Conector universal: un pulpo que se conecta a cualquier negocio (software, máquinas de monedas, impresoras) y le arma una app por voz | Inventario dictado y validado con foto; rango de precio para el regateo; mapa de puestos vigentes; recomendación de qué productos aceptar sin red | Por priorizar. Las máquinas y el SDK quedan fuera del tianguis |
| Sello | Fernando Vargas | Pantalla que solo dice "ya te pagaron", en celular reciclado o e-ink | Las dos versiones de la chicharra y el problema de quien atiende sin acceso al banco | Integrado en la chicharra |
| Palomita | Diana Delgadillo | Sello verificado en cada pago y una "tarjetita" del vendedor que el comprador encuentra después en sus movimientos | Volver a encontrar al puesto desde el pago; índice de clientes que repiten | Por verificar qué deja ver el concepto del cobro en la app del banco |
| Hoy No Fío, Mañana Sí | Eduardo Guzmán | Un solo número de WhatsApp para todos los tianguis; la asociación civil de cada tianguis da las altas; padrón de SEDECO | Un número para todos los puestos; la asociación como puerta de entrada; contenido y entrevistas como estrategia de adopción | Alta y adopción del piloto |
| Red de negocios | Dylan Martínez | App para comprador y negocio: mapa con horarios, pedido con anticipo, descuentos cruzados entre puestos vecinos, gastos por voz | Apartado con anticipo; alianzas entre puestos; gastos por voz o foto de ticket | Por priorizar |
| Invita al negocio | Mauro Morales | El cliente invita al puesto con un QR que da puntos y una guía paso a paso para activar CoDi | Guía de activación por banco; referidos | Por priorizar. Los puntos necesitan reglas claras |
| Terminal física | Cristopher Molina | Aparato propio que genera el QR, sin comisión | La bocina y la pantalla barata | Extra, después del software |

### Cada feature contra la rúbrica

Pesos de la sección 11.2 de las reglas: CoDi 30%, impacto 25%, técnica 15%, experiencia 15%, originalidad 15%. Calificación nuestra, no del jurado: A = cumple fuerte (3), M = cumple en parte (2), B = aporta poco (1), · = no aporta (0). El score es el promedio ponderado llevado a escala de 10. Sirve para ordenar, no como predicción.

Dos reglas para no inflar: CoDi sale alto solo si la feature usa CoDi de una forma nueva (push, link, otro tipo de cobro o una acción tras el pago), no si solo muestra o registra el pago. Impacto sale alto solo si el problema está documentado u observado por el equipo; si es hipótesis, sale medio.

| # | Feature | Presentó | CoDi | Impacto | Técnica | Experiencia | Originalidad | Score /10 | Riesgo de reglas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Compras entre puestos | Jean | A | A | A | M | A | 9.5 | Alto en encargo, medio en pedido repartido (términos de pey 3.3 y 5.2 d) |
| 1 | Tanda sin bote | Jean | A | A | A | M | A | 9.5 | Muy alto: términos de pey 3.3 y Anexo C.1 |
| 3 | Máquinas de monedas | Joahan Morales | A | M | A | A | A | 9.2 | · |
| 4 | Cartones que cobran (QR fijo que no vence) | Jean | A | A | M | A | M | 9.0 | Bajo: el cliente inicia el pago al escanear |
| 5 | Paga por alguien (link que paga otra persona a distancia) | Jean | A | M | M | A | A | 8.7 | Bajo: lo abre quien paga. Por verificar la comisión de tarjeta |
| 6 | Cobro QR/push con webhook y aviso | Todos; base de Jean | A | M | A | A | B | 8.2 | · |
| 7 | Apartado con anticipo | Dylan Martínez y Joahan Morales | A | M | M | M | M | 7.7 | Medio: devoluciones |
| 8 | Guía para activar CoDi | Mauro Morales | M | A | B | A | M | 7.5 | · |
| 9 | Tarjetita del vendedor | Diana Delgadillo | M | M | B | A | A | 7.2 | Por verificar: qué muestra el banco |
| 9 | Cobro sin red | Joahan Morales | M | M | A | B | A | 7.2 | Alto: roza crédito |
| 11 | Pantalla en celular reciclado | Fernando Vargas | B | M | M | A | M | 6.2 | · |
| 11 | Pagos a proveedores y empleados | Adrián Balderas | M | M | M | B | M | 6.2 | Medio |
| 11 | Mapa de puestos vigentes | Joahan Morales y Dylan Martínez | B | M | M | M | A | 6.2 | Privacidad: nunca mostrar ventas |
| 14 | Libreta | Jean | B | A | M | M | B | 6.0 | · |
| 15 | Inventario por voz y regateo | Joahan Morales | B | M | M | M | M | 5.7 | · |
| 16 | Pantalla e-ink | Fernando Vargas, con la terminal de Cristopher Molina | B | B | M | A | M | 5.3 | · |
| 17 | Bocina | Jean y Adrián Balderas | B | M | B | A | B | 5.2 | · |
| 17 | Teclado tipo calculadora del vendedor | Jean y Adrián Balderas | B | M | B | A | B | 5.2 | · |
| 19 | Alta por asociación civil | Eduardo Guzmán | · | A | · | M | M | 4.5 | · |
| 20 | Etiquetas por empleado | Jean | · | M | B | M | B | 3.7 | · |
| 21 | Contenido y entrevistas | Eduardo Guzmán | · | A | · | · | M | 3.5 | · |
| 22 | Gastos y pronósticos | Dylan Martínez y Jean | · | M | B | B | B | 3.2 | · |

Cómo leerla:

- El cobro (#6) va primero aunque no encabece la tabla: todo lo demás depende de él.
- La libreta y el contenido salen bajos porque la rúbrica no los mide directo. La libreta hace que el dueño use el bot los días sin CoDi, y el contenido produce las métricas reales que pide el criterio de impacto.
- Un score alto con riesgo alto no cuenta hasta que pey responda por escrito.

Comentarios de la sesión que afectan decisiones:

- **Originalidad** (Cristopher Molina y Jean). Un bot de cobro por WhatsApp es lo que pey sugiere y lo van a hacer muchos equipos. Lo que nos separa: la pantalla reciclada, la comunidad entre puestos y el contenido con vendedores reales.
- **Foco del demo.** Son tres minutos. Juntar terminal, finanzas e inventario en el mismo video diluye el mensaje.
- **Alcance** (Eduardo Guzmán). Hubo voces para quitar SPEI e inventario del MVP y mantener "quiero vender y alguien me quiere pagar".
- **Calculadora** (Jean y Adrián Balderas). Una interfaz tipo calculadora, como en China, es lo más familiar para quien no usa apps.
- **Pagos a proveedores y empleados** (Adrián Balderas). Se suman a las compras entre puestos para que el negocio pueda rastrear todo su dinero.
- **Cuenta intermedia.** Recibir en una cuenta nuestra y reenviar al vendedor queda descartado: es concentración de pagos y nos volvería fintech.
- **Cobro sin red** (Joahan Morales). Un push enviado al volver la señal se puede rechazar. Solo tiene sentido para montos chicos, como una copia de un peso.

## Enfoques considerados

Elegimos la chicharra, la libreta y la capa de comunidad, con piloto en tianguis. Es la combinación que cubre los cinco criterios con el menor alcance.

| Enfoque | Qué era | Decisión |
| --- | --- | --- |
| App para consumidores | Una app para quien paga | Descartado en la sesión presencial. Quien paga usa la app de su banco |
| La chicharra | Pantalla con QR y aviso de voz | **Elegido.** Lo sugirió el organizador y usa QR, push y webhook |
| La libreta | Apuntar efectivo, corte y medidor | **Elegido.** Da utilidad sin clientes con CoDi |
| El tianguis como red | Tablero de densidad para la mesa directiva | Se queda como métrica del piloto, no como producto |
| Cobranza que se repite | Cuotas, renta, colegiaturas | Descartado. Es otro usuario y otro producto |
| Mercados públicos con SEDECO | Mismo producto para locatarios | Plan de escala en el pitch. No se integra con gobierno en cuatro semanas |
| El fiado | Apuntar deudas y cobrarlas por CoDi | En espera. Roza "préstamos no autorizados"; requiere preguntar a pey. El modo sin red de ElvIA (pagarés con tope bajo) cae en la misma pregunta |
| Conector universal (ElvIA) | Conectar software, máquinas de monedas e impresoras a CoDi | Fuera del tianguis. Se puede mandar como proyecto aparte |
| Cuenta intermedia | Una cuenta nuestra que recibe y reenvía al vendedor | Descartado. Concentración de pagos |
| Terminal física | Aparato propio con QR | Extra. Primero la pantalla en celular reciclado |
| Comunidad | Compras entre puestos y tanda sin bote | **Elegido**, por partes. Compras entre puestos va al piloto; la tanda queda en demo porque cada integrante necesita su cuenta pey |

## Riesgos y preguntas abiertas

El riesgo mayor es de reglas, no técnico: un bot que genera cobros para varios comerciantes puede leerse como ofrecer el API a terceros.

| Riesgo | Qué hacemos |
| --- | --- |
| pey considera que varios puestos viola sus reglas | Preguntar por escrito en Discord antes de construir. Si dicen que no, el piloto corre con un puesto por instancia y credenciales propias |
| Los dueños no logran abrir su cuenta pey a tiempo | Empezar las altas en la primera semana. Acompañar el trámite |
| Los clientes no tienen CoDi activo | Guía corta por banco que el dueño puede enseñar. Contar estos casos como dato |
| Sin datos en el tianguis | La chicharra avisa que no hay conexión. Probar la señal del lugar antes de elegirlo |
| La tanda se lee como captación de ahorro o como concentración de pagos | Nadie retiene dinero y cada pago va directo al turno. Pedir visto bueno a pey antes de mostrarla |
| Alguien imita el sonido de la chicharra | Confirmación triple: pantalla con hora y referencia, voz y chat |
| Límites de solicitudes del API gratuito | Consulta de estatus moderada. Depender del webhook, no de preguntar a pey |
| Datos legales mal citados en el pitch | Leer la ley y la circular en el DOF antes de usarlas |
| Muchos equipos con el mismo bot de WhatsApp | Diferenciar con la pantalla reciclada, la comunidad entre puestos y evidencia de campo |
| Acceso a la API de WhatsApp lento sin empresa verificada en Meta | Probar el canal en la primera semana; la app sirve de respaldo para el demo |

### Preguntas por resolver

- [ ] ¿Qué tianguis y qué puestos? Falta definir día, lugar y quién hace el contacto
- [ ] ¿pey autoriza por escrito el modelo de varios puestos, cada uno con sus credenciales?
- [ ] ¿pey acepta la compra entre puestos (cobro propio de quien ya pagó el pedido) y la tanda con pago directo al turno?
- [ ] ¿Qué necesita un dueño de puesto para abrir cuenta en pey, y cuánto tarda?
- [ ] ¿Hay bounties o categorías opcionales que convenga atacar? Las bases saldrían hacia el 30 de noviembre
- [ ] ¿Hacienda ya publicó los sectores estratégicos?
- [ ] ¿La cuenta nivel dos bis pide RFC y ya se puede abrir?
- [ ] ¿pey tiene un plan de alta solo con CURP? Se dijo de palabra, con tope de unos 130 mil pesos al mes. Pedirlo por escrito
- [ ] ¿Qué ve el comprador en su app del banco: el concepto del cobro y el nombre del puesto? Define si la "tarjetita" de Palomita es posible
- [ ] ¿Alguna asociación civil de tianguis quiere ser la puerta de alta del piloto?

## Fuera de alcance

- Aparato propio como requisito. El ESP32 es un extra para el video.
- Pagos con NFC. Dependen de la iniciación de pagos, sin fecha antes de 2027.
- Cualquier forma de crédito, préstamo o puntaje crediticio.
- Guardar o mover dinero. El producto nunca lo toca.
- Una app para quien paga.
- Reportes fiscales o facturación.
- Integración con gobierno o con mercados públicos.
- Llamada de voz.
- Mandado y red de puntos comunitarios, que se quedan en el pitch.
- Penas, intereses o cargos automáticos en la tanda.

## Referencias

Separadas por qué tanto las revisamos. Las cifras de la segunda lista vienen de resultados de búsqueda y hay que abrir la fuente antes de citarlas.

### Leídas completas

- [Hackatón México 2026](https://hackatonmexico.com/) y su [reglamento](https://hackatonmexico.com/reglas). Las secciones 12 a 15 del reglamento no se verificaron literalmente.
- [Entra en vigor la Ley de Economía Digital: qué cambia](https://www.fintechexpert.mx/p/entra-en-vigor-la-ley-de-economia), FintechExpert, 5 nov 2026
- [Se publica la Ley de Economía Digital para Pagos Digitales y Electrónicos](https://basham.com.mx/en/se-publica-la-ley-de-economia-digital-para-pagos-digitales-y-electronicos/), Basham, 5 nov 2026
- [El 14 de diciembre cambiarán las transferencias en México](https://www.informabtl.com/pagos-qr-mexico-14-diciembre-2026-pey-codi/), InformaBTL, 4 nov 2026. Gira alrededor de pey; tratar como material comercial
- [Pequeños negocios podrán recibir hasta 105 mil pesos en pagos digitales](https://www.imagenradio.com.mx/finanzas/pequenos-negocios-podran-recibir-hasta-105-mil-pesos-pagos-digitales-banxico), Imagen Radio, 18 jun 2026
- Transcripción de la sesión con el organizador en el hackatón presencial (archivo del equipo)
- Transcripción de la sesión de ideas del equipo, 15 nov 2026, y las presentaciones Sello y ElvIA (archivos del equipo)
- Ensayo "Ecological Thresholds in Digital Ecosystems" (archivo del equipo, sin datos propios)

### Encontradas en búsqueda, sin leer completas

- [Drivers of Digital Payment Adoption: Lessons from Brazil, Costa Rica, and Mexico](https://www.nber.org/papers/w34280), Argente et al., NBER
- [Why some digital payment systems replace cash and others don't](https://voxdev.org/topic/finance/why-some-digital-payment-systems-replace-cash-and-others-dont), VoxDev
- [Pix by the Numbers Q1 2026](https://insight.matera.com/pix-by-the-numbers-q1-2026), Matera
- [How Brazil's central bank built Pix](https://paymentexpert.com/2026/08/13/how-brazil-central-bank-built-pix/), Payment Expert
- [Behind the struggle of Mexico's CoDi](https://www.vixio.com/insights/pc-behind-struggle-mexicos-codi), Vixio
- [¿Por qué fracasó CoDi?](https://dplnews.com/por-que-fracaso-codi-pagos-qr-mexico/), DPL News
- [Notas sobre CoDi](https://mexicobusiness.news/tag/codi?page=1), Mexico Business News
- [Estado de la implantación de CoDi](https://www.banxico.org.mx/sistemas-de-pago/codi-avances-banco-mexico.html), Banco de México
- [City Tech: pagos con QR en China](https://www.lincolninst.edu/publications/articles/city-tech-7/), Lincoln Institute
- [Sound boxes solve a digital payment pain point](https://www.warc.com/content/feed/sound-boxes-solve-a-digital-payment-pain-point/en-GB/8039), WARC
- [Indian fintechs amplify sound box pitches to woo merchants](https://techcrunch.com/2023/09/04/indian-fintechs-amplify-sound-box-pitches-to-woo-merchants), TechCrunch
- [NPCI to roll out unified soundbox infrastructure](https://inc42.com/buzz/npci-to-roll-out-unified-soundbox-infrastructure-for-merchants-report/), Inc42
- [Banxico gives SPEI participants until 14 December](https://clearingpost.com/insights/banxico-gives-spei-participants-until-14-december-to-standardise-codi-and-dimo-f/), Clearing Post
- [Banxico estandariza la experiencia de transferencias móviles en SPEI](https://www.fintechexpert.mx/p/banxico-guia-transferencias-moviles-spei-dimo-codi), FintechExpert

### Fuentes primarias por leer

- [Ley de Economía Digital en el DOF, 4 nov 2026](https://dof.gob.mx/nota_detalle.php?codigo=5803017&fecha=04/11/2026)
- [Circular 9/2026 en el DOF](https://sidof.segob.gob.mx/notas/docFuente/5790862)
- [Documentación del API de pey](https://docs.pey.mx)

### Citadas por el ensayo

- Rochet, J.-C. y Tirole, J. (2003). Platform Competition in Two-Sided Markets. Journal of the European Economic Association, 1(4), 990-1029.
- Stephens, P. A., Sutherland, W. J. y Freckleton, R. P. (1999). What is the Allee effect? Oikos, 87(1), 185-190.
- Evans, D. S. y Schmalensee, R. (2006). Catalyst Code. Harvard Business School Press.
