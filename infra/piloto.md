# Piloto de Plaza en Ohio

Dentro de infra ejecutar npm ci, node_modules/.bin/cdk synth --app 'node plaza.js' --no-lookups y node test_plaza.js. Aplicar la plantilla PlazaPiloto con CloudFormation en us-east-2 con CAPABILITY_IAM. Al actualizar conservar el parámetro Vendedoras o sustituirlo por la lista completa de hashes SHA-256 hex de correos verificados en minúsculas sin espacios exteriores, separados por coma. El valor cerrado deshabilita ventas. Tratar esos hashes como privados.

Usar las salidas Login, Cliente y ApiUrl en la web. Registrar una cuenta con correo y autenticador. Publicar solo referencias públicas de encuentro. El aviso de llegada se oculta a los 90 segundos. El historial permanece en DynamoDB. Cada puesto admite 50 piezas y 200 solicitudes acumuladas. Migrar el historial a filas independientes antes de ampliar el piloto. No hay cobros.
