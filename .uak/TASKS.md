# TASKS · stateless backlog

State lives on the `claims` branch (`uak status`); this file holds only tasks. Reparto y olas en `docs/paralelo.md`. Check the graph with `uak graph`.

## LYC-001 · script de despliegue que se niega con un árbol sucio

- **Type:** setup
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C3 · `docs/paralelo.md` §A · `README.md` §Despliegue
- **Depends on:** None
- **Uses contract:** None
- **Related:** None
- **Paths:** scripts/, tests/test_deploy.py, README.md
- **Freeze-Allowed:** no
- **Acceptance:**
  - `scripts/deploy.sh --dry-run` imprime cada paso del README sin conectarse a nada
  - se niega y sale con error si hay cambios sin commit o si `main` local no es `origin/main`
  - después de reiniciar pide `/health` y sale con error si no responde `{"ok": true}`
  - el README nombra el script; correrlo contra el VPS lo hace una persona
- **Tests:** dry_run_imprime_los_pasos_sin_conectarse, se_niega_con_arbol_sucio, se_niega_si_main_no_es_origin, falla_si_health_no_responde_ok
- **Verify:** `PYTHONPATH=. python3 -m unittest tests.test_deploy`
- **Next step:** `tests/test_deploy.py` corre el script con `--dry-run` en un repo temporal

## LYC-002 · recargas como módulo puro con agregador de prueba

- **Type:** feature
- **Priority:** P1
- **Estimate:** 3 h
- **Rubric / Spec:** C3 · `docs/recargas.md` · `docs/paralelo.md` §B
- **Depends on:** None
- **Uses contract:** None
- **Related:** LYC-004
- **Paths:** chicharra/recargas.py, chicharra/agregador.py, tests/test_recargas.py, docs/recargas.md
- **Freeze-Allowed:** no
- **Acceptance:**
  - `agregador.py` expone `saldo`, `catalogo`, `recargar(referencia, ...)` y `estado(referencia)`, con un doble para tests y sin agregador real
  - los estados siguen la tabla de `docs/recargas.md`, de `cotizada` a `aplicada`, `fallida` o `incierta`
  - un timeout del agregador deja `incierta`, consulta por referencia y nunca recarga dos veces
  - un segundo webhook del mismo pago no pide otra recarga
  - sin saldo con el agregador no cotiza; solo se guardan los últimos cuatro dígitos del número
  - ningún archivo fuera de Paths cambia
- **Tests:** timeout_queda_incierta_sin_reintento, segundo_webhook_no_recarga_dos_veces, sin_saldo_no_cotiza, rechazo_avisa_monto_a_devolver, guarda_solo_ultimos_cuatro_digitos
- **Verify:** `PYTHONPATH=. python3 -m unittest tests.test_recargas`
- **Next step:** escribir `tests/test_recargas.py` con el doble del agregador y verlo fallar

## LYC-003 · textos de la entrega dentro del límite y sin afirmar lo que no pasó

- **Type:** docs
- **Priority:** P0
- **Estimate:** 2 h
- **Rubric / Spec:** C1, C2 · `docs/producto.md` §Entregables obligatorios · `docs/paralelo.md` §C
- **Depends on:** None
- **Uses contract:** None
- **Related:** None
- **Paths:** docs/descripcion.md, docs/pruebas.md, docs/componentes.md, docs/video.md
- **Freeze-Allowed:** yes
- **Test-First:** no (son textos; el conteo de palabras es el gate)
- **Acceptance:**
  - `descripcion.md` tiene menos de 500 palabras y `pruebas.md` menos de 1000
  - `componentes.md` declara Varísimo, pey, Meta o Kapso y OpenRouter con el modelo que se usa de verdad
  - `video.md` es un guion de 3 minutos con las escenas de `docs/roadmap.md` y marca qué toma necesita un cobro real
  - nada afirma que el piloto se validó; lo pendiente queda marcado como pendiente
- **Tests:** None
- **Verify:** `test $(wc -w < docs/descripcion.md) -lt 500 && test $(wc -w < docs/pruebas.md) -lt 1000`
- **Next step:** leer `docs/roadmap.md` §C y comparar cada afirmación de `descripcion.md` contra el repo

## LYC-004 · el dueño dicta una recarga y se pide solo con el pago confirmado

- **Type:** integration
- **Priority:** P2
- **Estimate:** 3 h
- **Rubric / Spec:** C1 · `docs/recargas.md` §Flujo · `docs/paralelo.md` §Ola 2
- **Depends on:** LYC-002
- **Uses contract:** None
- **Related:** LYC-002
- **Paths:** chicharra/agente.py, chicharra/server.py, chicharra/registro.py, chicharra/libreta.py, tests/test_recargas_bot.py, .env.example
- **Freeze-Allowed:** no
- **Acceptance:**
  - "recarga 100 Telcel 5512345678" contesta paquete, monto y número en grupos, y pide el código del dueño
  - con el código sale un QR de canasta; la recarga se pide solo al llegar el webhook de pago confirmado
  - la libreta apunta la recarga como venta de tipo recarga
  - todo detrás de una variable de entorno apagada por omisión
- **Tests:** recarga_pide_codigo_antes_de_cobrar, recarga_se_pide_solo_con_webhook_confirmado, libreta_apunta_recarga, recargas_apagadas_por_omision
- **Verify:** `PYTHONPATH=. python3 -m unittest tests.test_recargas_bot`
- **Next step:** esperar a que LYC-002 esté INTEGRATED y leer su interfaz

## LYC-005 · proponer apartados por foto y bolsitas por clienta

- **Type:** feature
- **Priority:** P0
- **Estimate:** 50 min
- **Rubric / Spec:** C2 · docs/plan-bazar.md §Flujo demostrable
- **Depends on:** None
- **Uses contract:** None
- **Related:** None
- **Paths:** chicharra/apartados.py, tests/test_apartados.py
- **Freeze-Allowed:** no
- **Acceptance:**
  - Primera solicitud válida por pieza y fila sin repetir clientas.
  - Un orden dudoso requiere revisión solo para la pieza afectada.
  - Agrupa las piezas de varias fotos en una bolsita y suma en centavos sin cobrar.
- **Tests:** test_bolsita_entre_fotos_y_fila, test_empate_aislado, test_aclaracion_conserva_turno
- **Verify:** `PYTHONPATH=. python3 -m unittest tests.test_apartados`
- **Next step:** Probar F1 y F2 del plan con datos ficticios.
