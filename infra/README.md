# Bazar de una tienda en us-east-2

Desde la raíz, con Node 22 y uv, sin credenciales ni despliegue:

```sh
(cd infra && npm ci --ignore-scripts && npm run synth)
PYTHONPATH=. uv run --no-project --python 3.12 --with 'moto[dynamodb,sqs]==5.1.17' python -m unittest infra.test_bazar infra.test_flujo
```

## WooCommerce

El servidor de WordPress consulta por HTTPS la salida `CatalogoUrl`, GET /catalogo sin autenticación, sin caché. Ante error muestra disponibilidad por confirmar. No permite comprar ni apartar desde el catálogo.

```json
{"piezas":[{"id":"P1","nombre":"Aretes","precio_centavos":5000,"estado":"disponible","imagen_url":"https://example.org/aretes.jpg"}]}
```

`precio_centavos` es entero en MXN. Estados públicos: disponible, apartada, vendida, revision. En la salida `Tabla`, cargar solo productos aprobados con pk=pieza, sk=id estable, version numérica inicial 1, nombre público, precio_centavos y estado. Omitir imagen_url salvo foto HTTPS pública aprobada sin parámetros. Nunca usar capturas, alias o información personal en esos campos.

## Reserva interna

Solo IAM con lambda:InvokeFunction sobre la salida `ApartarArn`, después de confirmar orden y titular. Una pieza por operación.

```json
{"id":"P1","version":1,"bolsa":"B1","mensaje":"M1"}
```

Usar referencias opacas. Transacción sobre pieza disponible y versión actual, línea de bolsa y huella única. Devuelve apartada, repetida o conflicto. Releer ante conflicto. Ante error transitorio reusar el mismo mensaje. No decide quién ganó ni procesa lotes.

## Webhooks aislados

`SecretoArn` apunta al JSON de la tienda. Usa `negocio` para el único `phone_number_id`, `titular` para el remitente autorizado con código de país y `pey` para la firma de pagos. No guardes valores en Git.

`WhatsappUrl` recibe texto privado de la titular en `POST /webhooks/whatsapp`. Elige un solo canal por tienda.

- Meta es el predeterminado. Omite `whatsapp_provider` o usa `meta`. Configura `wa` para validar `X-Hub-Signature-256`, `verificacion` para el desafío GET y `wa_token` para enviar.
- Para Kapso usa `whatsapp_provider` igual a `kapso`, `kapso_webhook_secret` para validar `X-Webhook-Signature` sobre el cuerpo original y `kapso_api_key` para texto e imágenes. Suscribe el número a `whatsapp.message.received` en v2, sin agrupación de mensajes (buffering). Los lotes devuelven 400. Para números de México se admite la misma línea con prefijo 52 o 521.

- `PeyUrl`, POST /webhooks/pey con webhook-id, webhook-timestamp y webhook-signature según [pey](../docs/pey-api.md). Solo eventos de pago de QR y push.

200 tras encolar o ignorar eventos fuera de alcance. 401 por firma inválida, 413 sobre 64 KiB, 503 ante fallo de cola. SQS intenta tres entregas antes de aislar el mensaje. El consumidor deduplica por id de mensaje o por webhook y transacción. En Tabla quedan pendientes entrada por mensaje y transaccion por transactionId. TTL de texto de un día y eventos de 30 días, con borrado eventual.

## Piloto por WhatsApp

Requiere el parser y cliente Woo del PR de WordPress. Agregar al mismo secreto comercio, cuenta (bankAccountId activo verificado), pey_key, woo_url (sitio HTTPS), woo_usuario y woo_clave. Dejar habilitar_qr en false. Solo true booleano permite emisión real por un centavo con PEY_MAX_AMOUNT igual a «0.01». Nunca usar credenciales reales en pruebas.

Secuencia en simulación, sustituyendo los códigos y referencia por los recibidos:

```text
catálogo
F1 morado $0.01

publicar 12345678

apartados
F1 morado $0.01: Ana > Laura

confirmar 23456789

cerrar 123abc123abc

autorizar 34567890
```

Cada bloque es un mensaje privado. La versión de confirmación es un código de un solo uso que fija el lote y las versiones de las piezas durante dos minutos. Cada lote crea una bolsa por alias. No fusiona homónimos entre lotes. No repetir foto y variante de otra venta. Desempatar manualmente las piezas en revisión.

La cola FIFO serializa la tienda. SQS puede retener mensajes 14 días. Procesar los fallidos con la misma referencia. Un timeout del QR deja la bolsa incierta, requiere revisión en pey y no permite reemisión. Pagos sin vínculo o tardíos requieren revisión. La sincronización y los avisos se reanudan sin crear otro cobro. Un timeout de Meta puede duplicar el aviso.

## Operación del piloto

En el mensaje de catálogo se admite una foto pública aprobada al final de cada línea. Ejemplo ficticio:

```text
catálogo
F1 aretes $5 https://example.org/wp-content/uploads/2026/12/aretes.jpg
F2 collar $80
```

También se pueden asociar varias imágenes al borrador con un solo mensaje. Todas las variantes de una foto reciben la misma URL. Se conserva la imagen anterior de las fotos omitidas. Publicar con el código nuevo.

```text
fotos
F1 https://example.org/wp-content/uploads/2026/12/aretes.jpg
F2 https://example.org/wp-content/uploads/2026/12/collar.png
```

En el secreto, configurar catalogo_url con la página HTTPS del shortcode en el mismo host de Woo. Al publicar se devuelve ese enlace o, si falta, woo_url.

Usar el host HTTPS de woo_url, ruta /wp-content/uploads/ y archivo jpg, jpeg, png o webp sin parámetros. La función valida la ruta sin descargar la imagen. La dueña confirma que la foto es pública al publicar. Nunca usar capturas.

- `precio F1 aretes $4.50` cambia el borrador vigente antes de publicar. Usar solo el nuevo código. Crear otro borrador también invalida el anterior.
- `qué queda` muestra piezas disponibles. `oculta F1 aretes` retira una disponible. `cierra la venta` oculta todas las disponibles e invalida la publicación pendiente. Mantiene apartados, pagos y piezas en revisión. Máximo 98 disponibles por cierre atómico.
- `entrega 123abc123abc 2026-12-19 Plaza Norte` programa o cambia la cita de la bolsita con esa referencia. Usar alias de prueba y puntos públicos, sin domicilios particulares.
- `entregas 2026-12-19` lista las citas del día con alias, punto, piezas y estado de bolsa. Agregar el punto al final para filtrar. La agenda privada vence a los 30 días del apartado. Una cita no confirma el pago.
