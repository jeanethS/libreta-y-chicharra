# Probar un borrador de catálogo

Usa únicamente una foto JPG ficticia sin personas, metadatos privados ni datos bancarios, y texto ya transcrito con Whisper local. Esta herramienta no ejecuta Whisper, no se conecta al bot, no publica, no cobra ni guarda resultados. No puede comprobar que tu foto sea ficticia: revísala antes de autorizar el envío.

```sh
python3 scripts/borrador_catalogo.py --foto /ruta/corona.jpg --dictado 'Tengo tres pares, a treinta y cinco pesos el par'
```

Sin otra opción solo valida localmente. Para consultar, añade `--enviar-ejemplo` y proporciona `INFRON_API_KEY` desde el entorno del proceso, nunca en argumentos, archivos del repo ni navegador. Esto envía foto y dictado a `https://llm.onerouter.pro/v1/chat/completions`, solo con `deepseek/deepseek-v4.1-flash-1017:free`. No hay fallback, redirecciones, proxies del entorno ni reintentos. El identificador gratuito no verifica por sí solo las condiciones vigentes del proveedor; esta implementación solo se prueba con mocks.

El dictado admitido es «Tengo N par(es), a P pesos el par», con coma y punto final opcionales. N y P pueden escribirse en cifras o palabras de uno a noventa y nueve. N debe estar entre 1 y 50; P es un entero de 1 a 999999, sin decimales. Una transcripción distinta se rechaza antes de consultar. Revisa y corrige el texto localmente si Whisper lo transcribe mal.

Límites: firma JPEG y extensión `.jpg`/`.jpeg`, hasta 2 MiB; dictado de 500 caracteres; respuesta de 16 KiB y timeout de 20 segundos. No se decodifica la imagen para verificarla ni se eliminan sus metadatos. Se rechazan campos extra, claves repetidas, prosa, JSON incompleto y números que no coincidan con el dictado.

El ejemplo debe devolver `Borrador para revisar` y `{"nombre":"Aretes de corona","cantidad":3,"precio_mxn":35}`; el nombre concreto depende de la foto y requiere revisión humana. Salida 0 indica validación local o borrador válido; salida 1 indica rechazo sin mostrar la respuesta cruda ni la clave.

Pruebas sin inferencia: `PYTHONPATH=. python3 -m unittest tests.test_borrador_catalogo`. Para dejar de usarlo basta con no ejecutar el comando; no instala procesos ni modifica configuración.
