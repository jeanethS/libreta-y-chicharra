# Componentes previos y servicios

## Ruta clásica del puesto

| Componente | Uso |
| --- | --- |
| Varísimo, repo codi-informal, commit f6eb0d6 | Base previa del bot: WhatsApp, cobro push y QR, firmas de webhook, confirmación, transcripción y lectura de tickets. El README conserva la declaración original |
| API de pey | Cuenta destino, cobros CoDi, links y consultas de transacciones; recepción de sus webhooks firmados |
| Meta WhatsApp Cloud API | Canal de mensajes cuando WHATSAPP_PROVIDER es meta |
| Kapso | Canal alternativo de WhatsApp cuando WHATSAPP_PROVIDER es kapso; no se usan los dos simultáneamente |
| OpenRouter | Transcripción de notas de voz y lectura de tickets si se configura OPENROUTER_API_KEY. El código y `.env.example` usan por defecto `google/gemini-2.5-flash-lite`; `OPENROUTER_MODEL` puede cambiarlo |
| Python y SQLite | Servidor, validaciones y almacenamiento local. Esta ruta no añade dependencias de aplicación |
| API del navegador | Síntesis de voz, audio y Wake Lock de la bocina. Su disponibilidad depende del celular y navegador |

## Ruta del bazar

| Componente | Uso |
| --- | --- |
| AWS CDK, región us-east-2 | Declara los stacks `Bazar` (`infra/`) y `ChicharraWp` (`infra-wordpress/`). `aws-cdk-lib` y `constructs` son dependencias de infraestructura |
| API Gateway HTTP y Lambda Python 3.12 | Catálogo público, webhooks firmados de WhatsApp y pey, apartado y consumidor. Usa `boto3` del entorno de Lambda |
| DynamoDB, SQS FIFO y Secrets Manager | Inventario y bolsitas con escrituras condicionales, cola con reintentos y mensajes fallidos, secretos de la tienda |
| WordPress, WooCommerce y el plugin `wordpress/chicharra` | Catálogo por shortcode y un pedido por bolsita. Instalación y pruebas en [wordpress/README.md](../wordpress/README.md) |
| EC2 temporal con Ubuntu, nginx y MariaDB | Aloja la demo de WordPress. Se apaga el 19 de diciembre de 2026 |
| S3, SSM Parameter Store, Let's Encrypt y wp-cli | Fotos de prueba, credencial de Woo generada al arrancar, certificado HTTPS e instalación de WordPress |
| Meta WhatsApp Cloud API o Kapso v2 | `whatsapp_provider` selecciona el canal para mensajes privados y envío del QR. Por defecto se usa Meta |
| API de pey | QR CoDi de la bolsita y webhook del pago |
| moto 5.1.17 | Simula DynamoDB y SQS, solo en pruebas |

La ruta del bazar lee únicamente texto y no usa modelos de IA ni OpenRouter. Reutiliza de `chicharra/` la lectura de lotes, la firma de webhooks y los clientes de WhatsApp, pey y WooCommerce.

## Pruebas y contratos

Las respuestas de servicios en las pruebas son simuladas. Los endpoints y dudas del contrato de pey están en [pey-api.md](pey-api.md). El 5 de diciembre de 2026, `OPENROUTER_MODEL` en Doppler, proyecto `libreta-y-chicharra`, config `prd`, era `google/gemini-2.5-flash-lite`. El README indica que `sync-env.sh` carga esa configuración y reinicia el contenedor. No se verificó qué modelo ejecutó una inferencia real ni el canal activo de WhatsApp en la entrega.
