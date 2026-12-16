# Última pieza y radar de entregas en tres sesiones

Desde la raíz, usa Chrome, Node con Playwright, Python 3.12 y Moto con DynamoDB como en las pruebas de Plaza. Las dependencias deben estar instaladas antes de iniciar. El build del sitio puede necesitar npm.

```sh
export PLAZA_PAQUETE="$(mktemp -d)/sitio"
(cd plaza && sh preparar.sh demo "$PLAZA_PAQUETE")
node scripts/ensayo-plaza.cjs 42
node scripts/ensayo-plaza.cjs 43
```

Cada ejecución crea una tabla temporal. La semilla alterna qué navegador llega primero al servicio local tras pulsar Mío en dos ventanas. El servicio procesa las solicitudes en ese orden y descarta la primera respuesta antes de entregarla a Chrome. El ensayo falla si el reintento cambia de identificador, si quedan dos pedidos, si divergen las versiones o si pasan más de 20 segundos desde que se repite el intento. La salida estándar es una línea JSON con observaciones de la API y de las pantallas. Los diagnósticos van a stderr.

Tras el reintento, la vendedora confirma el pedido por la API local. La compradora que obtuvo la pieza pulsa «Ya llegué». El radar de la vendedora debe mostrar el puesto y la pieza correctos, recibir el aviso sin recargar y volver a «Sin aviso» al adelantar el reloj de su navegador hasta el vencimiento. La otra compradora recibe un 403 si intenta avisar y su radar queda vacío.

Las tres sesiones usan identidades simuladas. El ensayo no prueba el inicio de sesión real ni la red entre celulares. Los tiempos corresponden a Chrome local. Para medir el impacto en campo, usa la pantalla de impacto con el mismo lote y tarea en ambos métodos. Alterna el orden en cinco pares de recorridos. Registra segundos y mensajes de aclaración sin guardar conversaciones. Separa estos datos de las simulaciones.
