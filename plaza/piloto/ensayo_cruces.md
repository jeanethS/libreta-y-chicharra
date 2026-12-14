# Ensayo independiente de la lona de cruces

Batería sintética para `revisarMarcas`. Es una simulación: no sustituye la prueba con una hoja y un teléfono reales. Se definió y se congeló antes de leer el motor.

## Comandos

```sh
node plaza/piloto/ensayo_cruces.mjs --autoprueba
node plaza/piloto/ensayo_cruces.mjs
node plaza/piloto/ensayo_cruces.mjs /ruta/a/marcas.mjs
```

La autoprueba no necesita motor: revisa las cruces dibujadas, que la semilla repita las fotos y que la puntuación responda bien ante cinco dobles.

## Verificar otro SHA

Desde la raíz del repo, combina motor y app en una carpeta temporal, sin merges:

```sh
MOTOR=213646b APP=94ae788
T=$(mktemp -d)
git archive 65d4754 plaza | tar -x -C "$T"
git archive $MOTOR plaza/piloto/marcas.mjs | tar -x -C "$T"
git archive $APP plaza/piloto/cruces.html plaza/piloto/cruces.css plaza/piloto/cruces.mjs | tar -x -C "$T"
node plaza/piloto/ensayo_cruces.mjs "$T/plaza/piloto/marcas.mjs"
node plaza/piloto/ensayo_cruces.mjs --cruz=0.205,0.035 "$T/plaza/piloto/marcas.mjs"
node plaza/piloto/ensayo_cruces.mjs --cruz=0.28,0.055 "$T/plaza/piloto/marcas.mjs"
node plaza/piloto/ensayo_cruces.mjs --movil "$T/plaza"
```

La batería congelada dibuja la cruz con brazo 0.17 y grosor 0.035 de celda. La hoja guía de la app usa esas medidas más puntas redondas (brazo efectivo 0.205). `--cruz` solo cambia la escala para diagnóstico. `--movil` necesita Chrome (o la ruta en `CHROME`): abre `cruces.html` sin ventana, a 390x844, y exige descubiertas 1 y 3 con la hoja guía y con una cruz de brazo 0.28. Es una simulación, no un teléfono físico.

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

## Resultado con motor 213646b y app 94ae788

| Corrida | Aciertos | Falsas | Omisiones | Abstenciones | Sin cambio correcto | Veredicto |
| --- | --- | --- | --- | --- | --- | --- |
| Batería congelada (0.17) | 0 | 0 | 0 | 100 | 0 | Falla: rechaza las 20 escenas válidas |
| Guía con puntas redondas (0.205) | 5 | 0 | 0 | 56 | 39 | Falla |
| Diagnóstico (0.28) | 20 | 0 | 0 | 1 | 79 | Pasa, la duda es en sombra fuerte |

Con la batería congelada, las 9 escenas de error "pasan" solo porque el motor rechaza todo por la cruz 1: no prueban el control. En el flujo móvil, la hoja guía se acepta como vacía y falla en la foto 2 con «no veo la cruz 1 en la foto vacía»; para repetir la vacía hay que tocar «Empezar de nuevo».
