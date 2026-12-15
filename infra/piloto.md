# Piloto de Plaza en Ohio

Dentro de infra ejecutar npm ci, node_modules/.bin/cdk synth --app 'node plaza.js' --no-lookups y node test_plaza.js. Aplicar la plantilla PlazaPiloto con CloudFormation en us-east-2 con CAPABILITY_IAM. Al actualizar conservar el parámetro Vendedoras o sustituirlo por la lista completa de hashes SHA-256 hex de correos verificados en minúsculas sin espacios exteriores, separados por coma. El valor cerrado deshabilita ventas. Tratar esos hashes como privados.

Usar las salidas Login, Cliente y ApiUrl en la web. Registrar una cuenta con correo y autenticador. Publicar solo referencias públicas de encuentro. El aviso de llegada se oculta a los 90 segundos. La siguiente lectura de la titular o compradora, o una escritura del puesto, elimina el aviso vencido. Sin actividad puede permanecer almacenado. Cada puesto admite 50 piezas y 200 solicitudes activas. El piloto admite 20 solicitudes pendientes por persona y puesto y 500 tarjetas por puesto. Estos límites no cancelan pedidos previos. Los avisos actualizan la versión de lectura pero conservan la de inventario. Las operaciones comerciales pueden continuar si solo cambiaron los avisos. Los enlaces públicos consultan un solo puesto. La plaza general y las sesiones autenticadas siguen leyendo el conjunto. No hay cobros.

## Carga por lote

La acción lote de POST /plaza la usa solo la titular con la versión vigente del puesto. Recibe foto (WebP en base64 sin metadatos, con las mismas reglas que la acción foto) e items de 1 a 20 piezas con nombre, categoría, precio en centavos, cantidad y marca [x,y] entre 0 y 10000. Se guarda todo o nada en una sola escritura condicionada por versión. Reemplaza la foto y las marcas, y agrega las piezas al final del inventario. Las piezas existentes conservan ids, stock y reservas, pero dejan de tener marca. Responde 409 si el puesto pasaría de 50 piezas o si la versión cambió. El cuerpo admite 180 000 caracteres para incluir la foto de hasta 160 000 caracteres y 20 nombres con escapes JSON.

## Lealtad del piloto

La titular activa el programa para su puesto y elige el cupo compartido de las promociones de conjunto y horario. El cupo solo aumenta. Las tarjetas son opcionales y privadas. Cada bolsa reúne solicitudes abiertas de una cuenta en ese puesto. Las confirmadas anteriormente siguen su flujo anterior. La cotización se verifica en el servidor al confirmar. Solo la titular valida la compra al entregar la bolsa. La entrega no llama a proveedores de pago.

Los folios de bolsas entregadas generan el historial de sellos y canjes. Un cupón reservado se descuenta del saldo disponible hasta entregar o liberar la bolsa. La condición de versión del puesto protege esos cambios juntos. A partir de 40 filas cerradas se archivan bolsas completas en H#puesto por versión en la misma transacción, conservando al menos las últimas diez filas. La tarjeta muestra movimientos recientes y saldo histórico. Vigilar el tamaño del puesto al crecer las socias. Se reconocen los últimos 20 identificadores de escritura por puesto. Tras un corte, revisar la bolsa antes de repetir, sobre todo si se recargó la página.

## Despliegue desde GitHub

El flujo test valida el bot y Plaza en los PR. Al actualizar main, publica el código de la función Operar si cambió el ZIP y después publica la web en la rama plaza de Amplify en us-east-2. Para repetir una publicación usa Actions → test → Run workflow sobre main. Verifica el estado de Amplify y las rutas de la demo en el paso final.

El rol PlazaGitHubMain confía en el sujeto OIDC de main con los identificadores inmutables del propietario y del repositorio. Las variables de Actions PLAZA_AWS_ROLE y PLAZA_FUNCTION contienen el ARN del rol y el nombre de la función. Los cambios de infraestructura siguen el procedimiento de CloudFormation. El flujo deja fuera el VPS y los cobros.

Para probar el paquete desde plaza ejecuta `sh preparar.sh demo /tmp/sitio-plaza` con un destino nuevo. Los recursos de prueba se encuentran en plaza/demo.

La publicación de la API y la web es secuencial. Si falla Amplify después de actualizar la función, la API nueva sigue activa. Corrige la causa y reejecuta el flujo sobre main. Para revertir código, revierte el cambio mediante un PR.

El trabajo de pruebas ejecuta las funciones de navegador con Chrome y Playwright sobre el paquete preparado, con servicios simulados. Cada PR sube y descarga el paquete, comprueba los hashes y compara el contenido antes de aprobarlo. El artefacto caduca a los dos días. Después ejecuta el flujo completo desde main con workflow_dispatch para reconstruirlo. El trabajo de despliegue valida la revisión antes de iniciar, compara el hash de la función y comprueba que Amplify sirve la revisión esperada.

Para repetir la prueba de recuperación sin AWS ejecuta `python3 -m unittest discover -s tests -p test_deploy_plaza.py`. El doble simula una publicación fallida después de la actualización de la función y una discrepancia de hash que detiene la publicación web. Nunca repitas un cobro para comprobar el despliegue.
