# Demo temporal de WordPress y WooCommerce

Usa un proyecto de prueba con VPC predeterminada en Ohio. La instancia termina el 19 de diciembre de 2026 a las 23:59 de CDMX. Después se pierden los datos de WooCommerce. Usa solo datos ficticios.

1. Desde esta carpeta, define `CHICHARRA_ZIP` con la ruta absoluta del plugin y `CATALOGO_URL` con el valor de `CatalogoUrl` del stack Bazar. Usa un ZIP de confianza que contenga `chicharra/chicharra.php`. No incluyas secretos. Define `FOTOS_BUCKET` con el nombre del bucket privado que contiene las fotos públicas de prueba en `demo/F1.jpg`, `demo/F2.jpg` y `demo/F3.jpg`.
2. Revisa los cambios y crea el stack una sola vez. Cambiar el ZIP o la URL en una instancia desplegada requiere recrear la demo. Conserva el perfil y la región al consultar o borrar el stack.

```bash
export AWS_PROFILE=hackathon-mexico AWS_REGION=us-east-2
npm ci --ignore-scripts
node test.js && npm run synth
npx cdk diff --app 'node app.js' --no-change-set
aws cloudformation deploy --stack-name ChicharraWp --template-file cdk.out/ChicharraWp.template.json --capabilities CAPABILITY_IAM
aws cloudformation describe-stacks --stack-name ChicharraWp --query 'Stacks[0].Outputs'
```

3. Espera que HTTPS muestre el catálogo en la salida `WordPress`. Comprueba que `/wp-admin/` devuelva 404 y que un POST anónimo a `/wp-json/chicharra/v1/pedidos` devuelva 403. Si falla el arranque, revisa la consola de la instancia. El stack puede terminar antes de que WordPress esté instalado.
4. Lee el SecureString `/ChicharraWp/<Instancia>` con el SDK desde un proceso de confianza. Copia solo `woo_url`, `woo_usuario` y `woo_clave` al secreto del consumidor. No imprimas ni guardes la respuesta en Git. Verifica un pedido ficticio por HTTPS y borra el parámetro después de transferirlo.
5. Antes de retirar la demo, desvincula las credenciales de Woo del consumidor. Borra el parámetro si sigue presente. El apagado automático no elimina los recursos auxiliares. Elimina el stack al terminar.

```bash
aws cloudformation delete-stack --stack-name ChicharraWp
aws cloudformation wait stack-delete-complete --stack-name ChicharraWp
```
