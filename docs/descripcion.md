# Libreta y Chicharra

Libreta y Chicharra ayuda a un puesto de tianguis a cobrar y llevar su libreta por WhatsApp. El dueño prepara cartones de precio fijo con QR de CoDi, registra efectivo y consulta el corte por día, semana, persona o etiqueta de venta. Una página de bocina anuncia los pagos confirmados con monto y referencia. También tiene un modo discreto.

La integración con pey crea cobros QR, push y links de pago. Cada cobro exige un código del dueño. Los webhooks firmados registran las transacciones una vez; la conciliación consulta pagos que no llegaron por webhook. La calculadora privada permite preparar un QR sin escribir una frase. Un respaldo diario conserva la base local.

El proyecto reutiliza el bot Varísimo y amplía el flujo para cartones, libreta y pedidos entre puestos. El prototipo tiene pruebas locales con respuestas simuladas. Siguen pendientes la validación del API con pagos reales, la prueba del despliegue de punta a punta y el piloto en tianguis. El máximo de cobro continúa en $0.01.
