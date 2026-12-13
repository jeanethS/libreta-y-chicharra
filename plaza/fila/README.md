# Fila por foto

Desde la raíz, ejecuta `python3 -m http.server 8080 --directory plaza --bind 127.0.0.1` y abre `http://127.0.0.1:8080/fila/`.

1. En el ejemplo A1, revisa «Yo pi» y cambia la decisión a «Pide un par». Para probar otro hilo usa alias ficticios y una línea por intervención. Reserva los prefijos `Autora:` y `Respuesta:` para mensajes que no deben entrar a la fila.
2. Comprueba las respuestas, ordena con las flechas y valida el orden. Confirma tres apartados. La cuarta solicitud queda en espera.
3. Libera un par, revisa el historial y confirma de nuevo para asignarlo a la siguiente persona.

La simulación usa un par por alias y una foto. No guarda datos al recargar ni envía mensajes. Ejecuta `node --test plaza/fila/test_fila.mjs` para verificar las reglas.
