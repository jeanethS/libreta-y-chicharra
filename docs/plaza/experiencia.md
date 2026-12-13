# Del puesto físico a la bolsita de accesorios

Extensión propuesta de la [especificación](../spec-plaza.md). Los diseños ilustran el recorrido y los datos de ejemplo. La disponibilidad y las medidas requieren confirmación. El [plan](../plan-implementacion-plaza.md) separa el piloto de los experimentos con cámara.

## Dos vistas de la misma venta

![La compradora explora puestos, toca una blusa en la foto y compara medidas antes de pedirla por WhatsApp](compra.png)

La foto del puesto funciona como catálogo. Al tocar un marcador se abre una ficha sin perder la posición. Una lista equivalente permite elegir con teclado o lector de pantalla. El botón de pedido muestra el canal de prioridad configurado para esa pieza.

![La vendedora revisa las medidas y un hueco en la lona. La recolectora consulta sus paradas y escanea una bolsa](puesto.png)

La vista de entregas con varios puestos corresponde a una recolectora autorizada. Una vendedora solo ve su parte. El mapa muestra puntos acordados. Las líneas ilustran el recorrido, sin rastrear clientas.

## Caso de referencia y alcance

El texto y las capturas compartidas del [bazar de referencia](https://www.facebook.com/share/p/1FH8ozY5MR/) muestran ventas por categoría y pedidos bajo cada foto. Se observaron dos collares de $75 MXN, polilla con tres unidades anunciadas y destellos con dos. Hay comentarios «Yo» y respuestas «Anotado» o «Tuyo» con contacto posterior. Son existencias anunciadas, no saldos actuales. Otra foto anuncia tres unidades de aretes a $35 y muestra 18 comentarios, incluidas respuestas de la dueña. «Lista» y «Yo pi» editado admiten varias interpretaciones. Las capturas no acreditan el orden ni el reparto final. Las promociones y los sellos son propuestas de Chicharra.

| Momento | Regla publicada | Comportamiento propuesto para este puesto |
|---|---|---|
| Publicación | El día de actualización solo cuentan comentarios. En días posteriores se admite mensaje directo. | Abrir `/p/{puesto}/colecciones/{id}` con portada y fotos numeradas. Permitir varias variantes por foto y una misma unidad en varias publicaciones. Resolver el día en CDMX. Enlazar al hilo correcto y revisar mensajes posteriores contra el inventario compartido. |
| Pedido | «Yo» o «Mío» con color de cuarzo o número desde la izquierda si hace falta distinguir piezas. Una edición o aclaración inmediata para artículo o cantidad. | Conservar versión y orientación de foto, variante, cantidad y referencia original. «Yo» basta para un solo modelo. Vincular una aclaración sin duplicar el pedido. Revisar una segunda corrección o un orden incierto. |
| Asignación | La dueña confirma después por mensaje. Sin respuesta, la pieza vuelve a estar disponible. | Distinguir acuse público, unidades retenidas, respuesta privada y asistencia. La dueña verifica el resumen y la falta de respuesta antes de liberar. No inventar un plazo ni promover automáticamente la fila. |
| Entregas | Confirmar asistencia en el post que sale el miércoles por la noche. Sábado de 13:00 a 15:15 afuera de Chabacano, L8 hacia Garibaldi. Puede ir recolectora. Lunes, martes o jueves de 13:00 a 18:00 en Chabacano, Jamaica o La Viga con pago previo. Punto medio solo el último martes del mes. | Enlazar cada cita al post semanal y validar modalidad, horario y pago antes de ofrecerla. |
| Pago | Contraentrega si recoge ese sábado. En otro caso, límite el martes. Se menciona anticipo de la mitad y saldo la siguiente semana, con excepciones acordadas. | Simular depósito o transferencia sin datos bancarios. La dueña precisa qué vence el martes y cómo aplica el anticipo. Si incumple sin abono, revisar y liberar. Con saldo parcial o incierto bloquear la reasignación para conciliar. |
| Envío | Acumular artículos para un envío nacional por Correos de México desde $75. Liquidar artículos y envío antes de despachar. | Agrupar bolsas verificadas del mismo puesto y destinataria, cotizar el porte una vez y bloquear despacho con cualquier saldo pendiente. |

1. En el ensayo con fila habilitada, la dueña crea «Collares» y «Aretes» en el mismo puesto. Publica una foto con C1 luna dorada y C2 luna plateada. En la otra colección publica A1 estrellas. Define un hilo prioritario por unidad y comparte ambas portadas manualmente.
2. Ana pide C1 en la primera publicación y A1 en la segunda. Laura también pide C1. La dueña revisa el orden original, confirma a Ana y deja a Laura en fila. Si alguien pide «la luna» sin color, solo esa solicitud y las unidades en disputa pasan a revisión.
3. La dueña vincula ambas solicitudes a la bolsa abierta de Ana. Dos alias iguales no prueban identidad. Si hay duda, mantiene bolsas separadas hasta verificar por privado. Nunca combina ventas de puestos distintos para alcanzar un descuento.
4. Ana consulta su desglose privado. La dueña cierra el lote y copia una actualización para el grupo con disponibilidad y enlace, sin nombres ni posiciones. Cerrar detiene solicitudes nuevas y conserva apartados y filas.
5. Una recolectora escanea la bolsa. La dueña valida la entrega final. En el ensayo, el sello requiere además confirmar la compra simulada. Ni el escaneo ni la ubicación prueban pago.

## Tarjeta de lealtad y descuentos

En `/bolsita`, «Mis tarjetas» agrupa tarjetas privadas por puesto. La compradora acepta participar y recibe un identificador aleatorio por puesto, recuperable mediante acceso verificado. Mostrar sellos, beneficio siguiente, vigencia y movimientos. El QR público del puesto no permite consultar una tarjeta.

| Dinámica configurable | Ejemplo de prueba | Regla de operación |
|---|---|---|
| Tarjeta de sellos | Cinco compras dan $15 para una compra posterior | Un sello por bolsa entregada y compra validada. Cada bloque de cinco crea un cupón único. |
| Arma tu conjunto | Collar de $80 y aretes de $50 dan $20 de descuento | Requiere ambas categorías confirmadas del mismo puesto. Total de $110. Una aplicación por bolsa. |
| Venta por horario | 10 % en anillos de 16:00 a 17:00, hora de CDMX | Usar hora del servidor al confirmar la propuesta, inicio incluido y fin excluido. Un borrador vencido se cotiza de nuevo. |
| Segunda oportunidad | La primera compradora libera C1 | Solo si el puesto habilita fila, ofrecer a la siguiente con aprobación de la dueña. La lealtad y los descuentos nunca alteran la prioridad. |

La dueña publica condiciones y cupos antes de abrir. Para el piloto, elegir el mayor ahorro elegible sin acumulación. En empate, preferir la promoción que conserva el cupón. Si gana el conjunto, Ana conserva su cupón de $15. Mostrar el cambio antes de confirmar. Para descuentos porcentuales, calcular en puntos base con división entera hacia abajo y limitar el ahorro al subtotal. No generar cobros por saldo cero.

Una cotización fija piezas, versiones, precios y regla. Cambiar una pieza, precio o regla antes de confirmar invalida la vista previa. Confirmar con control de versión y registro único de operación. Reservar el cupón y el cupo promocional en la misma transacción. Consumirlos al completar la compra validada. Cancelar antes libera la reserva una sola vez. Si hay incertidumbre de pago, bloquear y conciliar. Corregir con movimiento compensatorio, sin borrar historia ni reutilizar un cupón gastado.

## Contratos adicionales bajo /v1

| Operación propuesta | Autorización e invariante |
|---|---|
| `GET /puestos/{p}/colecciones/{id}` | Portada, fotos, referencias a unidades existentes, reglas y horario. Sin tarjetas ni filas privadas. |
| `POST /bolsas/{id}/cotizaciones` | Dueña. El servidor calcula subtotal, opciones y total en centavos. Rechazar precios proporcionados por el cliente. |
| `POST /bolsas/{id}/confirmar-oferta` | Dueña. Vincular cotización, versión y código. Conflicto de stock, cupón o cupo devuelve 409 y conserva el turno. |
| `GET /puestos/{p}/mi-tarjeta` | Compradora autenticada y adherida. Solo saldo, movimientos y cupones propios. Respuesta privada sin caché. |
| `POST /bolsas/{id}/completar` | Dueña. En ensayo exigir entrega y validación simulada. Deducir tarjeta de la bolsa. Registrar el sello una sola vez, incluso con dos ids de operación distintos. |
| `POST /bolsas/{id}/custodia` | Participante asignada. Validar transición, versión, autorización temporal y nonce de un uso. |

Ejemplo de respuesta de cotización para Ana

```json
{"bolsa":"demo-a","version":3,"piezas":["C1","A1"],"subtotal_centavos":13000,"regla":"conjunto-v1","descuento_centavos":2000,"total_centavos":11000,"cupon_usado":false}
```

En DynamoDB separar por puesto. Guardar en la partición privada las claves `TARJETA#id`, `SELLO#bolsa`, `CUPON#id` y `OFERTA#bolsa#version`. Condicionar el sello a la ausencia de la clave, el canje a la reserva de esa bolsa y el cupo a saldo positivo. Sin red, mostrar solo la estimación. Nunca acreditar sellos ni prometer un descuento hasta sincronizar.

## Funciones propuestas y pruebas de campo

| Función | Interacción y límite | Prueba propuesta |
|---|---|---|
| Copilot | En «Pegar hilo», la dueña elige la foto e importa texto o una captura recortada. Procesar localmente, separar autora, solicitantes y respuestas. Resaltar ediciones y términos sin definir. Solo guardar alias y correcciones de vocabulario que la dueña apruebe para su puesto. | Con tres unidades y 18 intervenciones, no contar respuestas como pedidos. «Lista» queda en revisión. Sin orden comprobable no sugerir ganadoras. |
| Replay | «Ver historial» muestra por foto las solicitudes, aclaraciones, decisiones y liberaciones. Cada evento conserva referencia, versión, origen y cambio de saldo. Identificar los huecos y separar orden observado de hora de captura. | Repetir una operación y corregir una asignación con un evento compensatorio. Reconstruir el saldo sin duplicar ni reescribir eventos. |
| Radar de puestos | En «Ya llegué» publicar un punto público temporal, línea, dirección, referencia visual sin personas, piezas presentes y hora de salida. «Me moví» actualiza el mismo enlace de jornada y pide reconfirmar citas afectadas. | Simular tres cambios con mala señal. Mostrar versión y hora en la tarjeta descargada. Al vencer, retirar el punto y conservar el catálogo. |
| Buscar recolectora | En «Necesito recolectora» indicar zonas, tamaño, ventana de recogida y entrega posterior. Las candidatas ofrecen hora y capacidad. La solicitante elige una y las demás ven «Cubierto». Reservar los detalles para la elegida. | Para recoger de 12:00 a 13:00, admitir 12:30 y descartar 13:15. Si falta hora de entrega, pedirla antes de asignar. Llegar al lugar no adjudica el paquete. |
| Faro | Antes del encuentro, ambas partes cargan el mismo símbolo grande con palabra, color y caducidad. Sirve para reconocerse sin fotografía personal. La entrega exige además autorización y QR de custodia de un uso. | En modo avión, distinguir dos encuentros sin depender del color. Un símbolo copiado o vencido nunca permite retirar la bolsa. |
| Crowd | En «Actividad de la plaza» mostrar por zona y periodo la demanda sin cubrir, puestos y capacidad ofrecida. Solo con participación voluntaria y sin rutas, alias ni horarios individuales. | Ensayar con datos ficticios. Suprimir grupos pequeños y combinaciones que permitan identificar a alguien. Nunca contar un comentario ambiguo como demanda confirmada. |
| Gemelo digital | Foto 2D con marcadores normalizados de 0 a 1 por versión de foto e id de pieza. Al reemplazar la foto, revisar marcadores antes de publicar. | Girar el celular, ampliar y abrir cada marcador. Debe apuntar a la misma ficha que la lista. |
| Medición automática | Calibrar con cuatro marcas de distancia conocida sobre una lona plana. Corregir perspectiva y permitir ajustar extremos. Ancho y largo de prenda extendida o longitud de cadena recta. | Comparar con cinta en 30 prendas y 10 cadenas. Meta de error máximo de 2 cm en prenda y 5 mm en cadena. Si se pierde una marca o la cadena está curva, pedir otra foto o entrada manual. |
| Lona inteligente | Comparar celdas contra una referencia local con una unidad por celda. Un hueco genera revisión. La cámara nunca vende ni descuenta. | Retirar tres piezas y pasar una mano bajo sombra. Medir omisiones y falsas alertas. Exigir cero cambios automáticos. |
| Red de puestos | Consultar oferta compartida voluntariamente. La dueña de origen acepta o rechaza la solicitud de otra vendedora usando su propia fila. | Dos puestos piden la misma unidad. Solo uno obtiene confirmación y ninguno ve clientas del otro. |
| Recolectoras | Recibir, trasladar y entregar por bolsa, con QR opaco y confirmación en cada cambio de custodia. Sin señal, registrar pendiente. | Repetir QR, cambiar de recolectora o revocar acceso. Bloquear duplicados y entregas fuera de asignación. |

Procesar la cámara en el dispositivo. No conservar video ni imágenes de personas. Publicar solo fotos revisadas por la dueña. La reconstrucción 3D y la medición de anillos pequeños quedan fuera hasta comprobar precisión con objetos de referencia.
