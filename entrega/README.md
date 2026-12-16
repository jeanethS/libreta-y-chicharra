# Libreta y Chicharra para el Hackatón México

Para preparar la entrega, descarga el [kit de WordPress](kit-chicharra.zip), descomprímelo y abre `Entrega.html` en Chrome. La página incluye los textos del portal, las instrucciones de prueba y la declaración de componentes previos. El archivo `chicharra.zip` dentro del kit es el plugin para WooCommerce.

## Guion de grabación para el jurado

El [guion de 2 min 48 s](rodaje/guion.md) sigue una sola venta desde los dos lados del mostrador. La compradora encuentra la pieza y la vendedora resuelve el turno. Primero graben la etiqueta NFC, el QR CoDi y la reacción de la caja, de 01:23 a 02:15. El guion indica qué mostrar si solo se dispone de la malla de ejemplo.

El [montaje de referencia](rodaje/base.mp4) de 1 min 34.75 s tiene [subtítulos](rodaje/base.vtt) y usa datos de ejemplo. Se preparó antes del guion de dos perspectivas. El guion tiene su propio minutaje. Falta grabar el pago y la reacción de Chicharra para el jurado.

Para editar, usen la [tienda con lámpara giratoria y maqueta](rodaje/tienda-3d.mp4), la [fila de Flor](rodaje/fila.mp4) y el [recorrido de Plaza](rodaje/plaza.mp4). Este último conserva la tienda anterior entre 00:03 y 00:08. Para esa escena usen el clip de la lámpara.

El [kit de mostrador](rodaje/mostrador.zip) contiene la etiqueta de Flor y un letrero con QR a la fila de ejemplo. Impriman el PDF al 100 %. Para el NFC, sirvan solo la carpeta `fichas` en la raíz de un sitio HTTPS y escriban en cada etiqueta la URL de su producto. Las rutas son `/aretes/`, `/anillo/`, `/pulsera/`, `/collar/` y `/lampara/`. El precio de demostración es $0.01 MXN por pieza. Tanto el letrero como las fichas son informativos. La vendedora genera el QR CoDi por separado en la caja.

## Plaza, inventario y voz

| Versión | Duración | Uso |
|---|---:|---|
| [Recorrido completo](chicharra-showcase.mp4) · [Subtítulos](chicharra-showcase.vtt) | 2 min 59.5 s | Apartados, inventario, foto y voz, búsqueda, bolsa, cobros de ejemplo, conciliación, lealtad y entregas. Incluye 30 capítulos. |
| [Montaje con espacio para el cobro](chicharra-montaje.mp4) · [Subtítulos](chicharra-montaje.vtt) | 1 min 41.9 s | Insertar la toma del equipo en 01:07.667, justo antes de la prueba de avisos repetidos. Con una toma de 75 segundos queda en 2 min 56.9 s. Desplazar los subtítulos del cierre la misma cantidad. |
| [Plaza de cerca](plaza-de-cerca.mp4) | 50.4 s | Video complementario con subtítulos integrados. Muestra la captura de comentarios, el gemelo del puesto, el QR de la ficha, dos celulares, el aviso de llegada y un cambio simultáneo. |

Los tres videos usan datos ficticios. Para la entrega falta grabar el cobro CoDi en producción desde que Chicharra lo genera hasta que recibe el resultado y reacciona. Ocultar el código de autorización y los datos bancarios. Verificar el enlace sin sesión y la duración final de hasta tres minutos.

La ficha de los aretes representa el resultado del [ensayo de catálogo](https://github.com/jeanethS/libreta-y-chicharra/pull/103). [Muse Ember 1.1](https://openrouter.ai/meta/muse-ember-1.1:free) recibió una foto y una nota de voz sintética. El script comparó las cifras con el dictado transcrito localmente. El 15 de diciembre dio tres pares a $35 por par. Es una prueba separada del sitio. OpenRouter anuncia el retiro de este modelo para el 16 de diciembre de 2026.

La venta en efectivo de $50 reproduce una prueba local con Whisper y el bot privado. La bocina ilustra el aviso de pago en modo discreto. El ensayo público de WhatsApp funciona con texto y sin cobros.

En el video complementario, Chrome no pudo leer automáticamente la captura. Se transcribió el ejemplo y se revisaron los turnos antes de confirmar. El QR corresponde a una ficha de prueba y las dos sesiones de Chrome trabajan con datos locales. No hay que añadir este clip al montaje para el jurado.

## Cortes anteriores

| Versión | Duración | Recorrido |
|---|---:|---|
| [Funciones de Chicharra](chicharra-recorrido.mp4) · [Subtítulos](chicharra-recorrido.srt) | 2 min 38 s | Dos sesiones piden el último par. Después se ven el puesto, inventario por foto, tienda, fila, WhatsApp, cobros de ejemplo, corte, lealtad y entregas. |
| [Montaje para el jurado](chicharra-jurado.mp4) · [Subtítulos](chicharra-jurado.srt) | 1 min 20 s | Corte para insertar la grabación del cobro real a los 59.708 segundos, justo antes de la prueba de avisos repetidos. Hay espacio para una toma de hasta 95 segundos. |
| [El último par](chicharra-apartados.mp4) · [Subtítulos](chicharra-apartados.srt) | 27 s | Cuatro personas piden tres pares. Una cancela y la vendedora confirma a la siguiente. La medición muestra tres apartados activos. |

**Los videos son ensayos sin dinero.** Usan capturas del producto con datos ficticios, una representación del chat con respuestas del bot y gráficos explicativos. El corte breve corresponde al [PR 98](https://github.com/jeanethS/libreta-y-chicharra/pull/98). La toma pendiente debe mostrar el cobro generado por Chicharra y cómo reacciona al resultado. Si se inserta, hay que desplazar los subtítulos del cierre por la duración de la nueva toma.

El clip de 27 segundos se grabó en Chrome con la portada, la fila y la medición de los PR #100, #101 y #102. El tiempo en pantalla es el del ensayo guiado. Para medir ahorro hace falta comparar las mismas tareas con vendedoras.

Los MP4 incluyen capítulos, subtítulos en español, música original y locución sintética con [Piper en español de México](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/claude/high/MODEL_CARD).

## Otros videos

Consulta los [recursos para grabar la demo y presentar el bazar](recursos.md). El [laboratorio descargable](laboratorio.zip) incluye un plano interactivo y un buscador de ejemplos para preparar las tomas.

| Archivo | Duración | Uso |
|---|---:|---|
| [Recorrido de Plaza](recorrido-plaza.mp4) | 20 s | Dos piezas de distintos puestos en una bolsa de $405 MXN. Simulación vertical sin cobro. |
| [Entrada para el video](entrada.mp4) | 7.6 s | Dos compradoras piden el mismo cuarzo. Cortar al pedido real de WooCommerce después de este fragmento. |
| [La última pieza](la-ultima-pieza.mp4) | 32.3 s | Simulación del apartado, el aviso de pago repetido, una segunda transferencia en revisión y una sola entrega. |

Los tres videos son MP4 sin audio y muestran datos ficticios. La entrada ya está incluida al inicio de la simulación larga. Para descargar un archivo desde GitHub, abre el enlace y elige **Download raw file**.

## Perfil de WhatsApp

El [avatar de Chicharra](perfil-whatsapp.jpg) ya está en la cuenta de WhatsApp y sirve como imagen de referencia para la presentación.

## Toma pendiente

El [video de entrega](https://hackatonmexico.com/reglas) debe mostrar el cobro CoDi generado por el proyecto y su reacción al resultado, en tres minutos como máximo. El [guion de rodaje](rodaje/guion.md) y la [prueba de cobro](../docs/pruebas.md#cobro-humano) detallan la secuencia. El [guion anterior](../docs/video.md) conserva el ensayo de WhatsApp. Hay que conservar el rótulo de simulación en la entrada y ocultar los datos bancarios, teléfonos y códigos de autorización al grabar.

El repositorio es privado. Para el jurado se necesita un enlace al video final que abra sin invitación. Los clips de esta carpeta son material de edición.
