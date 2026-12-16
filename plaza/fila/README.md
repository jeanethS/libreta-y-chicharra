# Fila por foto

Desde la raíz, ejecuta `python3 -m http.server 8080 --directory plaza --bind 127.0.0.1` y abre `http://127.0.0.1:8080/fila/`.

Para el ensayo guiado abre `/fila/?ejemplo=rapido`. Los cuatro pedidos ficticios llegan en orden: Luna, Sol, Nube y Flor. Revisa y confirma los tres pares, libera el de Luna como si cancelara y confirma otra vez para que pase a Flor. Cada cambio requiere tu acción. El enlace de impacto muestra el tiempo transcurrido y las acciones de este ensayo, sin pagos ni mensajes. Desde ahí puedes abrir el hilo con dudas de la entrada normal.

1. En el ejemplo A1, revisa «Yo pi» y cambia la decisión a «Pide un par». Para probar otro hilo usa alias ficticios y una línea por intervención. Reserva los prefijos `Autora:` y `Respuesta:` para mensajes que no deben entrar a la fila.
2. Comprueba las respuestas, ordena con las flechas y valida el orden. Confirma tres apartados. La cuarta solicitud queda en espera.
3. Libera un par, revisa el historial y confirma de nuevo para asignarlo a la siguiente persona.

## Captura de Facebook

Elige una captura ficticia de una sola pieza en «Leer captura de Facebook». La imagen se procesa en el navegador. No se guarda ni se sube. Al preparar, cancelar, cambiar de imagen o salir se descartan la imagen y la transcripción. La demo no entra a Facebook ni envía mensajes.

Si el navegador ofrece `TextDetector`, verifica lo que leyó. Si no, pega el texto extraído con tu dispositivo o transcribe desde la vista previa. Usa un alias y su comentario separados por dos puntos o por un salto de línea. Marca las respuestas con `Autora:` o `Respuesta:`. Revisa el orden y corrige nombres repetidos antes de preparar, porque dos alias iguales ocupan un turno.

Indica el código de la pieza, prepara la fila y decide cada turno. Solo quedan la etiqueta del mensaje, pieza, línea y turno anónimo. La simulación usa un par por turno. Al pulsar «Terminar medición y ver impacto» se guardan los segundos desde la preparación y los totales de apartados y liberaciones en `sessionStorage` de esta pestaña.

Ejecuta `node --test plaza/fila/test_fila.mjs` para verificar las reglas.
