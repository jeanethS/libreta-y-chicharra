# Chicharra Plaza. Especificación del piloto multipuesto

Propuesta del 13 de diciembre de 2026. Base `d6fa0f1`. [Plan de implementación](plan-implementacion-plaza.md) · [ADR 001](adr/001-plaza.md) · [Reglas de venta](plan-bazar.md) · [Guardrails](guardrails.md).

## Perfiles y recorridos

[Ver las seis pantallas, el flujo de accesorios y los contratos de promociones](plaza/experiencia.md). Una persona puede comprar, vender y recolectar. Cambiar de perfil descarta la vista privada anterior y vuelve a validar permisos en el servidor. El perfil activo nunca concede acceso por sí solo. La cámara y la red de puestos se evalúan por separado. Los sellos y descuentos se ensayan con bolsas simuladas, sin cambiar el tope ni las reglas de cobro.

## Objetivo de campo

Una compradora descubre dos puestos de Xochimilco, pide una pieza en cada uno y recoge ambas en una salida. Cada vendedora conserva el orden de su publicación, ve solo sus pedidos y puede seguir anotando solicitudes con mala señal.

Ensayo con dos puestos ficticios, un teléfono de captura por puesto y dos compradoras de prueba. Sin cobros, contactos reales, publicación automática ni lectura de grupos. Las funciones de esta especificación están propuestas. La demo estática y el bot de una tienda no acreditan este flujo.

## Experiencia y enlaces

| Ruta propuesta | Quién entra y qué puede hacer |
|---|---|
| `/`, `/explorar` | Cualquiera filtra por categoría, colonia, horario o punto público. Lista accesible y mapa opcional con MapLibre. Mostrar horario y última actualización. |
| `/p/{puesto}` | Ver portada, reglas, próximos puntos y catálogo del puesto. Si está cerrado, mostrar cuándo vuelve o permitir explorar otros. |
| `/p/{puesto}/{pieza}` | Ver foto, precio MXN, disponibilidad, canal de prioridad y acción según estado. QR y tarjeta compartida resuelven a esta misma URL. |
| `/bolsita` | La compradora reúne sus accesos privados, separados por puesto, y compara horarios. Cada puesto conserva su propia bolsa. |
| `/entregas` | La compradora solicita recolección. Las candidatas consultan oportunidades por zona. Solo las partes asignadas abren Faro y la cita privada. Sin acceso, explicar cómo pedirlo. |
| `/vender`, `/panel` | Alta por invitación verificada, edición del puesto, carga de fotos, inventario, fila y agenda del puesto activo. |
| `/publicaciones` | La dueña comparte la ficha, revisa el borrador de Copilot y abre Replay por foto. Importar no cambia inventario ni envía mensajes. |
| `/demo` | Recorrido con ejemplos identificados y reinicio local. Conservar el video anterior con su alcance original. |

Cada puesto y pieza recibe un identificador público estable que nunca se recicla. F1 es una etiqueta visible que se puede repetir en otro puesto. Mantener alias anteriores si cambia el nombre. Servir la ficha al abrir directamente, recargar o escanear el QR. La vista previa de un post usa foto y enlace estables. La ficha consulta el estado actual al abrir.

| Estado | Acción en la ficha |
|---|---|
| Disponible | «Mío» abre el hilo de la foto con texto copiable. Ofrecer mensaje privado solo cuando las reglas lo permitan. Abrir la ficha no aparta. |
| Apartada | Solicitar lugar en fila si la dueña la habilitó. Mostrar la posición solo en la vista privada. |
| En revisión | Explicar que la dueña está comprobando el orden. Detener asignaciones de esa pieza. |
| Vendida u oculta | Conservar la URL con alternativas del puesto. Retirar foto y datos de una pieza oculta. |

Compatibilidad en Vercel. `/catalogo` abre la plaza, `/whatsapp` muestra ayuda para pedir y compartir, `/demo.mp4` conserva el video. Las rutas heredadas `/shop/`, `/cart/`, `/checkout/`, `/my-account/` y `/sample-page/` llevan a explorar, bolsita, instrucciones de entrega, acceso y demo respectivamente. Retirar enlaces vacíos del menú y pie de WordPress o sustituirlos por destinos absolutos de la plaza mientras exista el sitio. No abrir rutas de administración en Nginx.

Ningún enlace publicado por la plataforma debe terminar en 404. Un identificador inventado sí devuelve 404 con búsqueda y regreso a la plaza. Mantener errores propios de API y recursos ausentes. Si falla la red, mostrar la última copia pública con su hora, sustituir «Disponible» por «Por confirmar» y bloquear confirmaciones hasta verificar el inventario en línea.

## De la publicación al apartado

1. La vendedora prepara foto, descripción, precio en centavos, canal de prioridad y punto público. Revisa el borrador antes de publicar. Para el primer ensayo, usar imágenes de prueba aprobadas. Al habilitar cargas propias, validar formato, tamaño y propiedad, retirar metadatos de ubicación y publicar solo la copia procesada.
2. La tarjeta incluye puesto, F1, precio, enlace y regla de turno. Si se comparte en varios grupos, indicar el hilo que cuenta. Ofrecer copiar cuando compartir no esté disponible. El chat y el envío quedan bajo control de la persona.
3. La dueña anota alias, pieza y orden observado en el hilo. Un comentario reenviado es dato de entrada. La compradora conserva su lugar aunque nunca visite la plaza. Ni la hora del teléfono ni el orden de sincronización deciden quién gana.
4. Sin red, guardar solicitudes pendientes en IndexedDB con identificador estable y secuencia local. Mostrar «Pendiente de sincronizar». Al volver, reenviar por puesto en orden. Ante un hueco o conflicto, conservar la captura y pedir revisión. Limpiar las entradas aceptadas y separar sesiones al cambiar de puesto. Avisar antes de cerrar sesión con pendientes.
5. Proponer asignaciones hasta agotar las unidades de cada variante. Cada unidad tiene id único aunque aparezca en varias fotos. Revisar con la dueña si la cantidad pedida supera el saldo. Si falta evidencia, hay empate o dos canales reclaman prioridad, aislar la pieza en revisión. La dueña confirma la versión exacta. Un cambio de precio, orden o disponibilidad invalida esa propuesta.
6. La confirmación escribe pieza, bolsa, fila y resultado de operación en una transacción. Al liberar, volver a disponible o proponer a la siguiente según la regla del puesto y con aprobación de la dueña. Una pieza con cobro pendiente o incierto permanece bloqueada. Entregar, apartar y pagar son hechos distintos.

## Entregas y ubicación

La bolsita cruza localmente puntos públicos y ventanas de tiempo. En el ensayo, dos citas en el mismo punto de 16:00 a 16:30 y de 16:15 a 17:00 permiten sugerir las 16:15. Si no se cruzan, ofrecer citas separadas. Cada dueña confirma su cita. Guardar instantes en UTC y mostrar la zona de Ciudad de México.

La compradora elige «Voy en camino» y puede activar GPS por cita. El teléfono calcula distancia al punto mientras la página está visible. Propuesta inicial para «cerca» con distancia más margen de precisión de hasta 150 m. Si la lectura es imprecisa, usar aviso manual. «Ya llegué» requiere un toque. No inferir entrega por proximidad.

Transmitir solo cambios de estado y renovar cada 30 s mientras la sesión esté activa. Cada pulso pierde vigencia a los 90 s. Mostrar «Sin actualización» si se vence, incluso si DynamoDB aún conserva la fila. Detener al retirar permiso, cerrar la cita o llegar a 30 minutos. Al ocultar la página, pausar y señalar el último dato. La dueña puede avisar de un cambio de punto y pedir reconfirmación.

El radar muestra alias de prueba y estados de las citas propias. Nunca publica coordenadas, trayectos ni otras compradoras. El mapa público solo usa puntos acordados. Las capturas de Chabacano muestran puestos sin lugar fijo y ofertas de recolección, sin constancia de entrega. Distinguir línea, dirección y referencia aunque coincida la estación. Sin GPS, sin mapa o con mala señal, ofrecer referencia escrita, hora y texto para copiar. Un aviso local pendiente no equivale a un aviso recibido.

## Contratos propuestos

Prefijo de API `/v1`. El servidor resuelve la sesión y sus permisos antes de leer datos privados. La ruta selecciona el recurso. El cuerpo nunca otorga permisos. La dueña entra con cuenta verificada y MFA. Una invitación privada de un solo uso, con vencimiento y revocación, concede a la compradora acceso solo a su bolsa y cita. Intercambiarla por sesión y excluirla de URLs públicas, analítica y registros.

| Operación | Entrada y resultado |
|---|---|
| `GET /puestos` | Filtrar por zona y punto. Devolver fichas públicas paginadas con cursor. |
| `GET /puestos/{p}` | Devolver perfil público, reglas y piezas. En `/p/{puesto}/jornadas/{id}` mostrar el punto de esa jornada mientras esté vigente. La dueña usa `PUT /puestos/{p}/jornada` con versión y vencimiento. Ocultar datos vencidos aun antes de la limpieza. |
| `GET /puestos/{p}/piezas/{id}/historial` | Replay privado de la dueña. Registrar decisiones y cambios de inventario en la misma transacción. No almacenar capturas ni conversaciones. |
| `POST /recolecciones` | Compradora con acceso a la bolsa. Crear solicitud abierta. En `POST /recolecciones/{id}/ofertas` validar ventanas y capacidad. Mostrar a candidatas solo zonas y requisitos. |
| `POST /recolecciones/{id}/asignar` | Solicitante. Exigir oferta vigente, versión y solicitud abierta. Una transacción reserva la capacidad y una sola recolectora. Conflicto 409. Emitir Faro temporal por encuentro. Revocar accesos al cancelar. Tras la recogida exigir relevo de custodia. |
| `GET /puestos/{p}/piezas/{id}` | Devolver ficha pública, estado y versión. Excluir alias, cola, contactos, bolsas y citas. |
| `POST /puestos/{p}/piezas` | Dueña. Crear borrador con foto validada, precio entero positivo, nombre y canal. Devolver id y versión. |
| `POST /puestos/{p}/piezas/{id}/publicar` | Dueña. Confirmar versión del borrador y devolver URL canónica. |
| `POST /puestos/{p}/piezas/{id}/turnos` | Dueña. Registrar solicitud y devolver referencia y versión de la propuesta. No cambia el inventario. |
| `POST /puestos/{p}/piezas/{id}/confirmar` | Dueña. Validar propuesta, versión de pieza y código de un solo uso. Devolver referencia de bolsa y nuevo estado. |
| `GET /bolsas/{id}` | Participante autorizada. Devolver solo sus piezas, posición y cita del puesto. |
| `PUT /bolsas/{id}/cita` | Dueña. Proponer punto, inicio, fin y versión de cita. Un cambio invalida la aceptación anterior. |
| `POST /citas/{id}/aceptar` | Compradora. Aceptar la versión vigente y habilitar avisos manuales. GPS requiere permiso aparte. |
| `PUT /citas/{id}/pulso` | Participante. Enviar estado y secuencia creciente de la sesión activa. El servidor fija vigencia y rechaza sesiones revocadas. |
| `GET /puestos/{p}/entregas` | Dueña. Una lectura por ventana activa para todas sus citas. Devolver estado, hora de actualización y vigencia. |

Ejemplo de captura de la dueña

```json
{"operacion":"op-demo-17","secuencia":17,"alias":"Ana","canal":"facebook","hilo":"publicacion-a","foto":"foto-2","version_foto":1,"variante":"destellos","cantidad":1,"orden":2,"version_pieza":4}
```

Ejemplo de aviso privado `{"operacion":"op-demo-18","secuencia":3,"estado":"cerca"}`.

Cada captura usa una secuencia por dispositivo y puesto. Cada pulso usa otra por sesión de cita. Cada mutación lleva `operacion` única. Repetir la misma solicitud autorizada devuelve el resultado anterior. Reutilizar el id con otro cuerpo, saltar una secuencia de captura o confirmar una versión vieja devuelve 409 con instrucción para revisar. Distinguir sesión ausente (401), falta de permiso (403), entrada inválida (400) y saturación (429 con espera). Al reconectar, descartar pulsos vencidos y enviar solo el estado vigente de una sesión activa.

## Propuestas aceptadas

El [primer corte](plan-implementacion-plaza.md#propuestas-aceptadas-y-primer-corte) conecta la captura de un puesto (1) con la publicación por lote. En paralelo, el bazar colectivo de prueba (9) permite buscar por foto (7) entre dos catálogos ficticios. Se mantienen los límites de cobro y privacidad.

| # | Propuesta | Objetivo y límite | Responsables propuestos |
|---|---|---|---|
| 1 | Escáner de puesto | De una foto de la lona a piezas numeradas que la dueña corrige. Después, IA para sugerir categorías y descripciones, siempre con revisión. | Jeaneth cliente, Gio API |
| 2 | Capturas de hilos FB a fila | La dueña sube capturas propias y obtiene filas revisables. No confirma ni guarda la imagen. | Jeaneth |
| 3 | Probador virtual AR | Ver una pieza a escala con la cámara, local. Sin subir video. Mantener medidas escritas. | Gio |
| 4 | Ruta multipedido | Ordenar las paradas de una compradora o recolectora por horarios y puntos públicos. Permitir reordenar sin seguimiento continuo. | Gio |
| 5 | Radar de oportunidades | Mostrar puestos abiertos cerca de la compradora y piezas disponibles de sus categorías favoritas. Elegir zona manualmente o calcular distancia en el celular con permiso. | Jeaneth |
| 6 | Inventario por voz | Dictar nombre, cantidades y precio por pieza, con lectura de vuelta del borrador y confirmación antes de publicar. | Jeaneth |
| 7 | Búsqueda visual entre puestos | Encontrar piezas parecidas en la plaza a partir de una foto. | Gio |
| 8 | Recolectora inteligente | Sugerir asignaciones y horarios. La solicitante decide. | Gio |
| 9 | Bazar colectivo temporal | Vitrina con piezas de puestos que se suman por voluntad propia, con vigencia y QR. | Jeaneth demo, Gio reglas |

La dueña elige la foto que hace pública. Las imágenes de búsqueda, las capturas de comentarios y las vistas de cámara permanecen en el dispositivo. Los resultados de similitud son sugerencias y nunca apartan una pieza.

### Contrato del primer corte (propuesto)

- `plaza/piloto/escaner.mjs` exporta `detectar(imageData)`. Devuelve hasta 20 pares `[x,y]` enteros normalizados de 0 a 10000, con la misma convención de marcas que el gemelo. Separa candidatos por contraste sobre fondo uniforme. Piezas que se tocan pueden aparecer juntas. La dueña puede corregir las marcas.
- `plaza/piloto/editor-lote.mjs` exporta `abrirEscaner(p, publicar)`. Crea su propio diálogo con selector de archivo y propone piezas numeradas con nombre, categoría, precio en MXN, cantidad y marca, todo editable. Tras revisión explícita llama `await publicar({foto, items})`, que devuelve booleano. En la demo `p={piezas:[]}` y `publicar=null` permiten probar sin guardar.
- `POST /plaza` con `{accion:'lote', puesto, version, foto, items}`. `foto` es WebP en base64 sin metadatos. Cada item lleva `nombre`, `categoria`, `precio` en centavos, `cantidad` y `marca:[x,y]`. Guarda todo o nada por titular. Reemplaza foto y marcas y agrega inventario sin tocar piezas existentes.
- La sesión debe pertenecer a la titular del puesto indicado. Se aplican las reglas de alta individual (1 a 99 999 999 centavos, 1 a 100 unidades y categoría válida), hasta 20 altas por lote y 50 piezas en total por puesto. La foto reemplaza el gemelo anterior, incluidas sus marcas. Los apartados existentes se conservan. Un lote inválido devuelve 400, una versión antigua o falta de capacidad devuelve 409, una sesión ausente devuelve 401 y un intento de otra cuenta devuelve 403. Tras un timeout se consulta el puesto antes de volver a intentar.

### Bazar colectivo inicial

Demo local en `plaza/publica/` sobre el catálogo ficticio de Xochimilco. La búsqueda por foto compara color y composición en el teléfono con una heurística. La foto no se sube ni se guarda. El resultado se llama «parecidos», no coincidencia. QR y enlace compartible llevan a la misma vista. La versión con puestos reales exige que cada uno se sume, fije vigencia y pueda retirarse, y pasa antes por los [guardrails](guardrails.md).

## Datos y límites

| Clave de partición propuesta | Clave de orden y contenido |
|---|---|
| `PLAZA#zona` | `PUESTO#p` con nombre, portada, horario, categoría y punto público. |
| `PUESTO#p#PIEZAS` | `PIEZA#id` con precio en centavos, estado, versión y referencia de foto. |
| `PUESTO#p#FILA#id` | `SOLICITUD#ref` con alias, origen y orden comprobado. Registro de cabecera con versión de propuesta. |
| `PUESTO#p#PRIVADO` | Prefijos para bolsa, cita, operación, borrador, código, secuencia, historial y recolección. El catálogo público nunca expone el registro privado. |
| `PUESTO#p#PULSOS` | Una fila por cita con secuencia, estado y vencimiento. Sobrescribir sin historial. |

Separar la lectura pública de la privada también en IAM. Mantener `GET /catalogo` del piloto aislado. Las respuestas privadas llevan `Cache-Control: no-store`. La PWA solo cachea recursos y fichas públicas. El modo sin red requiere haber abierto la plaza antes. El ensayo usa alias ficticios y termina con limpieza de sesiones, pendientes resueltos y datos de prueba.

Fuera del primer corte quedan Crowd con datos reales, pagos, acceso automático a grupos, seguimiento en segundo plano, cálculo de rutas con tráfico y agentes que ejecuten decisiones comerciales. Ver los [criterios de aceptación](plan-implementacion-plaza.md).
