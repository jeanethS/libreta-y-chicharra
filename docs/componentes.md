# Componentes previos y servicios

| Componente | Uso |
| --- | --- |
| Varísimo, repo codi-informal, commit f6eb0d6 | Base previa del bot: WhatsApp, cobro push y QR, firmas de webhook, confirmación, transcripción y lectura de tickets. El README conserva la declaración original |
| API de pey | Cuenta destino, cobros CoDi, links y consultas de transacciones; recepción de sus webhooks firmados |
| Meta WhatsApp Cloud API | Canal de mensajes cuando WHATSAPP_PROVIDER es meta |
| Kapso | Canal alternativo de WhatsApp cuando WHATSAPP_PROVIDER es kapso; no se usan los dos simultáneamente |
| OpenRouter | Transcripción de notas de voz y lectura de tickets si se configura OPENROUTER_API_KEY. El modelo depende de OPENROUTER_MODEL y de la configuración vigente |
| Python y SQLite | Servidor, validaciones y almacenamiento local. No se añadieron dependencias de aplicación |
| API del navegador | Síntesis de voz, audio y Wake Lock de la bocina. Su disponibilidad depende del celular y navegador |

Las respuestas de servicios en las pruebas son simuladas. Los endpoints y dudas del contrato de pey están en [pey-api.md](pey-api.md). Antes de la entrega se confirma qué canal y modelo usa el despliegue real.
