# Chicharra en Xochimilco

Propuesta para revisar con Gio. Las cuatro imágenes son referencias de diseño. Las cifras, las ubicaciones y el texto de las pantallas son ilustrativos.

## Qué queremos probar

Una vendedora comparte una foto del puesto. Marca cada pieza y revisa el resultado en una maqueta que la compradora puede girar. Al tocar una pieza abre su ficha y puede pedir turno. Cuando la vendedora mueve una pieza, la lona señala el cambio para revisión. Para la entrega, ambas acuerdan una referencia pública y una ventana de tiempo.

## Reparto propuesto

| Frente | Responsable propuesto | Entrega verificable |
| --- | --- | --- |
| Integración y diseño | Jean y su equipo | Three.js local bajo demanda, inicio, tableros, navegación móvil y pruebas del paquete |
| Puesto | Equipo de Jean | Geometría de madera y lona, foto como textura, marcadores alineados, giro y vista plana |
| Lona | Equipo de Jean | Seis espacios, comparación de dos fotos y revisión de faltantes |
| Radar | Equipo de Jean | Maqueta de canales, citas y punto de encuentro de ejemplo |
| Contrato de datos | Gio y sus agentes, por confirmar | Revisar el vínculo entre fotos, fichas, inventario y apartados, incluida la compatibilidad con el borrador del catálogo del PR #103 |
| Prueba en iPhone | Gio y sus agentes, por confirmar | Probar en Safari la cámara, permisos denegados, giro, carga y retorno a 2D. Registrar modelo, versión, tiempos y errores sin datos personales |

Un archivo por responsable, rama y PR por frente. Confirmar alcance y archivos antes de editar. El motor común está en el PR #105.

## Contrato para discutir

El día de mercado reúne puestos. Cada puesto tiene fichas, una revisión de foto y marcas relativas. La marca enlaza una ficha del mismo puesto. Cada observación de lona indica revisión, celda, hora, posible cambio y decisión de la vendedora. Una celda puede quedar vacía. Un apartado apunta a la pieza, nunca solo a la posición en la foto. Las entregas agrupan apartados, horario y referencia con vencimiento.

Separar observaciones de cámara, estimaciones y decisiones confirmadas. Una foto no contiene las caras ocultas ni garantiza escala. Conservar la foto local salvo publicación explícita. No marcar ventas por desaparición, enviar mensajes automáticos ni activar cobros. Radar de demo usa referencias ficticias. Para el piloto, compartir solo estados de cercanía autorizados y temporales.

## Orden de validación

1. Abrir las tres escenas en móvil y escritorio. Probar también sin WebGL, con movimiento reducido y sin sensores.
2. Usar dos fotos consentidas de la misma mesa, cambiar un objeto y variar la luz. Corregir la detección sin cambiar existencias. Verificar que al girar el puesto cada marca abre la ficha correcta.
3. Revisar el mismo apartado en dos teléfonos, cambiar el punto y reconfirmar la cita. Distinguir el radar ilustrativo de la sincronización del piloto.
4. En una fase posterior, ajustar la alineación y umbrales con correcciones autorizadas. Comparar con una versión fija usando fotos separadas por puesto. Medir falsos faltantes, aciertos y correcciones. Mantener la versión anterior ante regresiones. LiDAR y UWB quedan como investigación nativa opcional.

## Referencias

![Puesto de madera, joyería, radar de canales y galería](puesto.png)

![Composición experimental, lona y vistas de operación](escenas.png)

![Quince pantallas para comparar densidad y jerarquía](tableros.png)

![Paleta, controles, marcadores y estados](sistema.png)
