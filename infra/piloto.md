# Piloto de Plaza en Ohio

Dentro de infra ejecutar npm ci, node_modules/.bin/cdk synth --app 'node plaza.js' --no-lookups y node test_plaza.js. Aplicar la plantilla PlazaPiloto con CloudFormation en us-east-2 con CAPABILITY_IAM. Al actualizar conservar el parámetro Vendedoras o sustituirlo por la lista completa de hashes SHA-256 hex de correos verificados en minúsculas sin espacios exteriores, separados por coma. El valor cerrado deshabilita ventas. Tratar esos hashes como privados.

Usar las salidas Login, Cliente y ApiUrl en la web. Registrar una cuenta con correo y autenticador. Publicar solo referencias públicas de encuentro. El aviso de llegada se oculta a los 90 segundos. El historial permanece en DynamoDB. Cada puesto admite 50 piezas y 200 solicitudes acumuladas. Migrar el historial a filas independientes antes de ampliar el piloto. No hay cobros.

## Lealtad del piloto

La titular activa el programa para su puesto y elige el cupo compartido de las promociones de conjunto y horario. El cupo solo aumenta. Las tarjetas son opcionales y privadas. Cada bolsa reúne solicitudes abiertas de una cuenta en ese puesto. Las confirmadas anteriormente siguen su flujo anterior. La cotización se verifica en el servidor al confirmar. Solo la titular valida la compra al entregar la bolsa. La entrega no llama a proveedores de pago.

Los folios de bolsas entregadas generan el historial de sellos y canjes. Un cupón reservado se descuenta del saldo disponible hasta entregar o liberar la bolsa. La condición de versión del puesto protege esos cambios juntos. Antes de superar el límite de 200 solicitudes migrar ese historial y las tarjetas a las particiones descritas en el plan.

La salida Sitio apunta a Amplify Hosting. Comprimir el contenido del directorio generado por plaza/preparar.sh desde su raíz, sin .vercel ni vercel.json. Publicar el ZIP en la rama plaza de bazar-chicharra. Para otro dominio actualizar los orígenes de CORS, el retorno en Cognito y la lista de retorno de plaza/piloto/sesion.mjs.
