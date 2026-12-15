# Plaza en celular

Desde plaza ejecutar `sh preparar.sh /ruta/al/catalogo-original /ruta/nueva`. Usar la copia original de Bazar Chicharra con el video, las fotos y la portada. Vincular la carpeta nueva al proyecto bazar-chicharra en Vercel antes de publicar. El dominio de retorno en Cognito debe coincidir con la raíz HTTPS, incluida la diagonal final.

En dos navegadores separados crear una cuenta de venta autorizada y otra de compra con sus respectivos autenticadores. Publicar una pieza, pedirla con Mío y confirmar desde el panel. Probar Ya llegué y marcar la entrega. La vista abierta consulta cada ocho segundos. La compradora puede activar GPS por pedido confirmado si la titular publicó coordenadas del punto. Solo se envía el estado. Al ocultar la página se detiene. Para crear el gemelo, publica piezas, elige una foto sin personas y marca cada pieza antes de confirmar. Las rutas de demo funcionan aparte y no guardan pedidos en AWS.

## Vender por invitación

Abre **Quiero vender** en la portada o comparte `/#vender` en el dominio de Plaza. Crea tu cuenta con el correo de la invitación y configura el autenticador. Si ya tienes cuenta, entra con ella. Si falta el permiso de venta, copia la solicitud y mándala en privado a la persona que te invitó. El botón solo copia el texto. El equipo habilita el correo verificado según el [piloto de Plaza](../../infra/piloto.md).

Guarda el nombre del puesto y un punto público con horario. Publica una pieza con su precio y existencias. En **Compartir mi puesto** revisa el enlace antes de enviarlo. Cuando una compradora toque **Mío**, abre **Ver apartados** para confirmar o liberar su solicitud.

La beta no pide datos bancarios ni genera cobros. Confirmar un apartado reserva la pieza, sin acreditar un pago.

## Medición experimental

Abrir Probar medición con foto sin cuenta o Medir con foto en el formulario de pieza. Usar una superficie plana de dimensiones conocidas y una sola pieza oscura con margen sobre fondo claro. Indicar las medidas de la superficie en centímetros y marcar sus esquinas en sentido horario desde arriba a la izquierda. El cálculo automático estima el rectángulo alineado con la superficie. Sombras y otros objetos oscuros alteran la lectura. Para una cadena recta marcar ambos extremos. Repetir si faltan esquinas. Verificar con cinta antes de publicar. La foto de medición se queda en el dispositivo.

Para publicar el gemelo se requiere un navegador que permita exportar WebP. La imagen se publica por separado de la medición.

## Escáner de puesto

Sin cuenta, abrir Probar escáner de puesto, elegir una foto de piezas sobre fondo uniforme y revisar las propuestas. En la demo no se guarda nada. La detección usa contraste y puede omitir o juntar piezas, y nombre, categoría, precio y cantidad siempre se corrigen a mano.

Con cuenta de venta, tocar Escanear puesto con foto, corregir las propuestas y publicar tras revisarlas. Se envía una sola acción `lote` con la versión del puesto al abrir el escáner. Se guarda todo o nada, la foto y las marcas anteriores se reemplazan y las piezas se agregan al inventario. Si el puesto cambia durante el escaneo (otra pestaña, otra pieza), el servidor responde 409, no se sobrescribe nada y hay que escanear de nuevo.

Abrir Bazar colectivo desde la demo. Usa un catálogo ficticio de Xochimilco, compara la foto de forma visual en el celular y no la sube. El orden se basa en el color y la composición.

## Compartir una pieza

Tocar Compartir y QR en la pieza. Copiar la publicación, abrir WhatsApp para elegir el grupo o descargar el QR. El enlace público conserva puesto y pieza aunque cambien el nombre o la disponibilidad. La ficha consulta el inventario al abrirse. Un comentario externo no reserva automáticamente.

El script preparar.sh usa npm ci y copia el generador QR al sitio. Antes de promover cambios de rutas, abrir y recargar una URL /p/{puesto}/{pieza}/ con y sin diagonal final y comprobar que el código descargado apunta a esa misma ficha.

## Probar la tarjeta con dos cuentas

1. En el puesto de venta, abrir Lealtad y promociones y activar beneficios. Publicar un collar de $80 y aretes de $50 con sus respectivas categorías.
2. Con la cuenta compradora, pedir las piezas y activar la tarjeta. La vista previa debe mostrar $110 si hay cupo.
3. Confirmar la bolsa desde la cuenta de venta. Validar la compra al entregar. Comprobar un sello en Mi bolsita.
4. Completar cinco bolsas y pedir otra pieza. Revisar el cupón de $15. Liberar antes de entregar devuelve la reserva. Los descuentos no se acumulan.

El video de esta prueba usa datos ficticios. Para empaquetarlo, guardar bolsita.mp4 junto al video original antes de ejecutar preparar.sh.

## Mapa 3D del puesto

En Plaza, abre Mapa 3D para probar el ejemplo sin cuenta. Elige una foto frontal con la mesa visible. En Ver foto, ajusta Inicio de la mesa hasta que la línea amarilla coincida con el borde trasero. Toca la imagen para nombrar zonas. Vuelve al mapa y arrastra para girar e inclinar. La imagen local y las zonas se descartan al cerrar.

En un puesto con gemelo publicado, abre Ver mapa 3D. Cada número enlaza a la pieza marcada. La maqueta proyecta la foto en dos planos, pared y mesa. No estima distancias reales ni reconstruye lados ocultos.
