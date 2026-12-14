# Plaza pública de prueba

Desde la raíz, ejecutar `python3 -m http.server 8080 --bind 127.0.0.1 --directory plaza` y abrir [la plaza](http://127.0.0.1:8080/publica/).
Buscar F1, comparar los dos puestos y copiar el enlace de una pieza. Con la pestaña abierta, desconectar la red para comprobar «Por confirmar».

Las fichas son ficticias. El día de publicación es el 13 de diciembre de 2026 en CDMX. La demo no reserva, no envía mensajes ni cobra.

Las cuatro imágenes WebP son ilustrativas. Los JPG originales siguen en la portada.

Desde la raíz, ejecutar `node --test plaza/publica/test_*.mjs`. Tras preparar el sitio, comprobar que salieron las imágenes, fuentes y licencias con `PLAZA_PAQUETE=/ruta/al/destino node --test plaza/publica/test_recursos.mjs`.

El menú abre cuatro simulaciones independientes en `fila/`, `tarjetas/`, `entregas/` y `red/`. Usar Atrás para volver. Cada simulación usa datos en memoria y reinicia al recargar. Probar la navegación con los cuatro módulos presentes.
