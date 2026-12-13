# Chicharra para WooCommerce

Requiere WordPress con HTTPS, WooCommerce en MXN con dos decimales y PHP 8.1 o posterior. La instalación de prueba usa WordPress 7.2, WooCommerce 11.3.2 y PHP 8.3.

1. Desde `wordpress/`, ejecuta `zip -r chicharra.zip chicharra`. En Plugins, sube el ZIP y actívalo después de WooCommerce.
2. En Ajustes > Lectura, guarda la salida HTTPS `CatalogoUrl` del stack Bazar. Publica una página con el shortcode `[chicharra_catalogo]`. Exclúyela de cachés de página y CDN.
3. Habilita enlaces permanentes por nombre. Crea un usuario exclusivo con el rol «Sincronización Chicharra» y genera como administrador una contraseña de aplicación en Usuarios > Editar usuario. Configura `woo_url` (URL del sitio, sin wp-json), `woo_usuario` y `woo_clave` en el secreto del backend. El proxy debe conservar Authorization. Para revocar acceso, elimina la contraseña.
4. Verifica en una tienda de prueba con una bolsita de datos ficticios. El cliente envía `POST /wp-json/chicharra/v1/pedidos` con bolsa y piezas. La orden queda en espera y no ofrece otro checkout. Solo la Lambda que ya validó el evento de pey debe enviar los mismos datos más transaccion a `POST /wp-json/chicharra/v1/pagos`. El plugin no emite cobros. Repetir la referencia debe devolver el mismo pedido.

## Recuperación

Ante un 409, detén la sincronización de esa bolsa. Comprueba que no haya procesos activos y busca el pedido por metadato `_ch_bolsa`. Compara total, piezas, estado y transacción con el registro conciliado. Con respaldo y acceso de administrador, revisa en options la clave `ch_bolsa_` seguida del SHA-256 de la referencia exacta. Si quedó en `creando`, vincula el ID verificado o retira el marcador solo si consta que no se generó ningún pedido. Retira el candado de esa bolsa con sufijo `_lock` solo después de reconciliar. Nunca borres una asociación de pago para repetir un cobro.

## Prueba local

En un WordPress desechable con WooCommerce y el plugin activos, ejecuta desde este directorio:

```sh
wp eval 'require "tests/catalogo.php";'
wp eval 'require "tests/pedidos.php";'
```

Los casos usan una URL simulada y una transacción ficticia. Crean pedidos de prueba y un usuario, por lo que requieren una instalación aislada nueva.
