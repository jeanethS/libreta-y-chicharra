"""Libreta del puesto: quién atiende, efectivo apuntado y corte del día."""

import time
import logging
from decimal import Decimal, InvalidOperation
from datetime import date, datetime, timezone

from chicharra.pey import PeyError, centavos, pesos
from chicharra.registro import _CANDADO, atendiendo, dia_cdmx, dia_pago, registrar_pago

log = logging.getLogger("chicharra")

__all__ = ["atiende", "atendiendo", "apuntar_efectivo", "borrar_ultimo_efectivo",
           "corte", "corte_periodo", "metricas", "texto_corte", "hoy", "cuadrar"]


def hoy() -> date:
    return dia_cdmx(datetime.now(timezone.utc).isoformat())


def atiende(conn, nombre: str) -> str:
    """Apunta quién atiende y crea su etiqueta de persona. ValueError si el nombre no sirve."""
    from chicharra import etiquetas  # etiquetas importa registro, igual que libreta
    with _CANDADO:
        nombre = etiquetas.crear(conn, "persona", nombre)
        conn.execute("insert or replace into ajustes (clave, valor) values ('atiende', ?)", (nombre,))
        conn.execute("insert into atenciones (desde, nombre) values (?, ?)", (int(time.time()), nombre))
        conn.commit()
    return nombre


def apuntar_efectivo(conn, cents: list[int], atendio) -> int:
    ahora = datetime.now(timezone.utc).isoformat()
    with _CANDADO:
        conn.executemany("insert into efectivo (cents, atendio, created_at) values (?,?,?)",
                         [(c, atendio, ahora) for c in cents])
        conn.commit()
    return sum(cents)


def cuadrar(conn, pey, fallos: list | None = None, sin: list | None = None) -> int:
    """Trae de pey los pagos de cada QR (también de cartones retirados) y registra los que faltaban.

    No pregona lo recuperado. `fallos` junta los QR que pey no respondió y `sin` los cartones sin QR id.
    """
    with _CANDADO:
        filas = [(f["codi_qr_id"], f["op_id"]) for f in conn.execute(
            "select o.codi_qr_id, c.op_id from cartones c left join operaciones o on o.op_id=c.op_id")]
    qrs = [(q, op) for q, op in filas if q]
    if sin is not None:
        sin += [q for q, _ in filas if not q]
    nuevos = 0
    for qr, carton_op in qrs:
        try:
            pagos = pey.pagos_qr(qr)
        except PeyError:
            if fallos is not None:
                fallos.append(qr)
            continue
        nuevos += registrar_consulta_qr(conn, qr, carton_op, pagos)
    return nuevos


def registrar_consulta_qr(conn, qr, carton_op, pagos, avisar=False) -> int:
    nuevos = 0
    for p in pagos:
        if not isinstance(p, dict) or p.get("status") != "PAID" or not p.get("id"):
            continue
        try:
            monto = str(Decimal(str(p.get("amount"))).quantize(Decimal("0.01")))
        except InvalidOperation:
            continue
        evento = {"type": "codi.qr.payment_received", "codiQrId": qr, "transactionId": p["id"],
                  "amount": monto, "datePaid": p.get("datePaid")}
        if p.get("metadata"):
            evento["metadata"] = p["metadata"]
        with _CANDADO:
            if _ya_entro_con_otro_id(conn, carton_op, p["id"], p.get("datePaid"), monto):
                log.warning("cuadrar: pago de pey ya registrado con otro id, se omite (%s)", str(p["id"])[:8])
                continue
            ultimo = conn.execute("select coalesce(max(id),0) from pregones").fetchone()[0]
            nuevo = registrar_pago(conn, evento, pregonar=avisar)
            if nuevo and avisar:
                conn.execute("update pregones set texto='Pago recuperado en pey. ' || texto where id>?", (ultimo,))
                conn.commit()
            nuevos += nuevo
    return nuevos


def _ya_entro_con_otro_id(conn, carton_op, tid, date_paid, monto) -> bool:
    """Mismo cartón, misma fecha de pago y mismo monto con otro transaction id.

    Sin sandbox no está confirmado que el id del listado de QR sea el transactionId del
    webhook (docs/pey-api.md, "Por verificar en sandbox"); si no lo es, esto evita contar doble.
    """
    if date_paid is None:
        return False
    cents = _cents(monto)
    if cents is None:
        return False
    with _CANDADO:
        filas = conn.execute(
            "select amount from pagos where carton_op=? and date_paid=? and transaction_id<>?",
            (carton_op, date_paid, str(tid))).fetchall()
    return any(_cents(f["amount"]) == cents for f in filas)


def _cents(valor) -> int | None:
    try:
        return centavos(Decimal(str(valor)).quantize(Decimal("0.01")))
    except (InvalidOperation, ValueError):
        return None


def corte(conn, dia: date) -> dict:
    return corte_periodo(conn, dia, dia)


def corte_periodo(conn, desde: date, hasta: date) -> dict:
    c = {"digital": 0, "efectivo": 0, "por_carton": {}, "por_persona": {}, "retirados": 0,
         "pedidos": 0, "pendientes": 0, "por_etiqueta": {}}
    persona = c["por_persona"]
    with _CANDADO:
        pagos = conn.execute(
            "select p.amount, p.origen, p.retirado, p.atendio, p.date_paid, p.created_at, p.etiqueta, k.nombre"
            " from pagos p left join cartones k on k.op_id=p.carton_op").fetchall()
        caja = conn.execute("select cents, atendio, created_at from efectivo").fetchall()
        ops = conn.execute("select created_at from operaciones where tipo='push'"
                           " and estado in ('creando','creada','pendiente','incierto')").fetchall()
    for p in pagos:
        if not desde <= dia_pago(p) <= hasta:
            continue
        cents = centavos(p["amount"])
        if p["origen"] == "pedido":
            c["pedidos"] += cents
        elif p["retirado"]:
            c["retirados"] += 1
        else:
            c["digital"] += cents
            quien = p["atendio"] or "Sin asignar"
            persona[quien] = persona.get(quien, 0) + cents
            if p["nombre"]:
                n, t = c["por_carton"].get(p["nombre"], (0, 0))
                c["por_carton"][p["nombre"]] = (n + 1, t + cents)
            if p["etiqueta"]:
                n, t = c["por_etiqueta"].get(p["etiqueta"], (0, 0))
                c["por_etiqueta"][p["etiqueta"]] = (n + 1, t + cents)
    for e in caja:
        if desde <= dia_cdmx(e["created_at"]) <= hasta:
            c["efectivo"] += e["cents"]
            quien = e["atendio"] or "Sin asignar"
            persona[quien] = persona.get(quien, 0) + e["cents"]
    c["pendientes"] = sum(desde <= dia_cdmx(o["created_at"]) <= hasta for o in ops)
    return c


def borrar_ultimo_efectivo(conn, esperado=None) -> int | None:
    with _CANDADO:
        fila = conn.execute("select id, cents from efectivo order by id desc limit 1").fetchone()
        if fila is None or (esperado is not None and fila["id"] != esperado):
            return None
        conn.execute("delete from efectivo where id=?", (fila["id"],))
        conn.commit()
        return fila["cents"]


def metricas(conn, dia: date) -> dict:
    with _CANDADO:
        pagos = conn.execute("select * from pagos where coalesce(origen,'')<>'pedido' and coalesce(retirado,0)=0").fetchall()
        pendientes = conn.execute("select created_at from operaciones where tipo<>'carton' and estado<>'pagado'").fetchall()
        c = corte(conn, dia)
    pagos = [p for p in pagos if dia_pago(p) == dia]
    codi = sum(centavos(p["amount"]) for p in pagos
               if p["tipo"] in ("codi.qr.payment_received", "codi.pn.payment_received")
               or str(p["canal"] or "").upper() == "CODI")
    digital = sum(centavos(p["amount"]) for p in pagos)
    return {"pagos": len(pagos), "codi": codi, "tarjeta": digital - codi,
            "digital": digital, "efectivo": c["efectivo"], "total": digital + c["efectivo"],
            "puestos_activos": int(bool(pagos or c["efectivo"])),
            "incompletos": sum(dia_cdmx(p["created_at"]) == dia for p in pendientes)}


def texto_corte(c: dict) -> str:
    total = c["digital"] + c["efectivo"]
    out = [f"Tu corte de hoy: ${pesos(total)}", "Dinero registrado como recibido.",
           f"Digital confirmado (incluye cartones): ${pesos(c['digital'])}",
           f"Efectivo apuntado: ${pesos(c['efectivo'])}",
           f"Cobros pendientes: {c['pendientes']}", "", "Por cartón"]
    out += [f"- {n} · {k}: ${pesos(t)}" for n, (k, t) in c["por_carton"].items()] \
        or ["Sin ventas por cartón todavía."]
    out += ["", "Por etiqueta de venta"]
    out += [f"- {n} · {k}: ${pesos(t)}" for n, (k, t) in c["por_etiqueta"].items()] \
        or ["Sin ventas con etiqueta todavía."]
    out += ["", "Por persona"]
    out += [f"- {n}: ${pesos(t)}" for n, t in c["por_persona"].items()] or ["Sin movimientos."]
    if c["retirados"]:
        out += ["", f"Pagos a cartones dados de baja: {c['retirados']} (no cuentan como venta)"]
    out += ["", f"Encargos de vecinos · no son ventas: ${pesos(c['pedidos'])}", "",
            "Los pendientes quedan fuera del total recibido. No equivale necesariamente al total "
            "de ventas ni incluye efectivo que no hayas apuntado."]
    return "\n".join(out)
