# Probar Chicharra desde un QR de WhatsApp

El [ensayo de Kapso](ensayo-kapso.md) admite visitas si se inicia con `ENSAYO_VISITAS_QR=1`. Por defecto sigue privado. La línea debe poder recibir mensajes del público. El QR abre un chat con el texto «Quiero probar Chicharra». La persona elige si lo envía.

1. Escanea y envía el mensaje. Elige `1` para una torta de $35 o `2` para una pulsera de $80.
2. Ana tiene apartada la última pieza. Escribe `PASAR` si quieres ceder el lugar a Luz.
3. Escribe `SIMULAR` y luego `RESUMEN`. Repetir el resumen conserva una sola venta de ejemplo.
4. Envía `SALIR` para terminar. La frase de inicio permite volver a empezar.

No se piden datos bancarios ni se genera un cobro. Los mensajes del ensayo llevan el aviso de simulación. El QR de WhatsApp abre la conversación y no sirve para pagar con CoDi.

## Verificación del operador

Ejecuta `python3 -SB -m unittest discover -s tests -p 'test_*kapso.py'` con los proveedores simulados. Tras activar el ensayo prueba desde otra cuenta voluntaria. Verifica que una segunda visita tenga su propia selección y que no aparezcan datos de la libreta privada.

El servidor conserva las selecciones en memoria durante diez minutos desde el inicio. Admite hasta 12 respuestas por número en esa ventana y 60 en total por minuto. WhatsApp y Kapso gestionan el historial del chat. Para volver al ensayo privado, retira la variable y reinicia solo el receptor de Kapso. El túnel y el registro de la titular se conservan.
