# Libreta y Chicharra: experiencia de producto

Actualizado: 16 de noviembre de 2026

## Propósito y estado

Este documento recoge la experiencia discutida para Libreta y Chicharra y complementa [producto.md](./producto.md). Está dirigido al equipo que definirá los flujos, construirá el MVP y acompañará el piloto. No sustituye el documento original ni describe funcionalidad ya implementada.

El punto de partida es una persona que vende ropa o juguetes a precio fijo en un tianguis y tiene un solo celular con WhatsApp. Hasta el 15 de noviembre la persona de referencia vendía frutas y verduras; se cambió porque el precio fijo permite cobrar con cartones. WhatsApp es la entrada principal. Una app opcional forma parte del MVP de un mes y permite cobrar y consultar la misma información sin tener que conversar.

Usamos tres niveles de definición:

- **Acordado:** decisiones expresas de la conversación y el flujo aceptado.
- **Propuesto:** reglas concretas recomendadas para completar ese flujo, todavía ajustables.
- **Por verificar:** capacidades de proveedores, condiciones operativas y datos que requieren evidencia.

Los montos, referencias y mensajes de los ejemplos son ilustrativos. No representan pagos realizados.

## 1. Qué cambia respecto de producto.md

Estas son las actualizaciones de alcance para esta experiencia. Las demás restricciones del documento original se conservan mientras no se resuelvan explícitamente.

| Tema | Propuesta original | Dirección de esta experiencia |
| --- | --- | --- |
| Usuario piloto | Puestos de distintos giros | Persona que vende a precio fijo en un tianguis (ropa, juguetes) |
| Forma principal de cobro | Un QR por venta | Cartones con QR fijo para una pieza; cobro dictado para canasta mixta o regateo |
| Dispositivo | WhatsApp y una pantalla en otro celular o tablet | Un solo teléfono es suficiente; segundo dispositivo no obligatorio |
| Canal principal | Bot de WhatsApp | WhatsApp como acceso a agentes que ejecutan y siguen trabajo |
| App para quien vende | Sin app nueva | App opcional incluida en el MVP de un mes |
| Cobros simultáneos | Pantalla centrada en un cobro | Solicitudes independientes que pueden confirmarse en distinto orden |
| Libreta | Apuntes individuales | También captura de efectivo por lotes |
| Comunidad | Compras entre puestos en piloto y posible demo de tanda | Compras en conjunto entre puestos dentro del MVP, sujetas a confirmación de pey; tandas y mandado diferidos |
| Sonido | Aviso hablado desde la pantalla | Confirmación visible siempre; audio según capacidades comprobadas |
| Segunda pantalla | Celular o tablet en el mostrador | Opcional: celular reciclado o e-ink, para que quien atiende vea el pago sin tener el banco del dueño (ver sección 3) |

Libreta y Chicharra son los nombres de las funciones del producto. El nombre de la carpeta `barb` no es una decisión de marca. No se define aquí un nombre comercial adicional.

El proyecto de prueba `codi-informal` se revisó como referencia de experiencias y precauciones. No es una decisión de reutilizar su arquitectura, sus componentes ni su restricción de WhatsApp sin frontend.

## 2. Persona y contexto del piloto

**Acordado:** el primer usuario de referencia vende a precio fijo en un tianguis (ropa, juguetes, "todo a $20"), ya utiliza WhatsApp y dispone de un teléfono. Debemos contemplar equipos antiguos que todavía ejecuten una versión compatible de WhatsApp.

**Supuesto de trabajo:** una persona es responsable de cobrar. Falta observar si esa misma persona pesa y embolsa, o si existe un relevo con un familiar. No se diseñan todavía cajas múltiples ni permisos de empleados.

### Trabajo principal

Cuando el cliente escoge una pieza, la persona necesita que pague sin dejar de atender. Cuando escoge varias, necesita cobrar el total, distinguir si realmente recibió el pago y seguir atendiendo. Al terminar la jornada quiere consultar lo que registró sin hacer las sumas a mano.

Consecuencias para el diseño:

- Una pieza se cobra con el cartón de su precio. Una canasta mixta se cobra por su total. No se exige capturar cada prenda.
- La etiqueta de la venta es opcional. Cada venta recibe una referencia corta automática.
- No se requiere catálogo ni control de inventario. Cada cartón funciona como producto para el corte.
- El efectivo puede registrarse durante la venta o al bajar la fila.
- Se contempla sol, ruido, manos ocupadas, interrupciones y señal irregular.

El piloto de tres a cinco puestos de un mismo tianguis sigue siendo una propuesta de `producto.md`, no una muestra reclutada. Falta definir lugar, jornadas y participantes.

## 3. Un producto, dos formas de usarlo

### WhatsApp: acceso principal

Un contacto permite pedir tareas por texto o, de forma opcional, por nota de voz:

- «Cobra 87.50».
- «Apunta tres ventas en efectivo: 50, 80 y 35».
- «¿Cuánto llevo hoy?».
- «Revisa el cobro 042».

Las frases son ejemplos, no una lista cerrada de comandos que haya que memorizar. Los botones pueden facilitar el descubrimiento de acciones. Ninguna tarea esencial depende de la voz.

La venta básica debe poder completarse en WhatsApp, sin instalar ni abrir obligatoriamente la app.

### App: mostrador opcional

La app no es otro chat. Su organización propuesta tiene tres espacios:

| Espacio | Trabajo que facilita |
| --- | --- |
| Cobrar | Capturar monto, revisar, autorizar y mostrar el QR y su estado |
| En curso | Distinguir solicitudes pendientes, pagos recibidos y casos por resolver |
| Libreta | Consultar registros, revisar lotes de efectivo, corregir y ver el corte |

WhatsApp y la app pertenecen al mismo negocio y muestran las mismas ventas, solicitudes y registros. Abrir la app o consultar un cobro nunca crea otra solicitud.

Un enlace desde WhatsApp debe llevar al cobro concreto después de la autenticación necesaria. Un enlace o identificador difícil de adivinar no sustituye el control de acceso.

**Por definir:** web ligera o app nativa. La web ligera es la recomendación inicial, no una elección tecnológica cerrada. Si el aviso hablado con el teléfono bloqueado resulta indispensable, hay que comprobar esa capacidad antes de elegir.

**Propuesto:** capturar el monto con un teclado tipo calculadora. Es la interfaz que ya conoce quien no usa apps, y en la sesión del equipo fue la más mencionada.

**Acordado:** la app tiene una sección Cartones: crear un cartón (nombre y precio), imprimirlo y ver sus ventas del día. Detalle en `producto.md`, sección "Cartones que cobran".

### Pantalla del puesto: tercera forma, opcional

Viene de la propuesta Sello. Es una vista de solo lectura que muestra el último pago confirmado: «PAGADO $80», hora, folio corto y conteo del día. Corre en un celular viejo sobre un soporte o, como versión premium, en una pantalla e-ink con su propio chip.

Resuelve un caso que el teléfono único no cubre: el dueño no le da su contraseña al hijo o al empleado. La pantalla no tiene la llave de pey ni acceso al banco, así que puede quedarse con quien atiende. No crea cobros ni corrige registros.

**Por verificar en campo:** si quien atiende es otra persona con frecuencia, y si el dueño acepta dejar un segundo equipo en el puesto.

## 4. Responsabilidades de los agentes

**Acordado:** la experiencia se apoya en agentes que siguen tareas, no solo en un chatbot que contesta mensajes.

- **Chicharra** sigue las solicitudes aprobadas, comunica cada pago confirmado e identifica pendientes y excepciones.
- **Libreta** registra cada pago digital confirmado una sola vez, acepta efectivo y prepara resúmenes.

La recomendación es una sola identidad frente al comerciante. No se requieren dos contactos, personalidades ni conversaciones. Estas responsabilidades tampoco obligan a implementar varios agentes independientes.

### Acuerdo de autoridad propuesto

| Acción | Autoridad |
| --- | --- |
| Interpretar texto o voz y preparar un cobro | Automática; mostrar monto interpretado |
| Crear una solicitud de pago | Solo después de aprobación explícita y el código de un solo uso previsto en `producto.md` |
| Seguir una solicitud aprobada y consultar su estado | Automática, dentro de los límites del proveedor |
| Registrar un pago digital confirmado | Automática y sin duplicar el movimiento |
| Preparar un lote de efectivo | Automática; mostrar interpretación antes de guardar |
| Guardar o corregir efectivo | Por instrucción del comerciante; sin código bancario |
| Preparar un corte | A petición; un horario automático requeriría acuerdo previo |
| Reembolsar, transferir o contactar clientes | No permitido de forma autónoma en este MVP |

El agente interpreta y coordina. La integración de pagos y las reglas deterministas establecen si llegó dinero. Ni un modelo, ni una captura, ni una marca de entrega de WhatsApp pueden declarar pagada una solicitud.

«Deja de recordarme» detiene recordatorios opcionales, no la conciliación ni el registro de pagos entrantes. El interruptor general pausa cobros nuevos y conserva el seguimiento de los anteriores.

## 5. Venta con cartón

**Acordado:**

1. El cliente escanea el cartón de la pieza que escogió, con la app de su banco.
2. Ve el nombre del puesto y el monto, y autoriza.
3. Con la confirmación de pey, la bocina pregona monto, cartón y referencia, y la app o el chat lo muestran.
4. Libreta registra el pago bajo ese cartón, una sola vez.

El QR del cartón es fijo y no vence, así que un mismo cartón recibe muchos pagos. Cada pago se distingue por su transacción, no por el QR. Si nadie oyó el pregón, el pago no se da por recibido: un QR falso pegado encima cobra a otra cuenta y nunca suena.

**Por verificar:** que pey permita usar el mismo QR por semanas y qué texto del concepto ve el cliente en cada banco.

## 5b. Canasta mixta o regateo: del total al registro

1. La persona suma la canasta o cierra el precio regateado.
2. Escribe o dicta «Cobra 87.50», o introduce el monto en la app.
3. El producto muestra «Vas a cobrar $87.50», la referencia y una etiqueta opcional. Si hay ambigüedad, pide aclaración antes de continuar.
4. La persona autoriza con el mecanismo de confirmación previsto. No se elimina el código para simplificar la demo.
5. Se crea una solicitud identificable y se muestra su QR, monto y referencia.
6. El cliente escanea y autoriza en la app de su banco. No necesita una app del producto ni escribir al contacto de WhatsApp.
7. Chicharra sigue el cobro aunque la persona cambie de chat o cierre la app.
8. Tras la confirmación verificada de pey, se informa «Recibiste $87.50 · Venta 042», con hora y referencia.
9. Libreta registra la transacción una sola vez y ambas superficies reflejan el resultado.

La pantalla de una venta nueva no debe parecer pagada por conservar el éxito de la anterior. «Solicitud recibida» y «Cobro creado» tampoco equivalen a «Pago recibido».

### El lado del cliente

Aunque no controlamos la interfaz del banco, sí debemos explicar qué escanear y cómo reconocer al destinatario y el monto. Si no logra activar CoDi o escanear, se ofrece orientación breve y la posibilidad de elegir efectivo.

Nunca se piden contraseñas, NIP, códigos bancarios ni acceso a la banca del cliente. Un problema en su banco no autoriza a marcar el cobro como pagado.

**Ideas de la sesión del equipo, sin decidir:**

- Guía corta para activar CoDi por banco, que el cliente abre desde un QR del puesto (propuesta Invita al negocio).
- Que el comprador pueda volver a encontrar el puesto desde el movimiento en su banco, sin pedir teléfono ni redes (propuesta Palomita). Depende de lo que el banco muestre del concepto del cobro; está por verificar.

## 6. Cobros asíncronos y efectivo por lotes

Los cobros son independientes. La persona puede empezar otra venta mientras sigue una anterior, sin que eso implique recomendar entregar mercancía antes de la confirmación.

```text
Venta 042 · $87.50 -> QR A -> pendiente
Venta 043 · $87.50 -> QR B -> pendiente
                         |
pey confirma QR B -------+
        |
        +-> Chicharra identifica venta 043
        +-> Libreta registra su transacción una vez
        +-> Venta 042 sigue pendiente
```

El emparejamiento se hace por identidad de solicitud, no por monto, orden de llegada ni supuesto nombre del comprador. Las confirmaciones necesarias para entregar mercancía se comunican individualmente, sin esperar un resumen por lote.

En WhatsApp se evita enviar mensajes que empujen el QR fuera de la vista durante el escaneo. «Estado» recupera una solicitud existente, no genera otra. En la app, En curso evita buscar cada QR entre mensajes.

### Captura de efectivo

**Propuesta:** para «Apunta tres ventas: 50, 80 y 35», Libreta presenta las tres entradas y el total de $165 antes de guardar. La persona puede corregir la interpretación o guardar el lote.

Si solo recuerda «Vendí 300 en efectivo mientras había fila», se registra una entrada agrupada de $300. No se inventan tickets ni se presenta esa entrada como una sola venta real o como varias ventas conocidas.

Se pueden agrupar entradas, resúmenes y consultas. No se agrupan las identidades de pagos digitales ni se retrasa su confirmación.

## 7. Estados y excepciones

Separar venta, solicitud y pago permite registrar que una venta se resolvió en efectivo sin afirmar que el QR dejó de aceptar dinero. Los nombres siguientes son estados de experiencia propuestos, no un catálogo de estados confirmado de pey.

| Situación | Qué comunica el producto | Regla |
| --- | --- | --- |
| Borrador | Monto por revisar y aprobar | Todavía no existe solicitud de pago |
| Creación incierta | «No sabemos si se creó el cobro. Lo estamos revisando» | Recuperar antes de repetir; impedir el reintento ambiguo |
| Solicitud creada | «Esperando pago» y referencia | No contar como recibido |
| Información desactualizada | Última actualización y aviso de conexión | No confundir con rechazo ni fracaso |
| Pago confirmado | Monto recibido, hora y referencia | Solo con evidencia verificada del proveedor |
| Vencimiento o rechazo confirmado | Estado comunicado por la integración | No inferirlo solo por tiempo transcurrido |
| Caso por resolver | Qué ocurrió y a qué venta corresponde | No ocultarlo ni resolverlo moviendo dinero automáticamente |

El original propone bloquear cobros nuevos ante una creación incierta. Se conserva esa guarda mientras no exista una recuperación segura; la concurrencia aplica a solicitudes ya identificadas, no elimina este bloqueo. Queda por precisar su alcance operativo sin perjudicar otras ventas.

### Respuestas propuestas a errores frecuentes

| Caso | Respuesta esperada |
| --- | --- |
| El cliente muestra una captura | Consultar la solicitud; no usar la imagen como confirmación |
| Dos compras tienen el mismo total | Distinguirlas por QR, referencia y etiqueta opcional |
| El monto era incorrecto antes de aprobar | Permitir corregir el borrador |
| El monto era incorrecto después de crear | Explicar las opciones reales de cancelación o reemplazo; no editar en silencio una solicitud emitida |
| El cliente decide pagar en efectivo | Vincular el efectivo a la venta y mantener visible el posible pago digital pendiente |
| Llega el pago digital después del efectivo | Registrar lo recibido y señalar posible cobro doble para resolución; no sumar otra venta |
| Hay dos pagos reales para un QR | Conservar ambos movimientos y señalar el posible exceso; no descartar el segundo como webhook repetido |
| Se repite una notificación del mismo pago | No crear otra entrada en Libreta |
| Se interrumpe la conexión | Recuperar la solicitud existente al volver, sin repetir el cobro |

Un reembolso real y una corrección contable son acciones distintas. El MVP no promete reembolsos automáticos ni cancelaciones que pey no haya confirmado.

## 8. Libreta y cierre de jornada

La promesa es «saber cuánto llevas registrado», no conocer todas las ventas, la utilidad ni el saldo bancario.

El corte propuesto separa:

- Efectivo registrado, incluidas entradas agrupadas claramente identificadas.
- Pagos digitales confirmados.
- Solicitudes pendientes y estados inciertos, fuera del total recibido.
- Casos por resolver, como un pago digital posterior al efectivo.

El total de dinero registrado como recibido no se presenta como total de ventas cuando contiene pagos dobles o movimientos pendientes de clasificar. Los conteos distinguen ventas conocidas, apuntes agrupados y transacciones digitales.

El efectivo permite deshacer o corregir un error. Un pago digital confirmado no se borra ni se reescribe como si nunca hubiera ocurrido; una aclaración o corrección queda vinculada al movimiento.

**Por definir:** zona horaria, corte de jornada y tratamiento de pagos tardíos tras el cierre. La propuesta es conservar la hora efectiva del pago y su vínculo con la venta original, haciendo visible cualquier actualización posterior al corte.

Los gastos no se incluyen como compromiso de este MVP. Falta decidir si merecen una primera captura simple. Sin gastos y costos completos no se muestra «ganancia».

Si se conserva un acumulado mensual, será secundario y opcional: solo cuenta lo registrado por el producto. El objetivo lo configura el comerciante; no se deduce un límite bancario o legal ni se muestra cuánto puede seguir recibiendo en su cuenta.

## 9. Compras en conjunto entre puestos

**Acordado:** los locatarios pueden comprar juntos. Cuando alguien va a surtirse, por ejemplo a La Merced, otro puesto le encarga producto, le manda el dinero y lo recibe en el tianguis.

Para quien compra es un cobro como cualquier otro, con otro destinatario: en lugar de un cliente, cobra a un vecino del tianguis. Para quien encarga es un pago desde la app de su banco. Ninguno de los dos instala nada nuevo.

**Flujo propuesto:**

1. Quien va a surtirse avisa a su grupo de puestos y pone hora de cierre.
2. Cada vecino escribe qué encarga y cuánto calcula que cuesta.
3. Quien compra revisa cada encargo y lo autoriza con su código. Sale un cobro CoDi por notificación al celular del vecino.
4. El vecino paga en la app de su banco. La confirmación llega a los dos.
5. Antes de salir, quien compra ve su lista: encargos pagados, con producto y monto. Los no pagados quedan fuera.
6. Al regresar marca cada encargo como entregado y el vecino confirma que lo recibió.

Estados propuestos de un encargo: pedido, cobro enviado, pagado por entregar, entregado, con diferencia por arreglar.

**Reglas propuestas:**

- Un cobro por encargo y por vecino, ligado por identidad de solicitud, igual que las ventas.
- Los grupos se forman por invitación entre puestos que ya se conocen. No hay directorio abierto.
- Lo recibido por encargos se muestra en la Libreta separado de las ventas y fuera del corte de ventas del día.
- Si el precio real fue distinto, el producto muestra la diferencia y ofrece crear un cobro nuevo por lo que falta. Lo que sobra se devuelve entre ellos; no hay reembolso automático.
- El producto registra y avisa. No garantiza la entrega ni decide disputas.

**Propuesto en la sesión del equipo:** usar el mismo flujo para pagar a proveedores cercanos y a empleados, y para descuentos cruzados entre puestos vecinos. Sin decidir alcance.

**Por verificar:**

- Que pey no considere esto concentración de pagos: quien compra recibe en su propia cuenta dinero de varios puestos antes de comprar.
- Vigencia mínima de 360 segundos en la notificación de cobro: un encargo hecho la víspera necesita una vigencia mayor o un recordatorio con cobro nuevo.
- Si quien encarga necesita cuenta pey. La propuesta es que no: solo paga. La necesita quien cobra.
- Tope por encargo, distinto al tope por venta.

## 10. Alta, alertas, privacidad y recuperación

### Primer uso

La entrada propuesta comienza en WhatsApp. Antes del primer cobro se explican las responsabilidades de Libreta y Chicharra, quién recibe el dinero y qué cuenta está conectada.

**Propuesto (Hoy No Fío, Mañana Sí):** un solo número de WhatsApp para todos los puestos, con un alta por puesto. La asociación civil de cada tianguis podría ser la puerta de entrada del alta, porque ya aprueba a los oferentes. Falta encontrar una que quiera.

Las condiciones reales de alta, verificación, comisiones y límites deben mostrarse antes de operar. Cada puesto usa su propia cuenta y credenciales según las restricciones del documento original. El permiso para atender varios puestos sigue pendiente de confirmación escrita por pey.

La app se vincula al mismo negocio, sin crear otra libreta. Una práctica, si se ofrece, debe estar rotulada como simulación y nunca parecer un comprobante real.

### Alertas y teléfono único

WhatsApp ofrece la notificación normal como base. No se promete pronunciar automáticamente «Recibiste 85 pesos» con WhatsApp en segundo plano o el teléfono bloqueado. Una nota de audio puede requerir reproducción manual.

La app puede ofrecer sonido cuando la plataforma lo permita y la persona lo active. Su uso principal propuesto es este aviso: el teléfono en altavoz o conectado a una bocina, como en China, para que la persona siga atendiendo. Conviene que funcione con bocinas Bluetooth comunes. Debe existir siempre una confirmación visual equivalente, con monto y referencia.

Falta definir la prioridad entre alertas de la app y WhatsApp para evitar anuncios duplicados confusos. Ningún sonido aislado acredita un pago. El seguimiento en el servidor no depende de que la pantalla permanezca abierta.

### Equipos antiguos y conexión

- Texto corto y controles fáciles de tocar; montos legibles al sol y con texto ampliado.
- Ninguna operación esencial requiere animación, voz, NFC o segundo dispositivo.
- QR legible sin imágenes innecesariamente pesadas.
- Estado de conexión y última actualización visibles.
- Sin promesa de cobro digital sin conexión. Una pantalla almacenada no acredita un pago nuevo.

El cobro sin red que propone ElvIA (pagarés que se cobran por push al volver la señal) no entra en esta experiencia: el cliente puede rechazar ese push después, y roza el fiado. Solo tendría sentido para montos chicos que el dueño active a sabiendas.

La captura de efectivo sin conexión no está cerrada. Si se implementa, debe distinguir «guardado en este teléfono» de «registrado en Libreta» y evitar duplicados al sincronizar. Falta comprobar teléfonos y versiones mínimas reales.

### Privacidad y ayuda

La vista que se enseña al cliente se concentra en monto, destinatario, QR y estado. Oculta los ingresos del día y otras ventas.

No se muestran CLABEs ni datos bancarios del comprador en alertas ordinarias. Se conserva la regla de no guardar CLABEs del documento original; cualquier excepción futura exigiría una decisión explícita de privacidad.

Se necesita ayuda asociada a la referencia del cobro, sin solicitar secretos bancarios. La recuperación por pérdida del teléfono o cambio de número no puede depender exclusivamente de tener acceso al WhatsApp perdido. El mecanismo de verificación alternativo, la revocación de sesiones y la privacidad de notificaciones siguen por definir.

## 11. Qué sabemos de pey y qué falta probar

Esta sección resume la revisión documental relatada en la conversación. Las páginas no se han vuelto a consultar para redactar este archivo. No hubo prueba de pagos reales ni verificación operativa de todas las garantías.

Según esa revisión, el evento `codi.qr.payment_received` incluye `codiQrId`, `transactionId`, `amount` y `datePaid`. También se documentan `bankAccountId` cuando se proporcionó al crear el QR y metadatos como `clabe`, `bankCode`, `trackingKey` y `externalMetadata`.

La distinción útil para UX es:

- Podemos relacionar un QR específico con una venta y una transacción con un pago.
- La documentación revisada describe CLABE y banco del pagador, pero su presencia consistente requiere comprobarse y no obliga a conservarlos.
- No se identificó un nombre del pagador ni una identidad de WhatsApp devueltos automáticamente para este flujo.
- Un correo en `externalMetadata` sería información aportada por nuestra integración, no una identidad descubierta por pey.

**Recomendación conservada para canasta y regateo:** un QR por venta, con una relación persistente entre la venta y `codiQrId`. Los metadatos propios pueden complementar esa relación, no sustituirla. Un QR impreso reutilizado no identifica por sí solo a qué compra corresponde cada pago. Los cartones son la excepción acordada: un QR fijo por producto, donde cada pago es una venta de una pieza y se identifica por su transacción.

La alternativa de push a un teléfono fue documentada, pero exige conocer ese número y no constituye un mensaje de cobro por WhatsApp. El camino principal del MVP es QR; push no se convierte aquí en una obligación adicional.

Antes de operar hay que confirmar:

1. Alta de comercios, destino de fondos, costos, límites y autorización del modelo de varios puestos.
2. Concurrencia de solicitudes, pagos repetidos para un QR, vencimiento y cancelación.
3. Recuperación tras un tiempo de espera al crear un cobro, incluida cualquier garantía de idempotencia.
4. Firma de webhooks, identidad de eventos y transacciones, reintentos, orden y conciliación por consulta.
5. Disponibilidad real de los campos y reglas para importes y centavos.

Verificar la firma y evitar registros duplicados son requisitos del diseño, no capacidades operativas demostradas en este documento.

## 12. Alcance del mes y evidencia del piloto

### Dentro del MVP acordado

WhatsApp como canal principal; app opcional para quien vende; cobros aprobados por venta; seguimiento asíncrono; Libreta compartida; captura de efectivo por lotes y corte diario; compras en conjunto entre puestos, si pey las autoriza.

### Fuera de este MVP

Inventario, integración con básculas, catálogo obligatorio, tandas, mandado, analítica avanzada, crédito, facturación y una app para compradores. De la sesión del equipo quedan fuera mientras no se prioricen: inventario por voz y foto, rango de precio para regateo, mapa de puestos, apartado con anticipo, gastos, pronósticos, puntos por referidos y cobro sin red. No se custodia dinero ni se ejecutan devoluciones autónomas.

### Secuencia de trabajo propuesta

| Semana | Prioridad |
| --- | --- |
| 1 | Confirmar permisos y acceso a proveedores; observar el puesto; conectar una venta completa con el registro compartido |
| 2 | Construir Cobrar y En curso; tratar concurrencia, interrupciones y recuperación |
| 3 | Completar Libreta, revisión de lotes, correcciones y corte; compras en conjunto si pey ya las confirmó |
| 4 | Probar con comerciantes y teléfonos reales; corregir confusiones y reservar tiempo para problemas de integración |

Es una secuencia objetivo, no una estimación validada del esfuerzo ni un reemplazo de las fechas de entrega del hackatón.

### Escenarios de éxito propuestos

- La persona completa su primer cobro sin ayuda paso a paso.
- Dos ventas del mismo importe se pagan en orden inverso y se identifican correctamente.
- Un webhook repetido no duplica un registro; dos pagos distintos sí quedan visibles.
- Un pago tardío después del efectivo aparece como caso por resolver.
- Cambiar entre WhatsApp y la app recupera el mismo cobro.
- La persona revisa un lote, corrige efectivo y entiende el corte.
- Una desconexión no se interpreta como rechazo ni produce un segundo cobro accidental.
- Un puesto encarga producto a otro, paga antes del viaje y los dos ven el encargo como entregado al final.

Se observarán errores, ayuda necesaria y tiempo de las tareas, sin inventar metas numéricas antes de tener una referencia. La proporción CoDi/efectivo solo describe lo registrado, no necesariamente todas las ventas.

No se promete medir clientes únicos o repetición identificando personas a partir de importes o QR. Esa métrica del documento original necesita un método válido y proporcionado de identificación antes de usarse.

## 13. Decisiones pendientes

| Prioridad | Pendiente | Qué desbloquea |
| --- | --- | --- |
| Antes de operar | Autorizaciones de pey y elegibilidad de WhatsApp para este uso, incluidas notificaciones proactivas | Viabilidad del canal y del piloto |
| Antes de operar | Alta por puesto, credenciales, límites, firma y recuperación de solicitudes inciertas | Cobro real seguro |
| Antes de operar | Confirmación de pey de que cobrar encargos a otros puestos no es concentración de pagos | Compras en conjunto dentro del MVP |
| Antes de cerrar flujos | Quién pesa, embolsa y cobra; tianguis y jornadas | Diseño para una persona o un relevo |
| Antes de cerrar flujos | Tope por encargo, vigencia del cobro y qué pasa si no hay entrega | Flujo de compras en conjunto |
| Antes de elegir app | Necesidad real de audio bloqueado y equipos mínimos | Web o nativa y alcance de alertas |
| Antes del piloto | Cancelación, cambio a efectivo, exceso o doble pago y atención humana | Resolución de excepciones |
| Antes del piloto | Vinculación de cuenta, pérdida del teléfono y recuperación | Acceso sin duplicar negocios ni exponer registros |
| Antes del corte | Jornada, zona horaria, pagos tardíos y tratamiento de entradas agrupadas | Totales comprensibles |
| Ajustable | Gastos simples, resumen mensual y horarios de recordatorios | Alcance secundario sin desplazar cobro y registro |
| Antes del piloto | Quién atiende sin acceso al banco y si aceptan una pantalla del puesto | Celular reciclado o e-ink dentro o fuera del MVP |
| Antes de cerrar flujos | Prioridad de las ideas de la sesión del equipo | Roadmap después del MVP |

Estas preguntas no impiden documentar la dirección. Sí impiden presentar todos los flujos como cerrados o la integración como probada.

## Fuentes y límites

- [producto.md](./producto.md): propuesta original leída para redactar este complemento. Sus afirmaciones regulatorias, cifras y reglas externas no se verifican de nuevo aquí.
- Conversación de definición del producto: acuerdos, recomendaciones y supuestos identificados a lo largo de este documento.
- Sesión de ideas del equipo del 15 nov 2026 (transcripción) y presentaciones Sello y ElvIA. Lo que viene de ahí está marcado como propuesto o por verificar.
- Revisión de pey recogida en esa conversación: [referencia API](https://docs.pey.mx/docs/category/api-reference), [especificación OpenAPI](https://docs.pey.mx/openapi.json), [webhook QR](https://docs.pey.mx/docs/webhooks/codi/qr), [metadatos](https://docs.pey.mx/docs/types/metadata-response) e [introducción a webhooks](https://docs.pey.mx/docs/webhooks/introduction). Enlaces conservados como trazabilidad de la revisión anterior, no como una nueva comprobación.

No se adopta una arquitectura del repositorio de prueba, no se promete compatibilidad con todos los bancos o teléfonos y no se convierten hipótesis legales ni políticas de plataforma en hechos verificados.
