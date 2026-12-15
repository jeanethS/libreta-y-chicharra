# Cinco flujos de venta en Plaza y Bazar

Contrasta lo que hay en la rama base (13c663b, igual a `main` al crear la rama) con lo que falta. Los PRs 56 y 57 se revisan por separado. Cada demo se prueba sola: este spec no supone que una pantalla de `plaza/` hable con otra ni con `chicharra/`.

Reglas que aplican a los cinco: sin datos reales, sin cobros desde Plaza, sin dependencias nuevas, test primero y PR de menos de 400 líneas. Dinero según [guardrails](guardrails.md) y [pey-api](pey-api.md).

## 1. Foto a catálogo editable

Hay:
- Detección local y editor de lote: `plaza/piloto/escaner.mjs`, `plaza/piloto/editor-lote.mjs`. Hasta 20 piezas, revisión con casilla «Revisé nombres, precios y unidades» antes de publicar.
- API de lote todo o nada: `lambdas/plaza.py` (`guardar_lote`, `pieza_nueva`, `validar_foto`). Categoría cerrada a `otra`, `collar`, `anillo`, `aretes`.

Falta:
- Sugerencia de categoría. Hoy la dueña elige en un `select` y el valor inicial es `otra`.
- Campo de descripción. No existe en el editor ni en `pieza_nueva`.
- Medir cuántas sugerencias corrige la dueña.

Aceptación:
- La sugerencia corre en el dispositivo. En la pestaña de red no sale ninguna petición con la imagen.
- Cada sugerencia llega marcada como sugerida y se edita antes de publicar. Sin la casilla de revisión no se llama a `publicar`.
- La descripción tiene límite de 120 caracteres y pasa por `texto()` en la función. Una categoría fuera de la lista se rechaza con 400.
- Con diez fotos ficticias se registra cuántas categorías y descripciones cambió la dueña.

## 2. Captura voluntaria de Facebook a fila revisada

Hay:
- `plaza/fila/fila.mjs` lee texto pegado de un hilo con alias ficticios (`leer`), arma la fila y permite `confirmar` y `liberar` con versión. El README usa «Yo pi» como caso de revisión.

Falta:
- Entrada por captura de pantalla. Hoy solo acepta texto.
- Conservar el reconocimiento de «Yo» y «Mío» al leer una captura. Mandar a revisión los casos dudosos.
- Garantía escrita de que la imagen no se guarda ni se sube.

Aceptación:
- La dueña elige la captura a mano. No hay lectura automática de grupos ni de cuentas.
- La lectura ocurre en el navegador cuando admite OCR local. En otros dispositivos se pega el texto extraído o se transcribe. La imagen se descarta al terminar y no aparece en red ni en almacenamiento local.
- Cada fila guarda alias o id del comentario, pieza y orden. No guarda nombres de perfil.
- Como prueba de campo, diez capturas sintéticas producen filas que la dueña revisa una por una antes de confirmar.

## 3. Bolsa con descuentos y cobro CoDi por pey

Hay:
- Cotización y cierre de bolsa en `lambdas/plaza.py` (`cotizar`, `cerrar_bolsa`): reglas por categoría y por sellos de la tarjeta, confirmación con la oferta exacta o 409, estados `solicitado`, `confirmado`, `entregado`.
- Tarjeta de lealtad en `plaza/piloto/lealtad.mjs` y en `tarjeta()` de la lambda.
- QR CoDi en el bot, no en Plaza: `lambdas/flujo.py` lo emite solo con `habilitar_qr` y cuenta, y `lambdas/bazar.py` concilia por webhook firmado. Un timeout queda como «Emisión incierta» sin reintento.

Falta:
- Puente entre una bolsa confirmada en Plaza y un cobro. No existe y no se activa en este corte.
- Conciliación que cruce pago, inventario, sello y entrega en un solo registro.

Aceptación:
- Plaza mantiene su aviso de que no procesa cobros. Plaza no llama a pey ni guarda llaves.
- Si se conecta después, el cobro pasa por el código de confirmación de la dueña y por `PEY_MAX_AMOUNT`, como en el bot.
- Test con pago simulado: el sello se suma una sola vez, el inventario baja una vez y la entrega solo se marca después del pago conciliado. Un webhook repetido no duplica nada.
- Un descuento nunca deja el total abajo de cero ni cambia después de confirmar la oferta.

## 4. Radar voluntario y recolectora

Hay:
- `plaza/entregas/entregas.mjs` (`crearRadar`): punto con vencimiento futuro obligatorio, avisos que caducan a los 90 s y citas que piden reconfirmar si el punto cambia.
- Avisos `cerca`, `en_camino`, `llegue` con `vence` de 90 s en `lambdas/plaza.py`.
- `plaza/red/red.mjs`: compatibilidad, aceptar, revocar y recoger para la recolectora.

Falta:
- ETA declarada por la persona. No hay campo ni cálculo.
- Opción explícita para entrar y salir del radar.

Aceptación:
- El radar está apagado por defecto. Prenderlo y apagarlo es un toque y apagarlo borra la señal.
- Solo se muestra el punto público y una ETA en minutos que la persona escribe. Nunca la ubicación de una persona.
- Un punto vencido desaparece y sus citas pasan a «por reconfirmar». Un aviso vencido no se muestra.
- Revocar una recolección libera la bolsa sin doble asignación. Permiso de ubicación denegado no rompe el flujo.

## 5. Tablero de impacto

Hay:
- `plaza/piloto/medir.mjs` mide la lona (marcas y plano), no tiempos de trabajo.
- El plan pide comparar el escáner contra el marcado manual ([plan](plan-implementacion-plaza.md#primer-corte)). No hay registro de esa medición.

Falta:
- Registro local de tiempos por tarea con método manual y con Plaza.
- Vista que muestre solo lo medido.

Aceptación:
- Cada tarea se mide con el mismo inicio y fin en los dos métodos: alta de diez piezas, armado de fila, cierre de bolsa.
- El tablero muestra mediciones reales con su número de muestras. Con menos de cinco muestras por método muestra «sin datos suficientes».
- No hay ahorro estimado, proyectado ni en pesos. Si Plaza tarda más, se muestra así.
- Los tiempos se guardan sin nombres ni teléfonos.

## Orden sugerido

1 y 5 primero: no tocan dinero y 5 mide a 1. Después 2 y 4. El 3 extiende solo el bot de Bazar con descuento antes de Woo y sello por bolsa entregada. Se prueba con dobles de los proveedores. El puente entre plataformas requiere revisión aparte.

## Límites de esta auditoría

- Búsquedas por nombre de función y texto, no lectura completa de cada archivo.
- No se corrieron tests. «Hay» quiere decir que el código existe, no que su prueba esté en verde.
- PRs 56 y 57 no revisados.
