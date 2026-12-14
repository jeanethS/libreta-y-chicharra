# Probar la lona de cruces en el celular

Abre `/piloto/cruces.html` en la copia de Plaza desde Safari en iPhone. Para probar desde una computadora, sirve la carpeta `plaza` por HTTP y abre esa ruta. Las fotos se quedan en la memoria de la pestaña. Al recargar o al tocar «Empezar de nuevo» se borran.

La página necesita `marcas.mjs` con `revisarMarcas(vacia, llena, actual)`. Si ese archivo no está en la copia, la página deja tomar la hoja vacía y avisa que el motor no está disponible al calibrar.

## Preparar la hoja

Usa una hoja clara en horizontal con seis cruces gruesas: tres arriba y tres abajo, cada una centrada en su espacio. De izquierda a derecha, arriba quedan 1, 2 y 3, y abajo 4, 5 y 6. La 6 es el control y nunca se tapa. Las piezas deben ser opacas y tapar su cruz por completo.

## Ensayo

1. Toma la hoja vacía. Marca las cuatro esquinas de la hoja en sentido horario, desde arriba a la izquierda, y toca «Usar foto».
2. Pon las piezas 1 a 5 sobre su cruz y toma la segunda foto. Marca las esquinas otra vez. Si el motor no reconoce la calibración, muestra su mensaje y pide repetir esta foto.
3. Quita algunas piezas sin mover la hoja y toma la foto de revisión. La página separa las cruces descubiertas de las dudas. Las demás piezas quedan sin cambio aparente.
4. En «Revisión manual», marca las piezas que de verdad quitaste y toca «Comparar» para ver aciertos, falsas alertas, omisiones y dudas.
5. «Otra foto de revisión» conserva las dos fotos de calibración. Si el control 6 sale tapado o la foto no sirve, la calibración también se conserva.

Puedes marcar las esquinas con el dedo o con las flechas y Enter. Con Mayúsculas el ajuste es más fino.

## Pruebas

```sh
node --test plaza/piloto/test_cruces.mjs
```

Las pruebas usan un doble del motor dentro del archivo de prueba. La página nunca lo carga.
