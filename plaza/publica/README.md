# Plaza pública de prueba

Desde la raíz, ejecutar `python3 -m http.server 8080 --bind 127.0.0.1 --directory plaza` y abrir [la plaza](http://127.0.0.1:8080/publica/).
Buscar F1, comparar los dos puestos y copiar el enlace de una pieza. Con la pestaña abierta, desconectar la red para comprobar «Por confirmar».

Las fichas son ficticias. El día de publicación es el 13 de diciembre de 2026 en CDMX. La demo no reserva, no envía mensajes ni cobra.

En [la tienda](estudio.html), cambiar de pieza con las flechas o deslizar, abrir una ficha y añadirla a la bolsa. Deslizar o tocar para revisar. La selección se pierde al recargar. El enlace «Buscar por foto» abre el bazar colectivo, que compara únicamente las cuatro piezas de los puestos.

Las imágenes WebP son ilustrativas. Los JPG originales siguen en la portada.

Al final del catálogo está el bazar colectivo de prueba de Xochimilco (`bazar.mjs`, `bazar.css`). «Buscar por foto» compara la foto elegida con las cuatro imágenes de demo en el navegador, con `similitud.mjs` (firma y distancia). La foto no se sube ni se guarda. El resultado es un orden aproximado por color y forma, con las piezas disponibles primero y enlaces a cada ficha. No identifica piezas ni garantiza coincidencias.

«QR y enlace del bazar» muestra el enlace de esta página y un QR generado con `../piloto/qrcode.mjs`, que copia `preparar.sh`. Si ese archivo falta, solo queda copiar el enlace. Nada se envía.

Desde la raíz, ejecutar `node --test plaza/publica/test_*.mjs`. Tras preparar el sitio, comprobar que salieron las imágenes, fuentes y licencias con `PLAZA_PAQUETE=/ruta/al/destino node --test plaza/publica/test_recursos.mjs`.

El menú abre cuatro simulaciones independientes en `fila/`, `tarjetas/`, `entregas/` y `red/`. Usar Atrás para volver. Cada simulación usa datos en memoria y reinicia al recargar. Probar la navegación con los cuatro módulos presentes.

## La última pieza

Abre [la prueba de dos pagos](ultima.html). Aparta el cuarzo para Ana, intenta entregarlo antes de la confirmación y simula el pago A. Repite el aviso A y luego simula un pago B al mismo QR. Debe quedar una venta y un pago por revisar. Registra la entrega para ver un solo sello. Activa el sonido si quieres escuchar el timbre de la primera venta.

La escena funciona en el navegador con datos ficticios. No llama al bot, a WooCommerce ni a pey. La prueba separada `infra.test_ultima_pieza` recorre el flujo de Bazar con proveedores simulados. La grabación de producción se hace aparte.
