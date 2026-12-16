# Probar la lona inteligente

Abre `/piloto/lona.html` en la copia de Plaza. Para probar desde una computadora, sirve la carpeta `plaza` por HTTP y abre esa ruta. El ejemplo dibuja cinco piezas y retira la 1, la 3 y la 5. Es una simulación.

## Piezas sin cuadrícula

1. Toma una foto y marca las cuatro esquinas de la lona en sentido horario, desde arriba a la izquierda. Elige «Distribución libre». También se activa si la primera foto no cumple el patrón de cinco piezas o si el sexto espacio cambia de contraste.
2. Sin mover la lona, retira una pieza y repite la toma desde el mismo lado. Usa las mismas esquinas.
3. Revisa las zonas amarillas sobre la segunda foto. Indican cambios de color, que también pueden deberse a sombras o movimiento. Si cambió casi toda la imagen, repite la segunda foto. Comprueba las piezas a mano antes de decidir qué falta.

## Ensayo con una mesa

1. Coloca una hoja lisa y clara en horizontal sobre una mesa de otro color. Imagina tres columnas y dos filas. Pon un objeto oscuro en el centro de cada espacio excepto el último. Procura que cada objeto ocupe entre un tercio y la mitad del ancho de su espacio.
2. Toma una foto desde arriba con las cuatro esquinas visibles. Usa JPG, PNG o WebP de hasta 12 MB. Marca las esquinas desde arriba a la izquierda en sentido horario. Con teclado, usa flechas, Mayúsculas para ajuste fino y Enter para marcar.
3. Retira tres piezas sin mover las demás. Repite la foto desde el mismo lado y marca la misma hoja. Comprueba las alertas marcando los números que retiraste.
4. Conserva la primera referencia. Repón las piezas, proyecta una sombra y repite la segunda foto sin retirar nada. Deja todos los números sin seleccionar.
5. Apunta las piezas retiradas, alertas falsas y omisiones de cada intento. Repite con otra iluminación. Una pieza pequeña, brillante o de color parecido al fondo puede pasar inadvertida.

La página estima el contraste entre cada centro y su borde. No identifica productos ni registra ventas. El inventario queda intacto. Las imágenes se procesan en memoria. Para descartar la prueba, pulsa «Empezar de nuevo».

Pruebas automáticas con datos sintéticos desde la raíz del repositorio:

```sh
node --test plaza/piloto/test_lona.mjs
```
