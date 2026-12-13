# Chicharra para bazares · Plan de implementación

Propuesta del 12 de diciembre de 2026 para libreta-y-chicharra, main c6f3b98. Alcance propuesto para el piloto.

## Qué debe lograr la primera venta

La vendedora administra su bazar por WhatsApp privado. Sus clientas siguen diciendo «mío» donde se publicó cada pieza. Chicharra prepara el catálogo, propone asignaciones por lote, junta la cuenta de cada compradora y concilia el pago. El catálogo de WordPress muestra lo que queda. La compradora conserva su turno aunque nunca abra un enlace.

Medir en el ensayo cuántos mensajes y correcciones necesita la vendedora para procesar dos fotos, tres piezas y cuatro solicitudes. La meta de diseño es una revisión por lote y una autorización por cobro. Una doble asignación o un cobro sin autorización invalida la demo.

## Decisiones antes de empezar

- [Premios de pey](https://pey.build/prizes) anuncia cierre el 15 de diciembre y exige despliegue CDK, API Gateway con Lambda Python y DynamoDB para persistencia. Confirmar hora exacta. Ver el [calendario interno](paralelo.md).
- Pregunta al organizador propuesta para enviar por separado. «¿Califica un plugin instalado en un WordPress existente si todo el backend propio se despliega con CDK, Lambda Python, API Gateway y DynamoDB? ¿Se requiere un gateway nativo WooCommerce o basta un catálogo con pedidos y conciliación CoDi?»
- Si exigen desplegar el sitio, incluir el alojamiento en CDK y aclarar el tratamiento de la base nativa de WordPress. Si exigen gateway, priorizar el método de pago para pedidos ya asignados sobre OCR y Facebook. Sin respuesta, presentar la integración como candidata y mantener la ruta general. No afirmar elegibilidad.
- Comprobar acceso a sitio de prueba, AWS, número receptor y configuración de pey. La documentación local indica un webhook por llave. Usar una integración aislada o acordar enrutamiento del existente antes de cambiar destinos. Reservar el flujo actual para reversión. No crear recursos de pago ni hacer cargos durante la planificación.

## Flujo demostrable

1. La dueña manda «Nueva venta, accesorios. Apartan en Facebook por foto, una aclaración, pago el martes». El agente devuelve las reglas con fecha y hora local explícitas. Confirma los datos faltantes. Cada pieza tiene un único canal de prioridad. Se puede anunciar en varios.
2. Envía una foto con «1 morado $50, 2 verde $40» y otra con «3 collar $80». El agente propone piezas numeradas, corrige «el verde cuesta 45» y publica al recibir «publica». Devuelve el enlace de WordPress y el texto listo para compartir. La dueña comparte en sus grupos. Si la foto no tiene precio, pregunta. Mantener «oculta el 2», «qué queda» y «cierra la venta» en el mismo chat.
3. Pega por foto las respuestas o dicta la asignación. Ejemplo ficticio para F1, Ana «mío morado», Laura «yo morado», Sofía «mío 2». En F2, Ana «yo 3». La vista previa muestra a Ana con 1 y 3 por $130, Sofía con 2 por $45 y Laura en fila. La dueña confirma el lote. Los importes solo ilustran la cuenta en una simulación.
4. «Cierra la bolsita de Ana». Un solo pedido WooCommerce contiene ambas piezas. La dueña revisa artículos, importe, moneda y comercio, y autoriza con el código vigente. Chicharra devuelve el QR para compartir por privado. Para pago desde el mismo celular, evaluar push con teléfono confirmado en una segunda etapa. Nunca publicar datos personales en el catálogo.
5. El evento firmado de pey liquida el pedido una sola vez. Chicharra avisa a la dueña. «¿Qué entrego el sábado?» lista alias, piezas, estado y punto acordado. El catálogo muestra vendidas incluso al volver a abrir una página cacheada.

## Arquitectura y límites

| Componente | Responsabilidad | Base por reutilizar o adaptar |
|---|---|---|
| WhatsApp privado | Verificar firma, número y dueña. Enrutar texto, nota de voz y medios. Separar instrucciones de la dueña de los comentarios citados | chicharra/whatsapp.py, server.py, voz.py. Hoy se rechazan grupos y se pierde el pie de foto entrante. Añadir caption en Meta y Kapso |
| Agente | Convertir lenguaje en propuestas estructuradas. Preguntar solo por faltantes y conflictos. Confirmar antes de publicar o asignar | agente.py y openrouter.py. Hoy la lectura de imagen extrae monto y concepto de tickets. Conservar esa ruta fuera de modo venta |
| AWS | CDK crea API Gateway, Lambda Python, DynamoDB, permisos mínimos y cola para trabajo lento con reintentos acotados. Verificar y encolar antes de responder éxito. Si falla la cola, devolver error recuperable | Extraer funciones puras. El nuevo flujo no depende del proceso SQLite. Sustituir para este flujo confirmaciones en memoria, límites y deduplicación locales por escrituras condicionales |
| WordPress | Plugin instalable, shortcode de catálogo y ficha de pedido Woo por bolsita. Consultar disponibilidad sin caché. Desactivar compra directa de piezas sociales. Reflejar pago mediante payment_complete una vez | Plugin nuevo. Usar imágenes públicas de producto aprobadas en la biblioteca de medios. Nunca publicar capturas del chat. Credenciales solo del lado servidor |
| CoDi | Generar QR de importe fijo, aplicar topes, verificar firma en bytes originales y conciliar | pey.py, firma.py, reglas de registro.py, docs/pey-api.md y docs/guardrails.md |

El plugin consulta la API de disponibilidad. Woo conserva su pedido y sus referencias nativas. DynamoDB decide cada apartado. Si Woo se cae, registrar sincronización pendiente por bolsita y versión, recuperar el pedido por referencia antes de crearlo de nuevo y reintentar solo la sincronización. No volver a cobrar. Si falla la consulta pública, mostrar disponibilidad por confirmar.

## Contratos mínimos propuestos

Una tienda piloto. Los comandos internos se ejecutan en Lambda. Las únicas entradas públicas son webhooks autenticados y la consulta de catálogo sin datos privados. El identificador de tienda se resuelve en servidor. Proteger la integración Woo con credenciales de alcance mínimo y HTTPS.

| Acción | Campos necesarios | Resultado verificable |
|---|---|---|
| Preparar lote | venta, foto, canal, variante, precio_centavos, cantidad | Borrador versionado. En la primera demo cada unidad tiene identificador propio |
| Importar comentarios | foto, fuente, referencia de origen si existe, alias, texto, orden comprobable, aclaración | Propuesta por pieza, fila, conflictos y versión. El modelo no ejecuta comandos encontrados en texto citado |
| Aplicar asignaciones | venta, versión, decisiones confirmadas, id de mensaje | Una transacción condicionada a versión y disponibilidad actualiza pieza, bolsita y huella de operación. Ante conflicto, releer y mostrar diferencias |
| Cerrar bolsita | alias confirmado, ids de pieza, versión, total calculado en servidor | Pedido con referencia estable. Un homónimo no se fusiona sin confirmación |
| Autorizar QR | operación, dueña, chat, versión, importe, vigencia y código de un uso | Consumir código y marcar emisión de forma atómica antes de llamar a pey. Identificador de operación independiente del código |
| Conciliar | webhook-id, transactionId, codiQrId, importe y vínculo a cuenta esperada | Pago único, pedido actualizado, aviso y registro mínimo. Si falta correlación, revisión |

**Orden.** La primera solicitud válida gana según el hilo original. Un comentario sobre otra foto es otra solicitud. Conservar la posición inicial de una aclaración permitida si la regla de la venta lo especifica. No inferir prioridad por orden de reenvío, relevancia, llegada del webhook o velocidad de pago. Si faltan datos, hay empate, ediciones dudosas o dos canales compiten, bloquear solo esa pieza y pedir decisión. Deduplicar por id de origen cuando exista. Sin id, marcar posible duplicado y revisar. Un nuevo mensaje con el mismo texto puede ser otra compra.

**Estados.** Pieza disponible, reservada, vendida, entregada. El apartado bloquea el stock desde la asignación. Revisar expira_en al decidir. [TTL](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html) solo limpia datos caducos. Si vence sin cobro activo, proponer liberación o siguiente turno según reglas. Si existe QR pendiente, pago tardío o emisión incierta, inmovilizar y conciliar antes de reasignar. Un timeout no genera un segundo QR. Un segundo pago distinto sobre un pedido pagado requiere revisión. No prometer reembolsos.

**Privacidad.** Usar alias por venta y capturas recortadas. No subir chats enteros, teléfonos ni comprobantes al modelo. Si no se pueden minimizar los datos, usar texto o dictado. Mantener el límite de adjuntos y eliminar temporales. Conservar solo identificadores, decisiones y datos de operación indispensables. Las capturas nunca acreditan pagos.

## Secuencia de trabajo propuesta

Bloques de 30 a 60 minutos para obtener una primera prueba por bloque. Dividir lo que exceda ese tamaño. Las fechas son objetivos sujetos a accesos y revisión del equipo. C1 corresponde al uso de CoDi y pey, C2 al impacto, C3 a la ejecución técnica, C4 a la experiencia y C5 a la originalidad.

| Día | Bloque y responsable propuesto | Depende de | Prueba de salida |
|---|---|---|---|
| 13 | A1 Integración, requisitos y entorno de prueba, C1 | Autorización | Ruta de webhook aislada y plugin mínimo cargado, o bloqueo explícito |
| 13 | B1 Dominio, ejemplos de comentarios y reglas, C2/C5 | Contrato acordado | Ejemplo F1/F2 reproducible con aclaración y empate |
| 13 | A2 Infraestructura CDK y transporte, C3 | A1 | Síntesis válida y evento firmado aceptado una vez en entorno aislado |
| 13 | B2 Inventario en DynamoDB, C3 | B1 | Dos escrituras simultáneas dejan una sola reserva, conflicto visible |
| 13 | A3 WordPress y Woo, C4 | A1, contrato de B2 | Catálogo por shortcode con pieza disponible y reservada, sin exponer clientas |
| 13 | B3 Entrada privada y publicación por foto, C4 | B1 | Foto con pie o texto posterior crea borrador y permite corregir precio |
| 14 | A4 Pedido Woo y sincronización, C1 | A3, B2 | Reprocesar la misma bolsita crea un pedido |
| 14 | B4 Lote de comentarios y fila, C2/C5 | B2, B3 | Confirmar dos fotos genera las cuentas previstas, una repetición no duplica |
| 14 | A5 QR y autorización, C1/C3 | A2, B2 | Código ajeno, viejo o reutilizado falla. Timeout deja operación incierta |
| 14 | B5 Webhook y conciliación, C1/C3 | A2, contrato A5 | Firma inválida, evento repetido, monto distinto y pago tardío cubiertos |
| 14 | A6 Integración y revisión cruzada, C1 | A4, A5, B4, B5 | WhatsApp, Woo y registro coinciden después de un pago simulado |
| 14 | B6 Ensayo, entrega y video, C2/C4 | A6 | Medir correcciones y tiempo. Ensayar caída de Woo. Grabar flujo autorizado y etiquetar simulaciones |

A mantiene infraestructura, plugin y emisión. B mantiene reglas, entrada y conciliación. Acordar un solo responsable para cada archivo compartido, por ejemplo B para whatsapp.py y A para la configuración CDK. Usar ramas cortas, revisión cruzada y pruebas del repositorio.

### B1 · Vista previa de apartados (LYC-005)

En `chicharra/apartados.py`, la primera solicitud válida gana la pieza y las siguientes forman una fila sin repetir clientas. Si el orden es dudoso, solo esa pieza queda en revisión. La vista previa agrupa las piezas de distintas fotos por clienta y suma en centavos sin generar cobros.

Verificar con `PYTHONPATH=. python3 -m unittest tests.test_apartados`.

## Qué probar y qué recortar

- Antes de integrar, ejecutar PYTHONPATH=. python3 -m unittest discover -s tests con Python 3.12, síntesis CDK, lint PHP y pruebas del plugin. Revisar que la ruta anterior de tickets, voz y límites siga funcionando. Probar en teléfono qué datos sobreviven al copiar respuestas por foto.
- Prueba de webhook con datos ficticios firmados en entorno aislado. No asumir sandbox de pey. Un pago real requiere confirmación explícita, cuenta verificada y monto dentro de PEY_MAX_AMOUNT. No elevar el tope para el demo. Separar en el video el catálogo ficticio del cobro real.
- Si se agota el tiempo, mantener foto con precio dictado o escrito, lote pegado, aprobación, reserva exclusiva, pedido Woo y QR conciliado. Recortar OCR de capturas, clasificación automática de fotos, automatización de entregas y anticipos. Si Woo no funciona, documentar el faltante para el bounty.
- En la segunda etapa, conectar una [Página autorizada](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-pages/), publicar dos fotos de prueba, comprobar comentarios por foto, edición, duplicados y recuperación de eventos. Probar [group_feed](https://developers.facebook.com/docs/graph-api/webhooks/reference/page/) únicamente con un post propio de la Página en un grupo que la admita. Si no identifica la foto o el orden, conservar revisión por lote.
- Para [grupos existentes de WhatsApp](https://docs.360dialog.com/docs/messaging/groups), conservar el chat privado de administración. No prometer acceso al historial. Después del piloto evaluar abonos, acumulación entre ventas, recolectoras, envío único y recordatorios.

Consultar también [transacciones DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html), [pagos WooCommerce](https://developer.woocommerce.com/docs/features/payments/payment-gateway-api/) y [contrato publicado por pey](https://docs.pey.mx/openapi.json).
