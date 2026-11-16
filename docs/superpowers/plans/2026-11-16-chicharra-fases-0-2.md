# Libreta y Chicharra, fases 0 a 2: plan de implementación

> **Para agentes:** sub-skill requerido: superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans, tarea por tarea. Los pasos usan casillas (`- [ ]`).

**Goal:** bot de WhatsApp para un puesto de precio fijo que cobra con cartones (QR de pey de monto fijo que no vence), pregona cada pago por una bocina, lleva libreta y corte, cobra canastas, manda links de pago y reparte pedidos entre vecinos.

**Architecture:** se parte del código de Varísimo (`/Users/jeanhrdz/codi-informal`, commit `f6eb0d6`), copiado a este repo como paquete `chicharra/`. Es Python 3.12 sin dependencias: `http.server`, SQLite y `urllib`. Todo cobro pasa por el flujo que ya existe: borrador, código del dueño, operación reservada antes de llamar a pey y registro conciliado por webhook firmado. La bocina es una página web que el celular viejo del puesto deja abierta. Consulta los pregones nuevos y los dice con `speechSynthesis` por una bocina Bluetooth.

**Tech Stack:** Python 3.12 stdlib, `unittest`, SQLite, API de pey (`https://api.pey.mx`), Kapso o Meta para WhatsApp. HTML y JS sin librerías para `/bocina`, `/guia`, `/gracias` y `/privacidad`.

**Spec:** `docs/roadmap.md` (fases 0 a 2), `docs/producto.md` (sección "Cartones que cobran") y `docs/experiencia-producto.md` (secciones 5 y 5b). Los wireframes `index.html` y `whatsapp.html` muestran el copy esperado.

## Global Constraints

- Python 3.12, solo stdlib. No se agrega ninguna dependencia.
- Tests: `PYTHONPATH=. python3 -m unittest discover -s tests -v`. Cada tarea termina con la suite completa en verde.
- Solo se llaman los endpoints de pey listados en `docs/pey-api.md`. La tarea 1 agrega los que faltan, copiados de docs.pey.mx.
- `PEY_MAX_AMOUNT` sigue siendo el tope de prueba (0.01 por defecto). Ningún cobro, cartón, link ni parte de pedido pasa del tope.
- Ningún cobro sale sin el código de confirmación del dueño. Eso incluye crear un cartón, un link o un pedido.
- Una sola cuenta de puesto por despliegue. Ya era la regla en Varísimo.
- El día del corte se calcula en `America/Mexico_City` (`zoneinfo`), no en UTC.
- Copy en español de México, sin guiones largos y sin emojis. Los textos se toman de los wireframes cuando existen.
- No van en git: `.env`, CLABEs, secretos, `data/`, teléfonos reales.
- Commits convencionales en voz humana, sin trailers de IA. Rama `feature/chicharra-bot`.
- Variables nuevas: `PUESTO_NOMBRE` (ej. `Ropa Mari`), `PUESTO_RUTA` (ej. `mar Col. Roma · sáb Portales`), `PUBLIC_URL` (HTTPS, base para `successUrl`/`backUrl`) y `BOCINA_TOKEN`.

## Review Focus

1. **El webhook de pey se repite o llega fuera de orden.** Un mismo `transactionId` cuenta una sola vez, en cartón, canasta, link o pedido. Test en las tareas 3 y 8.
2. **Pago a un cartón retirado.** Se registra, porque el dinero ya cayó, pero el corte lo marca como "cartón retirado" y no lo pregona como venta normal. Test en las tareas 3 y 5.
3. **Corte cerca de medianoche.** Un pago de las 23:30 hora de CDMX cuenta en ese día, aunque en UTC ya sea el siguiente. Test en la tarea 5.
4. **Link de pago con estado `partial` o repetido.** Solo se registran las `transactions[]` que traen `transactionId`, y nunca dos veces. Test en la tarea 8.
5. **La bocina sin token o con un `desde` viejo.** Sin token responde 401. Con `desde` devuelve solo pregones nuevos, para que no repita pagos viejos al recargar. Test en la tarea 4.

---

### Task 1: Traer Varísimo y documentar los endpoints nuevos de pey

**Files:**
- Create: `chicharra/` (copia de `codi_informal/`), `tests/` (copia), `.env.example`, `.gitignore`, `.github/workflows/test.yml`, `docs/pey-api.md`
- Modify: `README.md` (sección "Trabajo previo: Varísimo, hackatón del 7 y 8 nov")

**Interfaces:**
- Produces: paquete `chicharra` con la misma API pública que `codi_informal` (`Pey`, `Agente`, `registro.*`, `server.servir`).

- [ ] **Paso 1:** copiar `codi_informal/`, `tests/`, `.env.example` y `.github/workflows/test.yml` desde `/Users/jeanhrdz/codi-informal` en el commit `f6eb0d6`. Renombrar `codi_informal` a `chicharra` en imports, workflow y `__main__`. Agregar `data/` y `.env` a `.gitignore`.
- [ ] **Paso 2:** correr `PYTHONPATH=. python3 -m unittest discover -s tests -v`. Esperado: todo PASS, el mismo conteo que en Varísimo.
- [ ] **Paso 3:** en `docs/pey-api.md`, partir del de Varísimo y agregar, con los nombres exactos de docs.pey.mx (OpenAPI `2026-10-20`):
  - `POST /payment-link/create`: `amount`, `successUrl`, `backUrl`, `hasTip`, `clientReferenceId`, `metadata`. Responde `id` y `url`.
  - Webhook `payment_link.status_updated`: `paymentLinkId`, `status`, `clientReferenceId`, `transactions[]` con `transactionId`, `paymentMethod`, `amount` y `datePaid`.
  - `GET /transaction/codi/qr/{id}?nextToken=`: hasta 20 por página, con `status` `PENDING` o `PAID`.
  - `POST /bank-account` y `GET /bank-account/{id}`: `alias`, `name`, `clabe`, `entity` (`PERSON`/`BUSINESS`) y `codiStatus`.
- [ ] **Paso 4:** commit `chore: traer el bot de Varísimo como base`.

### Task 2: Cliente de pey: link de pago, pagos por QR y alta de cuenta

**Files:**
- Modify: `chicharra/pey.py`, `chicharra/__main__.py`
- Test: `tests/test_pey_nuevo.py`

**Interfaces:**
- Produces:
  - `Pey.link(*, amount, referencia: str, success_url: str, back_url: str, metadata: dict | None = None) -> dict` devuelve `{"id", "url"}`.
  - `Pey.pagos_qr(qr_id: str) -> list[dict]` sigue `nextToken` hasta agotar páginas.
  - `Pey.alta_cuenta(*, alias, name, clabe, entity) -> dict`.
  - CLI `python3 -m chicharra alta-cuenta --alias A --name N --clabe C --entity PERSON` imprime `id` y `codiStatus`.

- [ ] **Paso 1:** test con transport falso, siguiendo el patrón de `tests/test_cobro.py::Base._transport`:

```python
def test_link_manda_campos_y_respeta_tope(self):
    r = self.pey.link(amount="0.01", referencia="op1", success_url="https://x/gracias", back_url="https://x/gracias")
    path, cuerpo = self.llamadas[-1]
    self.assertEqual(path, "/payment-link/create")
    self.assertEqual(cuerpo, {"amount": 0.01, "successUrl": "https://x/gracias",
                              "backUrl": "https://x/gracias", "clientReferenceId": "op1"})
    with self.assertRaises(PeyError):
        self.pey.link(amount="0.02", referencia="op2", success_url="https://x", back_url="https://x")

def test_link_rechaza_url_sin_https(self):
    with self.assertRaises(PeyError):
        self.pey.link(amount="0.01", referencia="op1", success_url="http://x", back_url="https://x")

def test_pagos_qr_sigue_next_token(self):
    # el transport responde dos páginas: {"data":[a], "nextToken":"t"} y luego {"data":[b]}
    self.assertEqual([p["id"] for p in self.pey.pagos_qr("IDC1")], ["a", "b"])
    self.assertEqual(self.rutas, ["/transaction/codi/qr/IDC1", "/transaction/codi/qr/IDC1?nextToken=t"])

def test_alta_cuenta_valida_clabe_de_18_digitos(self):
    with self.assertRaises(PeyError):
        self.pey.alta_cuenta(alias="a", name="n", clabe="123", entity="PERSON")
```

- [ ] **Paso 2:** correr `PYTHONPATH=. python3 -m unittest tests.test_pey_nuevo -v`. Esperado: FAIL con `AttributeError: 'Pey' object has no attribute 'link'`.
- [ ] **Paso 3:** implementar.
  - `link` usa `_tope` y `_metadata`, y nunca manda `hasTip`.
  - `pagos_qr` usa `GET` sobre `_llamar`. Hay que extender `_llamar` para aceptar `GET` sin cuerpo.
  - `alta_cuenta` valida 18 dígitos y que `entity` sea `PERSON` o `BUSINESS`.
- [ ] **Paso 4:** correr la suite completa. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: link de pago, pagos por QR y alta de cuenta en el cliente de pey`.

### Task 3: Cartones que cobran

**Files:**
- Modify: `chicharra/registro.py` (tabla `cartones`, columnas nuevas en `pagos`), `chicharra/agente.py`
- Test: `tests/test_cartones.py`

**Interfaces:**
- Consumes: `Pey.qr(amount, concept, metadata, num_ref)`, que ya usa `expiration: 0`. También `crear_operacion` y `marcar_operacion`.
- Produces:
  - Tabla `cartones(op_id primary key, nombre text, cents int, retirado_at text null)`.
  - `pagos` gana las columnas `origen text` (`carton`, `canasta`, `link`, `pedido`), `carton_op text null`, `atendio text null` y `retirado int default 0`.
  - `registro.cartones(conn) -> list[dict]` devuelve los cartones activos con sus ventas de hoy.
  - `registro.retirar_carton(conn, nombre) -> bool`.
  - Comandos del agente: `cartón <nombre> $<precio>` (crea, con código), `mis cartones` y `baja cartón <nombre>`.

- [ ] **Paso 1:** tests:

```python
def test_carton_pide_codigo_y_crea_qr_fijo_que_no_vence(self):
    r = self.agente.responder("cartón Playeras 3 x 100 $0.01")
    self.assertIn("Playeras 3 x 100", r.texto)
    self.assertEqual(self.llamadas, [])            # nada sale sin código
    self.agente.responder(f"confirmar {self.codigo(r)}")
    path, cuerpo = self.llamadas[-1]
    self.assertEqual(path, "/codi/qr")
    self.assertEqual(cuerpo["expiration"], 0)
    self.assertEqual(cuerpo["amount"], 0.01)
    self.assertEqual(cuerpo["concept"], "Playeras 3 x 100 · Ropa Mari · mar Col. Roma · sáb Portales")

def test_dos_pagos_al_mismo_carton_cuentan_dos_y_el_repetido_uno(self):
    qr = self.crear_carton("Gorras", "0.01")
    for tx in ("t1", "t2", "t2"):
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": tx, "amount": 0.01})
    self.assertEqual(cartones(self.conn)[0]["ventas_hoy"], 2)

def test_pago_a_carton_retirado_se_guarda_marcado(self):
    qr = self.crear_carton("Gorras", "0.01")
    retirar_carton(self.conn, "Gorras")
    registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                               "transactionId": "t9", "amount": 0.01})
    fila = self.conn.execute("select retirado, origen from pagos where transaction_id='t9'").fetchone()
    self.assertEqual((fila["retirado"], fila["origen"]), (1, "carton"))

def test_carton_arriba_del_tope_no_llama_a_pey(self):
    r = self.agente.responder("cartón Chamarras $500")
    self.assertIn("tope", r.texto)
    self.assertEqual(self.llamadas, [])
```

- [ ] **Paso 2:** correr `PYTHONPATH=. python3 -m unittest tests.test_cartones -v`. Esperado: FAIL.
- [ ] **Paso 3:** implementar.
  - Regex: `cart[oó]n\s+(.+?)\s+\$\s*(\d+(?:[.,]\d{1,2})?)$`. El último monto con `$` es el precio.
  - El concepto se arma como `f"{nombre} · {PUESTO_NOMBRE} · {PUESTO_RUTA}"`, cortado a 100 caracteres.
  - La operación de tipo `carton` se crea por el flujo de `_crear`. Al marcarla `creada`, se inserta la fila en `cartones`.
  - En `_recibir`, si la operación es `carton`, se llenan `origen`, `carton_op` y `retirado` (`1` si `retirado_at` no es nulo). La operación no pasa a `pagado`, para que siga aceptando pagos.
  - El bot responde con la imagen del QR (`png.py`) y el texto "Imprímelo y pégalo en tu cartón. Si no gritó, no te pagaron."
- [ ] **Paso 4:** correr la suite completa. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: cartones con QR fijo que no vence`.

### Task 4: Pregón y página de la bocina

**Files:**
- Create: `chicharra/pregon.py`, `chicharra/static/bocina.html`
- Modify: `chicharra/registro.py` (tabla `pregones`), `chicharra/server.py`
- Test: `tests/test_bocina.py`

**Interfaces:**
- Consumes: el resultado de `registrar_pago` cuando el pago es nuevo, y la fila de `pagos`.
- Produces:
  - `pregon(pago: dict) -> str`.
  - Tabla `pregones(id integer primary key autoincrement, texto, created_at)`, que se llena al registrar un pago nuevo.
  - `GET /bocina` sirve la página.
  - `GET /bocina/eventos?desde=<id>` con el header `Authorization: Bearer <BOCINA_TOKEN>` devuelve `{"pregones": [{"id", "texto"}]}`.
  - El aviso por WhatsApp al dueño usa el mismo texto del pregón.

- [ ] **Paso 1:** tests:

```python
def test_pregon_de_carton_lleva_monto_carton_y_ref(self):
    self.assertEqual(pregon({"amount": "100.00", "origen": "carton", "carton": "Playeras 3 x 100",
                             "transaction_id": "01JX4F2A"}),
                     "¡Cayeron 100, marchanta! Playeras 3 x 100. Referencia 4F2A")

def test_pregon_de_carton_retirado_avisa(self):
    self.assertIn("cartón retirado", pregon({"amount": "20.00", "origen": "carton", "carton": "Todo a 20",
                                            "transaction_id": "x1234", "retirado": 1}))

def test_eventos_sin_token_401_y_desde_filtra(self):
    self.assertEqual(self.get("/bocina/eventos?desde=0").status, 401)
    # con dos pregones guardados (ids 1 y 2)
    self.assertEqual([p["id"] for p in self.get_json("/bocina/eventos?desde=1", token=TOKEN)["pregones"]], [2])
```

- [ ] **Paso 2:** correr `PYTHONPATH=. python3 -m unittest tests.test_bocina -v`. Esperado: FAIL.
- [ ] **Paso 3:** implementar.
  - La referencia son los últimos 4 caracteres de `transaction_id` en mayúsculas. Los pesos van sin `.00` cuando son enteros.
  - `bocina.html` toma el token del fragmento `#token=` y lo manda en el header.
  - La página consulta los eventos cada 2 s y guarda el último `id` en memoria, para que al cargar no repita pagos viejos. Habla con `speechSynthesis` y `lang: "es-MX"`.
  - Necesita un botón "Activar bocina", porque el navegador no deja hablar sin un toque del usuario.
  - Compara tokens con `hmac.compare_digest`.
- [ ] **Paso 4:** correr la suite. Esperado: PASS. Después, revisión manual: abrir `/bocina#token=...` en un celular, simular un webhook y oír el pregón.
- [ ] **Paso 5:** commit `feat: pregón por bocina en una página del celular del puesto`.

### Task 5: Libreta: quién atiende, efectivo y corte

**Files:**
- Create: `chicharra/libreta.py`
- Modify: `chicharra/registro.py` (tablas `efectivo`, `ajustes`), `chicharra/agente.py`
- Test: `tests/test_libreta.py`

**Interfaces:**
- Produces:
  - `atiende(conn, nombre: str) -> None`, guardado en `ajustes('atiende')`. `atendiendo(conn) -> str | None`.
  - `apuntar_efectivo(conn, cents: list[int], atendio) -> int` devuelve el total.
  - `corte(conn, dia: date) -> dict` con las llaves `digital`, `efectivo`, `por_carton` (`{nombre: (n, cents)}`), `por_persona` (`{nombre: cents}`), `retirados` (`n`), `pedidos` (`cents`, fuera de ventas) y `pendientes` (`n`).
  - `texto_corte(c: dict) -> str`.
  - Comandos: `atiende <nombre>`, `efectivo 50; 80; 35` (con revisión antes de guardar, como en el wireframe) y `corte`.
  - Al registrar un pago, `atendio` toma el valor de `atendiendo(conn)` en ese momento.

- [ ] **Paso 1:** tests:

```python
def test_corte_separa_carton_persona_efectivo_y_pedido(self):
    atiende(self.conn, "Toño")
    self.pagar_carton("Playeras 3 x 100", 10000, "t1")
    atiende(self.conn, "Mari")
    self.pagar_carton("Playeras 3 x 100", 10000, "t2")
    apuntar_efectivo(self.conn, [5000, 8000], "Mari")
    self.pagar_pedido(80000, "t3")
    c = corte(self.conn, HOY)
    self.assertEqual(c["por_carton"]["Playeras 3 x 100"], (2, 20000))
    self.assertEqual(c["por_persona"], {"Toño": 10000, "Mari": 33000})
    self.assertEqual((c["digital"], c["efectivo"], c["pedidos"]), (20000, 13000, 80000))

def test_pago_2330_cdmx_cuenta_ese_dia(self):
    # created_at = 2026-11-17T05:30:00+00:00, que son las 23:30 del 16 en CDMX
    self.assertEqual(corte(self.conn, date(2026, 11, 16))["digital"], 10000)

def test_efectivo_no_se_guarda_sin_confirmar(self):
    self.agente.responder("efectivo 50; 80")
    self.assertEqual(corte(self.conn, HOY)["efectivo"], 0)
```

- [ ] **Paso 2:** correr `PYTHONPATH=. python3 -m unittest tests.test_libreta -v`. Esperado: FAIL.
- [ ] **Paso 3:** implementar. El día se filtra convirtiendo `created_at` a `ZoneInfo("America/Mexico_City")` en Python, no en SQL. `texto_corte` sigue el copy del wireframe: "Tu corte de hoy", "Por cartón", "Por persona" y "Encargos de vecinos · no son ventas".
- [ ] **Paso 4:** correr la suite. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: libreta con efectivo, quién atiende y corte por cartón`.

### Task 6: Cuadrar contra pey

**Files:**
- Modify: `chicharra/libreta.py`, `chicharra/agente.py`
- Test: `tests/test_cuadrar.py`

**Interfaces:**
- Consumes: `Pey.pagos_qr` (tarea 2), `registro.cartones` (tarea 3) y `registrar_pago`.
- Produces: `cuadrar(conn, pey) -> int`, que devuelve cuántos pagos faltaban y quedaron registrados. Comando `cuadrar`.

- [ ] **Paso 1:** tests:

```python
def test_cuadrar_recupera_pago_sin_webhook_y_no_duplica(self):
    qr = self.crear_carton("Gorras", "0.01")
    self.respuestas_qr = [{"id": "t1", "status": "PAID", "amount": 0.01, "datePaid": 1},
                          {"id": "t2", "status": "PENDING", "amount": 0.01}]
    self.assertEqual(cuadrar(self.conn, self.pey), 1)
    self.assertEqual(cuadrar(self.conn, self.pey), 0)
```

- [ ] **Paso 2:** correr. Esperado: FAIL.
- [ ] **Paso 3:** implementar. Cada pago `PAID` se convierte en un evento `codi.qr.payment_received` con `codiQrId`, `transactionId` = `id`, `amount` y `datePaid`. Ese evento entra por `registrar_pago`, que ya deduplica. Los pagos recuperados no se pregonan.
- [ ] **Paso 4:** correr la suite. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: cuadrar cartones contra pey`.

### Task 7: Canasta o regateo

**Files:**
- Modify: `chicharra/agente.py`
- Test: `tests/test_canasta.py`

**Interfaces:**
- Produces: `cobra <monto>` sin número crea, con código, un QR de un solo cobro por ese monto (operación `qr`, `origen` `canasta`). `cobra <monto> al <número>` sigue mandando push, como en Varísimo. El `_qr` que existe deja de usar `max_cents` fijo y recibe el monto.

- [ ] **Paso 1:** tests:

```python
def test_cobra_sin_numero_hace_qr_por_ese_monto(self):
    r = self.agente.responder("cobra 0.01")
    self.agente.responder(f"confirmar {self.codigo(r)}")
    self.assertEqual(self.llamadas[-1][0], "/codi/qr")
    self.assertEqual(self.llamadas[-1][1]["amount"], 0.01)

def test_pago_de_canasta_queda_con_origen_canasta(self):
    qr = self.crear_canasta("0.01")  # cobra + confirmar, devuelve codiQrId
    registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                               "transactionId": "t1", "amount": 0.01})
    self.assertEqual(self.conn.execute("select origen from pagos").fetchone()[0], "canasta")
```

- [ ] **Paso 2:** correr. Esperado: FAIL.
- [ ] **Paso 3:** implementar. El regex de `cobra` sin teléfono va después de `_COBRA`, para no robarle el caso con número.
- [ ] **Paso 4:** correr la suite. Esperado: PASS, incluidos los tests de push de Varísimo.
- [ ] **Paso 5:** commit `feat: cobrar canasta con QR por monto`.

### Task 8: Link de pago de respaldo

**Files:**
- Create: `chicharra/static/gracias.html`
- Modify: `chicharra/registro.py` (columna `payment_link_id` en `operaciones`), `chicharra/agente.py`, `chicharra/server.py`
- Test: `tests/test_link.py`

**Interfaces:**
- Consumes: `Pey.link` (tarea 2).
- Produces:
  - Comando `link <monto>`: con código, crea el link y responde la `url` para reenviar al cliente.
  - `registrar_link(conn, evento: dict) -> list[dict]` devuelve los pagos nuevos.
  - El server acepta `payment_link.status_updated`. Sirve `GET /gracias`.
  - `successUrl` = `backUrl` = `PUBLIC_URL + "/gracias"`. Sin `PUBLIC_URL` en HTTPS, el comando responde que no está configurado y no llama a pey.

- [ ] **Paso 1:** tests:

```python
def test_link_pagado_registra_cada_transaccion_una_vez(self):
    link_id = self.crear_link("0.01")
    ev = {"type": "payment_link.status_updated", "paymentLinkId": link_id, "status": "paid",
          "transactions": [{"transactionId": "t1", "paymentMethod": "CARD", "amount": 0.01}]}
    self.assertEqual(len(registrar_link(self.conn, ev)), 1)
    self.assertEqual(registrar_link(self.conn, ev), [])

def test_link_partial_sin_transaction_id_no_registra(self):
    ev = {"type": "payment_link.status_updated", "paymentLinkId": self.crear_link("0.01"),
          "status": "partial", "transactions": [{"amount": 0.01}]}
    self.assertEqual(registrar_link(self.conn, ev), [])

def test_link_desconocido_queda_pendiente_sin_aviso(self):
    ev = {"type": "payment_link.status_updated", "paymentLinkId": "NO-ES-NUESTRO", "status": "paid",
          "transactions": [{"transactionId": "t5", "amount": 0.01}]}
    self.assertEqual(registrar_link(self.conn, ev), [])
    self.assertIsNone(self.conn.execute("select 1 from pagos where transaction_id='t5'").fetchone())

def test_sin_public_url_https_no_llama_a_pey(self):
    self.agente.public_url = "http://local"
    r = self.agente.responder("link 0.01")
    self.assertIn("no está configurado", r.texto)
    self.assertEqual(self.llamadas, [])
```

- [ ] **Paso 2:** correr. Esperado: FAIL.
- [ ] **Paso 3:** implementar.
  - El pago se registra con `origen` `link` y guarda `paymentMethod` en `canal`.
  - La comisión de tarjeta no se calcula: el respaldo se presenta solo después de confirmar con pey quién la paga. Eso es una consulta de Jean en la fase 0.
- [ ] **Paso 4:** correr la suite. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: link de pago de respaldo para quien no tiene CoDi`.

### Task 9: Pedido repartido

**Files:**
- Create: `chicharra/pedido.py`
- Modify: `chicharra/registro.py` (tablas `pedidos`, `partes`), `chicharra/agente.py`
- Test: `tests/test_pedido.py`

**Interfaces:**
- Consumes: `Pey.link` y `registrar_link` (tarea 8). La parte se identifica por `payment_link_id`.
- Produces:
  - `pedido <descripción>: <vecino> <monto>, <vecino> <monto>`: con un código, crea un link por vecino y responde la lista "Chuy · $800 · <url>" para reenviar.
  - `entregado <vecino>` marca la entrega.
  - `pedido` sin más texto muestra el estado: por cobrar, pagó o entregado.
  - Los pagos de partes entran con `origen` `pedido` y quedan fuera de las ventas del corte, solo en "Encargos de vecinos".

- [ ] **Paso 1:** tests:

```python
def test_pedido_crea_un_link_por_vecino_con_un_solo_codigo(self):
    r = self.agente.responder("pedido Aceite 3 cajas: Chuy 0.01, Lupe 0.01")
    self.agente.responder(f"confirmar {self.codigo(r)}")
    self.assertEqual([p for p, _ in self.llamadas].count("/payment-link/create"), 2)

def test_parte_pagada_no_entra_a_ventas(self):
    self.pagar_parte("Chuy", "t1")  # webhook paid del link de Chuy
    c = corte(self.conn, HOY)
    self.assertEqual((c["digital"], c["pedidos"]), (0, 1))

def test_pedido_con_vecino_repetido_se_rechaza(self):
    r = self.agente.responder("pedido Aceite: Chuy 0.01, Chuy 0.01")
    self.assertIn("repetido", r.texto)
```

- [ ] **Paso 2:** correr. Esperado: FAIL.
- [ ] **Paso 3:** implementar.
  - Los links se crean en secuencia. Si uno falla, los anteriores quedan creados y el bot dice cuáles faltan; no se reintenta solo.
  - La confirmación del vecino de que recibió queda fuera: el vecino no usa el bot. Se agrega cuando haya un canal para él.
- [ ] **Paso 4:** correr la suite. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: pedido repartido entre vecinos por link de pago`.

### Task 10: Guía para activar CoDi y aviso de privacidad

**Files:**
- Create: `chicharra/static/guia.html`, `chicharra/static/privacidad.html`
- Modify: `chicharra/server.py`
- Test: `tests/test_paginas.py`

**Interfaces:**
- Produces: `GET /guia` y `GET /privacidad` como HTML estático. El comando `guía` responde el link `PUBLIC_URL + "/guia"` para que el dueño lo comparta.

- [ ] **Paso 1:** test: `GET /guia` y `GET /privacidad` responden 200 con `Content-Type: text/html; charset=utf-8`, y una ruta desconocida responde 404.
- [ ] **Paso 2:** correr. Esperado: FAIL.
- [ ] **Paso 3:** implementar.
  - La guía usa el copy del wireframe (`index.html`, vista "Guía para activar CoDi"): pasos por banco marcados "por verificar" y "Prefiero pagar en efectivo".
  - El texto de `privacidad.html` lo redacta Jean, que es su owner. El código solo lo sirve.
- [ ] **Paso 4:** correr la suite. Esperado: PASS.
- [ ] **Paso 5:** commit `feat: páginas de guía CoDi y aviso de privacidad`.

## Fuera de este plan

- **Tanda sin bote:** fase 3, solo pitch.
- **Apartado, tarjetita, pantalla reciclada, proveedores y e-ink:** después del hackatón.
- **App del vendedor (`index.html`):** sigue como wireframe. El demo corre por WhatsApp y la página de la bocina.
- **Consultas a pey y alta real de la CLABE:** son acciones de Jean, no código. La tarea 2 solo deja el comando listo.
