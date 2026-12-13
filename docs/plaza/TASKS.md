# Plaza · Backlog UAK para el sprint

Una línea de trabajo. Los primeros incrementos aislados se pueden probar con datos ficticios antes de integrar las dependencias. Las pruebas y rutas se crean en cada tarea. Ver [plan](../plan-implementacion-plaza.md) y [criterios](experiencia.md).

## HACK-101 · Jeaneth · Plaza y colecciones A1, A2
- **Type:** feature
- **Priority:** P0
- **Estimate:** 120 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** None
- **Uses contract:** HACK-102
- **Paths:** plaza/publica/
- **Freeze-Allowed:** no
- **Acceptance:** Dos F1 de distintos puestos abren fichas distintas. Probar QR, marcadores, variantes, enlace vendido y canal según el día.
- **Tests:** fichas_distintas, enlace_vendido, canal_por_fecha
- **Verify:** `node --test plaza/publica/test_catalogo.mjs`

## HACK-102 · Gio · Sesiones y particiones B1, B2
- **Type:** contract
- **Priority:** P0
- **Estimate:** 120 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** None
- **Paths:** infra/app.js, lambdas/puestos.py, tests/test_plaza_puestos.py
- **Freeze-Allowed:** no
- **Acceptance:** Entregar contexto de puesto verificado y dos identidades ficticias. Bloquear acceso cruzado al cambiar de perfil y aislar FIFO.
- **Tests:** rechaza_otro_puesto, fifo_por_puesto, cambio_de_perfil
- **Verify:** `PYTHONPATH=.:tests python3 -m unittest test_plaza_puestos`

## HACK-103 · Gio · Fila por publicación B3, B4
- **Type:** feature
- **Priority:** P0
- **Estimate:** 150 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** HACK-101, HACK-102
- **Paths:** lambdas/bazar.py, lambdas/flujo.py, chicharra/apartados.py, plaza/fila/, tests/test_plaza_fila.py
- **Freeze-Allowed:** no
- **Acceptance:** Una sola asignación entre lote y apartado. Conservar unidades por variante y foto. Una aclaración actualiza la solicitud. Replay conserva el saldo por versión. Un acuse público no confirma respuesta privada.
- **Tests:** apartado_unico, ambiguedad_por_foto, stock_tres_y_dos, aclaracion_unica, acuse_sin_respuesta, replay_sin_duplicados
- **Verify:** `PYTHONPATH=.:tests python3 -m unittest test_plaza_fila`

## HACK-104 · Jeaneth · Copilot, captura y bolsita B5, B6
- **Type:** feature
- **Priority:** P0
- **Estimate:** 120 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** HACK-101, HACK-103
- **Paths:** plaza/bolsita/, plaza/copilot/, lambdas/bolsitas.py, tests/test_plaza_bolsita.py
- **Freeze-Allowed:** no
- **Acceptance:** Separar respuestas de pedidos en Copilot. Reabrir sin red y reenviar una sola vez. Agrupar colecciones con identidad verificada. Revocar el acceso privado. Simular anticipo y envío acumulado sin despachar con saldo.
- **Tests:** hilo_ambiguo, reenvio_unico, separa_alias_iguales, anticipo_en_revision, envio_liquidado
- **Verify:** `PYTHONPATH=.:tests python3 -m unittest test_plaza_bolsita`

## HACK-105 · Gio · Dinámicas y lealtad
- **Type:** feature
- **Priority:** P1
- **Estimate:** 120 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** HACK-104
- **Paths:** lambdas/beneficios.py, plaza/tarjetas/, tests/test_plaza_beneficios.py
- **Freeze-Allowed:** no
- **Acceptance:** Mostrar tarjeta privada. Probar conjunto de $110, fin de horario, doble canje y cancelación sin alterar el turno.
- **Tests:** conjunto_no_acumula, sello_unico, cupon_concurrente
- **Verify:** `PYTHONPATH=.:tests python3 -m unittest test_plaza_beneficios`

## HACK-106 · Jeaneth · Cámara y lona
- **Type:** spike
- **Priority:** P1
- **Estimate:** 90 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** HACK-101
- **Paths:** plaza/camara/
- **Freeze-Allowed:** no
- **Acceptance:** Calibrar sobre una referencia, rechazar foto sin marcas y mantener inventario ante una sombra. Medir error en campo.
- **Tests:** falta_marca, sombra_sin_baja
- **Verify:** `node --test plaza/camara/test_camara.mjs`

## HACK-107 · Jeaneth · Agenda y radar C1 a C3
- **Type:** feature
- **Priority:** P1
- **Estimate:** 150 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** HACK-104
- **Paths:** plaza/entregas/, lambdas/radar.py, tests/test_plaza_radar.py
- **Freeze-Allowed:** no
- **Acceptance:** Proponer una salida común, validar asistencia en el hilo semanal y reglas de prepago. Actualizar el punto sin cambiar el enlace de jornada. Sin GPS conservar aviso manual. Un aviso tardío no reabre la cita.
- **Tests:** jornada_vencida, cambio_de_punto, sin_coordenadas, pulso_vencido, ultimo_martes, asistencia_separada, prepago_entre_semana
- **Verify:** `PYTHONPATH=.:tests python3 -m unittest test_plaza_radar`

## HACK-108 · Gio · Red, recolectoras, Faro y custodia
- **Type:** integration
- **Priority:** P2
- **Estimate:** 120 min
- **Rubric / Spec:** docs/plaza/experiencia.md, docs/plan-implementacion-plaza.md
- **Depends on:** HACK-107
- **Paths:** lambdas/custodia.py, plaza/red/, tests/test_plaza_custodia.py
- **Freeze-Allowed:** no
- **Acceptance:** Probar oferta voluntaria entre puestos, confirmación de origen y QR revocado. Una sola oferta elegida por bolsa. Faro no autoriza retiro. La recolectora solo ve bolsas asignadas.
- **Tests:** una_reserva_en_red, qr_revocado, doble_eleccion, faro_sin_permiso
- **Verify:** `PYTHONPATH=.:tests python3 -m unittest test_plaza_custodia`
