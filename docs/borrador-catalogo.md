# Probar un borrador de catálogo con foto y voz

Usa una foto JPG ficticia y un WAV con voz de prueba, sin personas identificables, metadatos privados ni datos bancarios. `--dictado` es una transcripción independiente revisada localmente, por ejemplo con Whisper: valida las cifras, pero nunca se envía al modelo. Esta herramienta no ejecuta Whisper, no se conecta al bot, no publica, no cobra ni guarda resultados. Revisa los archivos antes de autorizar su envío.

Con `--enviar-ejemplo`, OpenRouter transmite foto y voz a un proveedor, que puede conservarlas según su política. Esta prueba no determina ni garantiza un plazo de retención. Usa solo ejemplos sintéticos y elimina metadatos sensibles antes de ejecutar el comando.

```sh
python3 scripts/borrador_catalogo.py --foto /ruta/corona.jpg --audio /ruta/ejemplo.wav --dictado 'Tengo tres pares, a treinta y cinco pesos el par'
```

Sin otra opción solo valida localmente. Para consultar, añade `--enviar-ejemplo` y proporciona `OPENROUTER_API_KEY` desde el entorno del proceso, nunca en argumentos, archivos del repo ni navegador. Envía JPEG y WAV base64 junto con instrucciones de sistema a `https://openrouter.ai/api/v1/chat/completions`, solo con `meta/muse-ember-1.1:free`. No hay fallback, redirecciones, proxies del entorno ni reintentos. Usa `provider.allow_fallbacks: false` y `provider.max_price: {prompt: 0, completion: 0}`. Si no existe una ruta compatible, falla; no cambia de modelo.

El dictado admitido es «Tengo N par(es), a P pesos el par», con coma y punto final opcionales. N y P pueden escribirse en cifras o palabras de uno a noventa y nueve, incluidos «veintiún» y «treinta y un». N debe estar entre 1 y 50; P es un entero de 1 a 999999, sin decimales. Una transcripción distinta se rechaza antes de consultar. Revisa y corrige el texto localmente si Whisper lo transcribe mal.

Límites: JPEG de hasta 2 MiB, validado por firma y extensión; WAV de hasta 2 MiB y 30 segundos, PCM mono de 16 bits a 16000 o 22050 Hz, con muestras completas y duración positiva; dictado de 500 caracteres; respuesta de 16 KiB y timeout de 20 segundos. No se eliminan metadatos ni se decodifica el JPEG. Se solicitan 2048 tokens, razonamiento bajo excluido y `response_format: {type: json_object}`. Solo se acepta `finish_reason: stop`; se rechazan truncamiento, campos extra, claves repetidas, prosa y cifras que no coincidan con el dictado local.

Si el audio dice lo mismo que el dictado, el ejemplo debe devolver `Borrador para revisar` y `{"nombre":"Aretes de corona","cantidad":3,"precio_mxn":35}`. El nombre se pide como descripción visual en español; se rechazan caracteres numéricos y vocabulario numérico o comercial, como «Aretes a 500 pesos». Este filtro no sustituye la revisión humana del significado y la foto. Salida 0 indica validación local o borrador válido; salida 1 indica rechazo sin mostrar respuesta cruda ni clave. Validar el formato WAV no comprueba que la grabación contenga voz ni que coincida con la transcripción.

Pruebas sin inferencia: `PYTHONPATH=. python3 -m unittest tests.test_borrador_catalogo`. Para dejar de usarlo basta con no ejecutar el comando; no instala procesos ni modifica configuración.

Referencias verificadas el 15-12-2026: [audio de OpenRouter](https://openrouter.ai/docs/guides/overview/multimodal/audio), [límites de precio y fallback](https://openrouter.ai/docs/guides/routing/provider-selection), [WAV en Python](https://docs.python.org/3/library/wave.html). La [ficha de Ember](https://openrouter.ai/meta/muse-ember-1.1:free) anuncia su retiro el 16-12-2026; esta prueba no sustituye automáticamente un modelo retirado.
