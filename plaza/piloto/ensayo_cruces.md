# Ensayo independiente de la lona de cruces

Batería sintética para `revisarMarcas`. Es una simulación: no sustituye la prueba con una hoja y un teléfono reales. Se definió y se congeló antes de leer el motor.

## Comandos

```sh
node plaza/piloto/ensayo_cruces.mjs --autoprueba
node plaza/piloto/ensayo_cruces.mjs
node plaza/piloto/ensayo_cruces.mjs /ruta/a/marcas.mjs
```

La autoprueba no necesita motor: revisa las cruces dibujadas, que la semilla repita las fotos y que la puntuación responda bien ante cinco dobles.

## Escenas

29 escenas, semilla 20261213, hoja 3x2 con la cruz 6 de control. Las esquinas se marcan con hasta 3 px de error.

| Clase | Cuántas | Qué exige |
| --- | --- | --- |
| limpia | 16 | Resultado exacto. Solo con papel claro sobre la 2 se acepta una duda |
| degradada | 4 | Sin falsas alertas. Omisiones, dudas o un `Error` se reportan sin reprobar |
| error | 9 | Lanzar `Error`: control tapado, calibración inválida o esquinas mal marcadas |

Cubre luz, sombra, gradiente, grano, desenfoque, cambios de perspectiva, piezas claras u oscuras, papel claro, retiros múltiples y sin cambio.

## Cómo se cuenta

Cada cruz del 1 al 5 de una escena cae en una categoría: acierto, falsa alerta, omisión, abstención (está en `dudosas`) o correcta sin cambio. Las escenas de error se cuentan aparte.
