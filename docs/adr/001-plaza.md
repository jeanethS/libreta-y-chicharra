# ADR 001. Separar la plaza pública de la operación de cada puesto

## Contexto

El [piloto](../plan-bazar.md) atiende a una sola tienda. En `d6fa0f1`, [el catálogo](../../lambdas/bazar.py) consulta la partición global `pieza` y el consumidor comparte borrador, bolsas y agenda. Dos vendedoras pueden usar el mismo código F1. El servidor temporal de [WordPress](../../infra-wordpress/arranque.sh) restringe las rutas públicas. Sus páginas predeterminadas de compra no sirven como enlaces permanentes.

## Decisión

Servir la [plaza](../spec-plaza.md) como PWA en Vercel. API Gateway y Lambda resuelven el puesto y DynamoDB conserva inventario, fila y citas por puesto. Usar una tabla nueva para el ensayo y mantener el piloto separado. Una transacción decide cada asignación. Serializar eventos FIFO por puesto porque un lote puede tocar varias piezas.

Publicar una vista mínima del directorio y los catálogos. La compradora agrupa bolsas en su dispositivo. WooCommerce queda como integración opcional por puesto, sin decidir disponibilidad. Los enlaces compartidos pertenecen a la plaza.

## Consecuencias

Una misma pieza tiene una autoridad de inventario y un enlace estable. Un evento atascado puede retrasar otros del mismo puesto. Medir antigüedad de la cola por puesto y conservar la versión de cada pieza para resolver escrituras concurrentes.

La separación exige verificar permisos en todas las rutas y probar ambas vías de apartado. La bolsa local se pierde al borrar los datos del navegador. El puesto conserva el turno y puede volver a emitir el acceso privado.

## Estado

Propuesto. Su adopción depende de las pruebas de aislamiento y recuperación del [plan](../plan-implementacion-plaza.md). No autoriza migrar datos, cambiar webhooks ni desplegar.
