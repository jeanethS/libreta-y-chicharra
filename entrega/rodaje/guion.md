# Libreta y Chicharra
## ¿De quién es el último par?

Un solo video para el jurado · 2 min 48 s · 12 s de margen

**Gio** interpreta a la compradora. En la fila usa el nombre Flor. **Jeaneth** es la vendedora. Para distinguirlas, basta con rotular «Compradora» o «Vendedora» cuando cambia la pantalla. Los nombres de las tecnologías van en pantalla, sin leerlos en voz alta.

**Para grabar primero.** Un par de aretes, una bolsa con «Flor · Turno 04», la etiqueta NFC, la Mac con la caja y el iPhone para pagar. Usen el Samsung en horizontal, de lado, para ver manos y mostrador. Graben primero la escena de 01:23 a 02:15. El precio de la prueba es un centavo, $0.01 MXN. La toma se hace una sola vez. La cámara nunca ve claves, códigos de confirmación ni la banca.

### 00:00 a 00:09 · El último par

**Imagen.** Plano cerrado de tres pares. Sobre la mesa aparecen cuatro nombres escritos a mano. Gio toma el último par. Jeaneth lo detiene con un dedo.

**Gio** · «¡Mío! ¿Sí alcancé?»

**Jeaneth** · «Tengo tres pares y cuatro “míos”.»

**Gio** · «¿A quién le toca el último?»

**Pantalla.** Libreta y Chicharra · Del “mío” a la entrega.

### 00:09 a 00:23 · La vendedora arma su puesto

**Jeaneth** · «Le tomo una foto a mi mesa y le dicto lo que traje. “Aretes de corona, tres pares”. Reviso las piezas que detectó, corrijo el precio y comparto mi catálogo.»

**Imagen.** Foto del lote, audio, piezas marcadas, ficha y existencias. Mostrar un cambio manual antes de publicar. Un recuadro con una referencia de tamaño explica las medidas aproximadas.

**Rótulos.** Foto + voz · Prueba de catálogo con Muse Ember y Whisper · Revisión manual.

### 00:23 a 00:37 · De la mesa al puesto 3D

**Jeaneth** · «Así se ve mi puesto en 3D. Le marco qué faltó y la lona prueba si conviene ajustar la detección. Esta malla del visor LiDAR es de ejemplo.»

**Imagen.** Girar Casa Luna, mostrar la comparación de existencias y la lona. Mostrar cómo se registra una corrección. El umbral solo cambia si hay al menos dos ejemplos y mejora la validación. Abrir el visor OBJ, activar «Ver malla» y girar la geometría.

**Rótulos por toma.** Three.js · Relieve estimado por foto. Lona · Comparación visual y calibración. Visor LiDAR · OBJ de ejemplo.

**Si capturaron una malla real.** Sustituir la última frase por «Escaneé mi mesa con el LiDAR del iPhone y abrí la malla aquí». Mostrar la captura de ARKit y el OBJ correspondiente. Si usan la malla incluida, conservar «Ejemplo sintético · Sin escaneo». Mostrar el giroscopio solo si se ve responder al dispositivo físico.

### 00:37 a 00:52 · La compradora recorre Plaza

**Gio** · «Yo llego por el catálogo. Recorro los puestos, giro la lámpara para verla de lado y busco por foto. Aquí están los aretes. Abro la ficha y los agrego a mi bolsa.»

**Imagen.** Portada, maqueta de Plaza, lámpara giratoria, búsqueda por foto y detalle de la pieza. Un corte breve muestra filtros, medidas y desgaste de una prenda. Volver a los aretes. Si la búsqueda presenta un anillo, mostrarlo como ejemplo y abrir los aretes desde el catálogo.

**Rótulos.** Compradora · Plaza y tienda 3D · Búsqueda por similitud · Mi bolsa.

### 00:52 a 01:09 · Cuatro solicitudes y tres pares

**Gio** · «Yo soy Flor. Escribí “mío” y quedé cuarta en la fila.»

**Jeaneth** · «Pego los comentarios, reviso el orden y confirmo los tres primeros. Luna acaba de cancelar. Libero su par, reviso quién sigue… y ahora sí, Flor, es tuyo.»

**Imagen.** Mostrar la fila del ejercicio de principio a fin. Luna, Sol y Nube tienen apartado. Flor espera. Pulsar «Liberar» en Luna, revisar otra vez y confirmar a Flor. Cortar a la prueba local de dos compradoras en sesiones de Chrome que solicitan la última pieza. Solo una la obtiene.

**Rótulos.** Fila de ejemplo · La vendedora confirma. Chrome y Moto · Una última pieza, un apartado.

### 01:09 a 01:23 · Si la venta empieza en el chat

**Jeaneth** · «También vendo por WhatsApp. Si Ana escribe “pasar”, le toca a Luz. En el bazar privado, junto las piezas de cada clienta en un pedido.»

**Imagen.** Ensayo de WhatsApp con la pulsera y el mensaje «pasar». Mostrar la bolsa y el pedido de WooCommerce en un corte separado. Volver a la bolsa física de Flor. No hacer pasar las dos pruebas por una sincronización en vivo.

**Rótulos por toma.** WhatsApp · Kapso · Ensayo. WordPress + WooCommerce · Pedido por bolsa. Prueba del bazar · API Gateway, Lambda, DynamoDB y SQS FIFO.

### 01:23 a 01:35 · El producto físico

**Gio** · «Toco la etiqueta con mi celular y aparecen mis aretes. Hoy probamos con un centavo. ¿Te pago con CoDi?»

**Jeaneth** · «Sí, aquí te saco el QR.»

**Imagen.** Acercar el iPhone a la etiqueta NFC pegada en la bolsita, tocar la notificación y mantener visible «Aretes de corona · $0.01 MXN». Abrir el encuadre hacia la caja en la Mac.

**Rótulo.** Etiqueta NFC · Ficha del producto · Cobro en caja.

**Si el chip no abre.** Usar el enlace o QR de la ficha y decir «Abro la ficha de los aretes en mi celular». Identificar el acceso usado. No atribuir esa toma a NFC.

### 01:35 a 02:15 · El cobro real, sin música encima

**Jeaneth** · «Mira el corte. Tengo cero pagos digitales. En la caja pongo un centavo, reviso quién lo recibe y confirmo el importe.»

**Imagen.** Mostrar el corte inicial verdadero. Si no está en cero, decir la cantidad real. Abrir la calculadora, escribir 0.01 y pulsar «Revisar cobro». La vendedora revisa el destino y confirma fuera de cámara. Volver cuando aparezca el QR CoDi generado por Chicharra mediante pey. En la copia pública, cubrir el QR antes de publicar.

**Gio** · «Escaneo el QR de la Mac, reviso el monto y autorizo desde mi banco.»

**Imagen.** Filmar el reverso del iPhone y la Mac. La pantalla bancaria queda fuera de cuadro. No grabar contraseña, saldo, cuenta ni comprobante. Dejar sonido ambiente y sostener el plano de la bocina. Si se recorta la espera, rotular «Espera recortada».

**Rótulo.** Chicharra + API de pey · QR CoDi · $0.01 MXN.

**Audio directo.** Dejar que se oiga el aviso auténtico de Chicharra. No doblarlo. Mantener dos segundos la confirmación en pantalla.

**Jeaneth, solo al comprobarlo** · «Ya sonó. En el corte aparece un pago más, por un centavo. Ahora sí, te entrego tus aretes.»

**Imagen.** Mostrar el corte final y pasar la bolsa de una mano a la otra. Si el pago llegó por consulta, rotular «Conciliación con pey». Usar «Webhook firmado» únicamente si el registro acredita esa vía. Si el estado queda incierto, no volver a cobrar ni decir que entró el pago.

### 02:15 a 02:31 · La libreta de la vendedora

**Jeaneth** · «Repetimos el aviso de pago y la venta se contó una sola vez. También puedo dictar el efectivo, revisar un ticket y consultar mi corte por semana.»

**Imagen.** Declarar «Prueba local» al mostrar el aviso duplicado. Cortes cortos de la nota de voz, foto del ticket, propuesta de total, confirmación y desglose. Mostrar la vista mensual y las etiquetas. En un recuadro, las opciones disponibles para otros puestos.

**Rótulos por toma.** Avisos duplicados · Una sola venta. Voz y tickets · OpenRouter. Libreta · Python + SQLite. Opciones · QR fijo, aviso al celular, enlace y reparto por puesto.

### 02:31 a 02:43 · Si Flor recoge después

**Gio** · «¿Y si paso mañana? En el radar acordamos la hora. Puedo avisar cuando llegue o mandar a alguien por mi bolsa.»

**Imagen.** Tarjeta de sellos y descuento. Radar, horario, aviso de llegada, vista de la vendedora y datos ocultos para una tercera cuenta. Mostrar la palabra y el símbolo de la recolectora con datos de ejemplo.

**Rótulos.** Lealtad · Radar privado · Prueba con tres sesiones · Red de recolectoras.

### 02:43 a 02:48 · Remate

**Imagen.** Regreso al primer plano. Ahora solo queda la etiqueta «Flor · Turno 04». Gio se prueba los aretes.

**Gio** · «¿Entonces sí alcancé?»

**Jeaneth** · «Sí, Flor. El último par era tuyo.»

**Pantalla.** Libreta y Chicharra. Si hay cifras reales del ensayo, mostrar segundos, mensajes y errores medidos. Si no, cerrar con la marca.
