# Libreta y Chicharra

Bot de WhatsApp para cobrar con CoDi usando la API de pey. Python 3.12, solo stdlib.

## Cómo correrlo

Copia `.env.example` a `.env`, llénalo y carga esas variables en tu shell. Luego:

    PYTHONPATH=. python3 -m chicharra

Escucha en `HOST:PORT` (por defecto `127.0.0.1:8787`).

## Despliegue

El bot corre en un VPS propio, en un contenedor Docker `python:3.12-slim` llamado `libreta-y-chicharra`, detrás de Caddy, en https://chicharra.169.58.159.184.sslip.io

Los webhooks van a `<URL>/webhooks/pey` y `<URL>/webhooks/whatsapp`.

Los secretos viven en Doppler, proyecto `libreta-y-chicharra`, config `prd`. No se copian a mano ni van en git.

En el servidor todo está en `/opt/libreta-y-chicharra`: `app/` con el código (montado de solo lectura), `data/` con las bases SQLite y los respaldos diarios, y `sync-env.sh`.

`sync-env.sh` baja las variables de Doppler y reinicia el contenedor. El script fija `PORT`, `REGISTRO_PATH`, `LIMITES_PATH` y `PUBLIC_URL` para el contenedor.

Para preparar la actualización, desde una copia local limpia con `main` igual a `origin/main`, ejecuta `scripts/deploy.sh --dry-run`. No consulta el remoto. Sin argumentos también simula.

Una persona del equipo ejecuta `scripts/deploy.sh --apply` para actualizar el código y reiniciar el contenedor. El script actualiza `origin/main`, comprueba que coincida con `main` y prepara el código en el servidor antes de activarlo. Si falla la activación, intenta restaurar la versión anterior. Luego verifica que `/health` responda `{"ok": true}`; si falla, sale con error. Para volver a una versión anterior, una persona debe restaurarla manualmente en el servidor y repetir la revisión de salud. Si una interrupción deja `.deploy.lock`, una persona debe comprobar que no haya otro despliegue y revisar `.deploy.*` antes de quitar el candado.

Merge a main no despliega solo.

## Variables de entorno

Todas están en `.env.example`. Las que más se mueven:

- `BOCINA_TOKEN`: token de la página de la bocina. Vacío, la bocina queda apagada.
- `MENSAJE_TOKEN`: token de `POST /mensaje`, que se manda como `Authorization: Bearer <token>`. Vacío, la ruta no existe.
- `PUBLIC_URL`: URL pública en HTTPS. Sin ella no salen links de pago, pedidos ni la guía.
- `PUESTO_NOMBRE` y `PUESTO_RUTA`: se agregan al concepto de cada cartón. Verifica el alias contra la cuenta receptora antes de configurar PUESTO_NOMBRE. Es obligatorio para emitir códigos de cobro. El bot muestra el nombre configurado localmente.

### Confirmación local del receptor

Antes de habilitar cobros, la persona responsable comprueba en pey el comercio y la cuenta asociada a la clave. Si se usa PEY_BANK_ACCOUNT_ID, debe coincidir con la cuenta revisada. En una terminal privada con el entorno del servicio cargado, ejecuta `python3 -c 'from chicharra.server import Config, huella_receptor; print(huella_receptor(Config()))'`. Guarda el resultado en PUESTO_VERIFICADO fuera de Git y reinicia el servicio.

La huella registra la configuración revisada. No consulta el banco. Cambiar clave, cuenta, URL o alias requiere repetir el cotejo. Mientras falte o difiera, el servidor pausa los cobros y conserva la conciliación. ROTAR_RESPALDOS solo activa la eliminación con el valor exacto 1. Usa 0 para conservar todas las copias.

## Comandos

Por WhatsApp, desde el número del dueño (`OWNER_WHATSAPP`). Todo cobro pide `confirmar <código>` antes de salir.

- `cobra <monto> al <número>`: cobro push al banco del cliente
- `cobra <monto>`: QR de un solo cobro, vence en 10 minutos
- `qr`: QR del puesto
- `link <monto>`: link de pago
- `cartón <nombre> $<precio>`: QR fijo para imprimir y pegar
- `mis cartones` y `baja cartón <nombre>`
- `atiende <nombre>`: a nombre de quién se apuntan los pagos nuevos; la primera vez crea su etiqueta de persona
- `etiquetas`: lista las etiquetas de persona y de venta
- `etiqueta <nombre>` y `baja etiqueta <nombre>`: etiquetas de venta, como Playeras
- `baja persona <nombre>`: si es quien atiende, ya nadie queda atendiendo
- `cobra <monto> #Playeras`, `cobra <monto> al <número> #Playeras`, `link <monto> #Playeras`: el cobro sale con esa etiqueta de venta; si no existe se crea
- `efectivo 50; 80` o `apunta 50 en efectivo`: apunta efectivo con código
- `borra el último`: elimina solo el último efectivo confirmado; conserva pagos digitales
- `total de la semana`, `medidor del mes` y `métricas`: consultas privadas de lo registrado
- `inciertos` y `resolver <id> como fallida` o `creada`: revisión con código; creada exige id de pey asociado
- `corte`: lo recibido hoy, por cartón, por etiqueta de venta y por persona
- `cuadrar`: trae de pey los pagos de cartones que no llegaron por webhook
- `pedido <qué>: <vecino> <monto>, <vecino> <monto>`: un link por vecino; `pedido` solo muestra el último; si un link falla a la mitad, `pedido completar` arma los que faltan con un código nuevo
- `entregado <vecino>`
- `guía`: liga a la guía de uso

### Apartados de bazar

En el chat privado de la dueña, manda un mensaje o una foto con este pie de foto. Incluye el lote completo, una pieza por línea.

```text
apartados
F1 morado $50: Ana > Laura
F1 verde $45: Sofía
F2 collar $80: Ana
F3 anillo $35: Luz ? Eva
```

Usa el número de foto y el nombre de la pieza. Con `>` indica el orden del hilo original. Si hay duda, usa `?` para dejar esa pieza en revisión. Usa un alias distinto por clienta y escríbelo igual en todas sus piezas.

Ana suma $130, Laura queda en fila por el morado y Sofía suma $45. El anillo queda pendiente. El bot solo lee el texto del lote y devuelve una vista previa. No guarda fotos, aparta inventario ni cobra. Para corregir, reenvía el lote completo.

## Etiquetas por HTTP

Con el mismo `Authorization: Bearer <MENSAJE_TOKEN>` de `/mensaje` (sin token la ruta no existe):

- `GET /etiquetas`: `{"persona": [...], "venta": [...]}`, solo las activas
- `POST /etiquetas` con `{"clase": "persona" o "venta", "nombre": "..."}`: la crea o reactiva, responde 201; nombre inválido da 400
- `DELETE /etiquetas?clase=venta&nombre=Playeras`: la da de baja; 404 si no hay una activa

## Bocina

Abre `/bocina#token=<BOCINA_TOKEN>` en el teléfono o la compu que se queda en el puesto. Lee en voz alta cada pago que entra. El token va en el `#` para que no viaje en la URL al servidor.

## Calculadora y mantenimiento

Abre `/calculadora#token=<MENSAJE_TOKEN>` en el teléfono del dueño. El monto genera un borrador; el código crea el cobro y muestra la imagen QR cuando pey la envía. No compartas esa clave con compradores.

Al iniciar con `python3 -m chicharra`, el mantenimiento hace una consulta cada 300 segundos y respalda el registro una vez al día en `data/respaldos` (junto a `REGISTRO_PATH`). Conserva el cursor por QR y alterna operaciones. El recorrido completo tarda más si hay varios cartones. Los pagos QR recuperados se anuncian como recuperados; `cuadrar` manual conserva su consulta sin pregón. Activa ROTAR_RESPALDOS=1 para conservar 30 días. Por defecto se mantienen todas las copias. Con la rotación activa, después de una copia correcta se eliminan los archivos diarios registro-AAAA-MM-DD.sqlite de 30 días o más. Guarda fuera de esa carpeta las copias que deban conservarse. Los registros previos pueden contener teléfonos.

La suite usa respuestas simuladas. El esquema real del link, la relación entre ids de conciliación y webhooks, el despliegue y el audio del celular siguen pendientes. El tope máximo continúa en $0.01.

## Pruebas

    PYTHONPATH=. python3 -m unittest discover -s tests -v

## Trabajo previo: Varísimo

El paquete `chicharra/` sale del bot que armamos en el hackatón del 7 y 8 de noviembre (Varísimo), copiado del commit `f6eb0d6`, solo con el nombre cambiado. Los endpoints de pey que se agregan después están en `docs/pey-api.md`.

Los pasos para probar están en [pruebas.md](docs/pruebas.md), la descripción en [descripcion.md](docs/descripcion.md) y las dependencias declaradas en [componentes.md](docs/componentes.md).
