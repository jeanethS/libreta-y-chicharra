# Bazar de una tienda en us-east-2

Desde la raíz, con Node 22 y uv, sin credenciales ni despliegue:

```sh
(cd infra && npm ci --ignore-scripts && npm run synth)
PYTHONPATH=. uv run --no-project --python 3.12 --with 'moto[dynamodb,sqs]==5.1.17' python -m unittest infra.test_bazar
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

`SecretoArn` referencia un secreto JSON existente en Secrets Manager con wa (secreto de app Meta), negocio (phone_number_id), titular (remitente autorizado), verificacion (token de alta) y pey (secreto Standard Webhooks). Todos son strings. No incluir valores en Git.

- `WhatsappUrl`, GET /webhooks/whatsapp para el desafío de Meta. POST con X-Hub-Signature-256 sobre bytes originales. Solo texto privado de la titular.
- `PeyUrl`, POST /webhooks/pey con webhook-id, webhook-timestamp y webhook-signature según [pey](../docs/pey-api.md). Solo eventos de pago de QR y push.

200 tras encolar o ignorar eventos fuera de alcance. 401 por firma inválida, 413 sobre 64 KiB, 503 ante fallo de cola. SQS intenta tres entregas antes de aislar el mensaje. El consumidor deduplica por id de mensaje o por webhook y transacción. En Tabla quedan pendientes entrada por mensaje y transaccion por transactionId. TTL de texto de un día y eventos de 30 días, con borrado eventual.

Falta conectar la aprobación de la dueña y la conciliación con Woo. Recibir el evento no acredita pago. No apuntar webhooks activos ni habilitar cobros.
