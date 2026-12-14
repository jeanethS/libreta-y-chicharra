# Plan de implementación de Chicharra Plaza

Propuesta para la [especificación multipuesto](spec-plaza.md) y el [ADR 001](adr/001-plaza.md). No cambia el calendario ni el alcance del [ensayo de una tienda](plan-bazar.md).

## Coordinación con Gio y Jeaneth

Usar el [backlog de Hacks](plaza/TASKS.md) con el [kit UAK](https://github.com/JoahanMorales/upiixia-agentic-kit) local en modo sprint. Validar desde la raíz con `bash ~/.uak-kit/kit/.uak/bin/graph --file docs/plaza/TASKS.md --min-wave1 2` (versión probada `1a1008a`). El [PR 17](https://github.com/jeanethS/libreta-y-chicharra/pull/17) mantiene el kit fuera del repo. El grafo ordena tareas, sin activar claims remotos ni auto-merge.

Una línea de entrega desde el [ensayo del bazar](paralelo.md) hasta las vistas de [compra y puesto](plaza/experiencia.md). Conservar las pruebas de conciliación y Woo antes de tocar los módulos compartidos. En paralelo arrancan seis incrementos aislados con datos simulados en plaza/publica, lambdas/puestos.py, plaza/fila, plaza/tarjetas, plaza/entregas y plaza/red. Integrar en el orden del grafo. Una sesión por worktree. La otra persona revisa el contrato y la prueba antes de integrar. Los tiempos son estimaciones del primer incremento. Dividir cada frente por las pruebas indicadas si rebasa 400 líneas.

Después de A y B, ensayar el [caso de accesorios](plaza/experiencia.md) con alias ficticios. En dos fotos con tres y dos unidades, registrar un «Yo» en la primera y dos en la segunda. Tras confirmar una unidad por solicitud deben quedar dos y cero. Reenviar los comentarios no cambia el saldo. Probar por separado el conjunto de $110. Separar el canje de sellos del piloto de cobro. Comparar los resultados del radar C con el modo manual antes de sumar recolectoras. Los experimentos de cámara pueden correr con fotos ficticias en paralelo. Si fallan, conservar marcadores manuales, entrada de medidas y revisión humana.

## Qué se puede probar primero

Con el primer corte se puede evaluar si una compradora encuentra dos puestos y entiende dónde pedir una pieza. La fila compartida requiere el segundo corte. Para probar cercanía entre teléfonos hace falta el tercero. Marcar los datos simulados en pantalla y registrar el commit de cada ensayo.

| Corte | Dependencias | Criterio para avanzar |
|---|---|---|
| A. Recorrido público | A1, A2 | Dos puestos ficticios navegables desde QR y enlace, con tres estados de inventario y sin destinos rotos. |
| B. Operación por puesto | B1 a B6 y A | Dos dueñas autorizadas completan una venta simulada con desconexión, sin cruce de datos ni doble apartado. |
| C. Entrega coordinada | C1 a C3 y B | Dos citas en una salida, con y sin GPS. Medir demora real y comprobar que los avisos caducan. |

Cada fila de trabajo parte de una prueba que falla y termina con esa prueba en verde. Separar en PR de menos de 400 líneas con documentación y pruebas del cambio. Asignar un dueño de archivo por ola según [paralelo](paralelo.md). Serializar los cambios de infraestructura y de las dos rutas de apartado.

## A. Plaza y enlaces

| Trabajo | Alcance y prueba de salida |
|---|---|
| A1. Navegación | Crear `plaza/` en el repo con páginas móviles, manifiesto, catálogo de prueba y estados vacío, cerrado y sin red. Usar dos puestos con el mismo F1. Al abrir cada ficha directamente, comprobar que el puesto, la foto y el precio corresponden. |
| A2. Compartir | Generar QR de URL canónica, vista previa, texto copiable y alternativa al menú de compartir. Añadir rutas compatibles en Vercel y coordinar con el responsable de Woo la retirada de enlaces del tema temporal después del ensayo. Probar el recorrido completo de enlaces descrito abajo. |

A1 puede avanzar en paralelo con B1 usando el mismo contrato de ficha. La demo de Vercel previa se conserva hasta verificar la nueva en una URL de prueba. No enlazar la IP temporal desde los QR.

## B. Inventario y solicitudes

| Trabajo | Dependencia | Alcance y prueba de salida |
|---|---|---|
| B1. Identidad | Ninguna | Definir en `lambdas/` el contexto de puesto a partir de una sesión de prueba verificada. Separar permisos de compradora, dueña y recolectora. Probar cambio de perfil sin acceso residual. Negar por defecto. Probar acceso cruzado con un id válido del otro puesto y sesión vencida. Para datos reales, resolver proveedor de identidad, MFA y recuperación antes del alta. |
| B2. Persistencia | B1 | En `infra/app.js` crear recursos aislados de prueba y permisos mínimos. Sustituir en el flujo nuevo las claves globales y el grupo FIFO constante por claves de puesto. Revisar la condición IAM de lectura que hoy solo acepta `pieza`. Comprobar que la función pública no puede consultar filas privadas. |
| B3. Catálogo | B2, A1 | Conectar directorio, detalle y panel con los endpoints de la especificación. Probar borrador, edición de precio, publicación, ocultación y cierre sin liberar apartados. Usar primero fotos aprobadas. Separar la carga de archivos propios hasta verificar procesamiento y autorización. |
| B4. Fila única | B3 | Compartir las condiciones de versión y deduplicación entre [apartar](../lambdas/bazar.py) y [la confirmación por lote](../lambdas/flujo.py). Conservar el lote atómico y la fila de [apartados](../chicharra/apartados.py). Verificar Replay tras cada transacción. Probar conflicto entre ambos caminos con la misma pieza, precio cambiado y repetición después de perder la respuesta. |
| B5. Captura sin red | B4, A2 | Comparar Copilot contra captura manual en diez hilos sintéticos. Medir tiempo y correcciones. Mantener captura manual si no reduce trabajo. Guardar la cola local antes de mostrar el acuse. Reanudar con el mismo id al recuperar conexión o reabrir. Ofrecer revisión ante 409 y espera progresiva ante 429. No reintentar cobros. Verificar reinicio, duplicado y cambio de puesto con pendientes. |
| B6. Bolsita privada | B4 | Emitir acceso de un uso a la bolsa de prueba. Agrupar localmente bolsas de dos puestos y probar revocación, doble canje y acceso desde otro dispositivo. La dueña A nunca recibe la lista de B. |

Comprobar con datos sintéticos que retrasar eventos de A no impide procesar B. El grupo FIFO sirve para ordenar el procesamiento del puesto. El orden de «mío» sigue el hilo original. Si en el futuro se conecta WhatsApp, resolver la tienda desde eventos autenticados antes de encolar. No modificar el webhook del piloto.

## C. Puntos de encuentro y radar

| Trabajo | Dependencia | Alcance y prueba de salida |
|---|---|---|
| C1. Agenda | B6 | Definir punto público, ventana y confirmación por cita. Probar asistencia semanal, cambio de referencia con el mismo enlace y cancelación. Medir cuántas preguntas de ubicación quedan después de compartir la tarjeta. En diciembre de 2026, aceptar el 29 para punto medio y rechazar el 22. Validar prepago entre semana y contraentrega sabatina por separado. Mostrar referencia escrita aunque falle el mapa. |
| C2. Cercanía | C1 | Implementar primero los avisos manuales. Añadir GPS opcional en primer plano y cálculo local. Probar precisión insuficiente, permiso denegado, cierre, suspensión y eliminación de la sesión. Inspeccionar peticiones y registros en busca de coordenadas del dispositivo. |
| C3. Actualización | C2 | Consultar una vez por puesto activo cada 10 s con desfase aleatorio. Pausar pestañas ocultas, espaciar tras 429 y marcar datos vencidos por hora del servidor. Validar que un pulso retrasado no reactiva una cita cerrada. |

Presupuesto inicial con dos paneles y cuatro sesiones activas. Las lecturas consumen 2/10 solicitudes por segundo y las renovaciones 4/30, unas 0.33 en total en régimen estable. Faltan cambios de estado, catálogos, reintentos y webhooks. El [stage actual](../infra/app.js) configura 5 solicitudes por segundo y ráfaga de 10. Aislar el ensayo y medir antes de ampliar. Si el percentil 95 supera 15 s con red estable, revisar frecuencia, caché y carga antes de decidir si conviene un canal persistente.

## Verificación de enlaces

1. Tomar las rutas de la especificación y recorrer además los enlaces reales de encabezado, tarjetas, pie, botones, QR y texto compartido. Verificar destino y contenido esperado con GET, recarga y apertura en una pestaña nueva. Validar también fotos, video, iconos y manifiesto.
2. En móvil y escritorio, revisar rutas con y sin barra final, usuario sin sesión, puesto cerrado, pieza vendida, alias anterior y enlace vencido. Una URL privada vencida ofrece renovar acceso sin mostrar datos.
3. Revisar por separado los cinco enlaces del menú de WordPress mientras el sitio exista. No dar por arreglado WordPress porque funcione Vercel. Verificar que la API sigue rechazando solicitudes no autorizadas.
4. Fallar la prueba por destino publicado roto, bucle, pantalla vacía o página de inicio disfrazada de detalle. Una pieza inexistente devuelve 404 útil. No interceptar errores de la API con el HTML de la PWA.

## Ensayo de campo en Xochimilco

Usar dos puestos A y B, una pieza F1 por puesto, alias inventados y un punto público acordado. Probar primero con ubicación simulada. El GPS del dispositivo se activa solo si la participante acepta.

| Escenario | Evidencia mínima |
|---|---|
| Abrir ambos QR y compartir F1 desde A | Dos URLs distintas. Texto y foto correctos. Cero enlaces publicados rotos. |
| Anotar tres solicitudes en A durante tres minutos sin red y seguir operando B | Tras reabrir y reconectar, tres registros únicos en orden revisado. B sigue disponible. |
| Confirmar F1 de A desde dos caminos y repetir una petición | Un apartado, una sola bolsa para la ganadora y la otra solicitud en fila o revisión. F1 de B intacta. |
| Intentar consultar la bolsa de B con la sesión de A | Acceso denegado sin alias ni detalles de B. |
| Juntar las dos citas y retirar el permiso de ubicación de una | Una salida sugerida, avisos manuales disponibles y estado vencido a los 90 s como máximo sin renovación. |
| Elegir dos ofertas simultáneas para una bolsa y abrir Faro sin red tras precargarlo | Una asignación válida. La otra recibe conflicto. El símbolo identifica el encuentro. Sin validación, el relevo queda pendiente. |
| Cerrar cita y reproducir un aviso anterior | La cita permanece cerrada. Ninguna confirmación de pago ni aviso a proveedores reales. |

Registrar versión, dispositivos, latencias, duplicados, correcciones y resultado por escenario en el PR del cambio. Evitar capturas con identificadores o ubicaciones personales. Separar evidencia local, entorno de prueba y teléfonos físicos.

## Salida y reversión

- Ejecutar las pruebas del bot, las de infraestructura con Moto y la síntesis CDK. Verificar carreras también en DynamoDB de prueba antes de afirmar exclusión entre procesos. Comprobar la plantilla de WordPress si cambia el menú.
- Comparar el cambio de infraestructura antes de aplicarlo. Detener si reemplaza tablas o colas del piloto. Sembrar solo datos ficticios en la tabla nueva. Sin migración ni escritura doble en este ensayo.
- Bloquear la salida por fuga entre puestos, doble asignación, pérdida de pendientes, rastreo sin consentimiento o cualquier cobro. Desactivar primero las escrituras nuevas, conservar pendientes para conciliación y volver a la versión pública anterior. Mantener las fichas compartidas en modo lectura hasta resolverlas.
- Al finalizar, revocar accesos de prueba, retirar sesiones de ubicación y eliminar datos sintéticos después de conciliar. Requerir revisión de otra persona antes del merge. El despliegue se decide aparte.

## Propuestas aceptadas y primer corte

Ver [contratos y límites](spec-plaza.md#propuestas-aceptadas). Se propone revisión cruzada entre Jeaneth y Gio. Cada fase incluye una prueba de aceptación y PRs de menos de 400 líneas.

| Estado | Qué hay |
|---|---|
| Base del piloto | Lona con marcas, gemelo y medición en `plaza/piloto`, enlaces por pieza, sellos y promociones. |
| Primer incremento | Detección local, editor revisable y alta de lote. Búsqueda visual y QR del bazar sobre el catálogo de prueba. |

No dar un ítem por hecho hasta verlo con su prueba en verde en `main`. Una demo local no acredita la versión con datos reales.

### Primer corte

| Fase | Dependencia | Prueba de salida |
|---|---|---|
| P1. Detección | Ninguna | `detectar` sobre imágenes sintéticas devuelve 0 a 20 pares enteros en 0 a 10000, ordenados de forma estable, y 0 en fondo uniforme. Con 25 objetos recorta a 20. Verificar corrección manual de sombras y piezas juntas. |
| P2. Editor | P1 | `abrirEscaner` con `p={piezas:[]}` y `publicar=null` no guarda nada. Cada propuesta se edita. Sin revisión explícita no llama a `publicar`. Si `publicar` devuelve `false`, conserva el borrador. Operable con teclado y legible con lector de pantalla. |
| P3. API de lote | B1, B2 | Todo o nada por titular. Si falla una pieza se descarta el lote completo. Otra titular, sesión vencida, versión vieja, foto con EXIF o GPS, precio fuera del rango del catálogo y más de 20 items se rechazan con su código. Repetir el lote no duplica inventario. Una dueña no modifica el puesto de otra ni consulta sus pedidos. |
| P4. Bazar demo | A1 | Búsqueda por foto sobre catálogo ficticio sin ninguna petición con la imagen, comprobado en la pestaña de red. QR y enlace abren la misma vista. Texto sin «IA», porcentaje de acierto ni puestos reales. |

P1 y P4 no dependen entre sí y corren en paralelo. P2 puede avanzar con detección simulada. P3 espera a la identidad de puesto de B1 y se integra con la tabla de B2. Archivos por dueño según [paralelo](paralelo.md). Medir con diez fotos de lona ficticias cuántas marcas corrige la dueña y cuánto tarda, frente a marcarlas a mano. Si el escáner no ahorra tiempo, conservar el marcado manual y no ampliar.

### Fases siguientes

| Propuesta | Después de | Prueba de salida |
|---|---|---|
| 1 IA para categorías y descripciones | P3 y revisión de privacidad | La foto sale del dispositivo solo con consentimiento de la dueña. Todo texto sugerido se edita antes de publicar. Medir correcciones. |
| 2 Hilos FB a fila | B4, B5 | Diez capturas sintéticas a filas con alias, pieza y orden, todas revisadas. Sin lectura automática de grupos. Conservar ids y no guardar la imagen. |
| 6 Inventario por voz | P3 | Dictado a borrador con cantidades. Procesar en el dispositivo o con aviso explícito. Sin red, caer a captura manual. |
| 3 Probador AR | A1 | Prueba de escala con una pieza de medidas conocidas. Si la cámara falla, mostrar medidas escritas. |
| 4 Ruta multipedido | C3 | Ordenar cinco recogidas por proximidad y ventanas. Señalar horarios incompatibles, permitir reordenar y comparar el tiempo con la ruta manual. |
| 8 Recolectora inteligente | 4, HACK-108 | Proponer agrupaciones compatibles con la ruta y capacidad declaradas. Solo compartir detalles de bolsas aceptadas. Probar rechazo y revocación sin doble asignación. |
| 5 Radar de oportunidades | P4, C1 | Filtrar puestos por categoría y distancia al punto público. Probar permiso denegado, horario vencido y pieza agotada. Ningún resultado muestra la ubicación de una persona. |
| 7 Búsqueda visual entre puestos | P4 y B3 | Solo piezas públicas de puestos que lo aceptan. Medir aciertos con fotos ficticias antes de describirla en pantalla. |
| 9 Bazar colectivo real | P4, B6 | Cada puesto se suma y se retira. Vigencia, QR por jornada y revisión de [guardrails](guardrails.md). Cero datos reales sin esa revisión. |

## Después del piloto

Después de HACK-108, Jeaneth evalúa Crowd con datos sintéticos y Gio revisa la agregación. Usar zonas y semanas fijas, mínimo propuesto de cinco participantes distintos por indicador y ningún filtro que permita reconstruir grupos menores. Mantenerlo apagado con datos reales hasta revisar privacidad, consentimiento y retiro. La apertura a comercios reales, la sincronización por puesto con WooCommerce y cualquier integración de pagos requieren una revisión separada de los [guardrails](guardrails.md).
