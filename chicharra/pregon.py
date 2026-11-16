"""Pregón de cada pago nuevo: el texto que dice la bocina y que también va al dueño."""

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation


def _monto(valor) -> str:
    try:
        d = Decimal(str(valor))
    except (InvalidOperation, ValueError, OverflowError):
        return "un pago"
    if not d.is_finite():
        return "un pago"
    return str(int(d)) if d == d.to_integral_value() else f"{d:f}"


def pregon(pago: dict) -> str:
    ref = str(pago.get("transaction_id") or "")[-4:].upper()
    if pago.get("origen") == "pedido":
        return f"Pagó {pago.get('vecino') or 'un vecino'} su parte del pedido: ${_monto(pago.get('amount'))}. Referencia {ref}"
    partes = [f"¡Cayeron {_monto(pago.get('amount'))}, marchanta!"]
    if pago.get("origen") == "carton" and pago.get("carton"):
        partes.append(f"{pago['carton']}.")
    texto = " ".join(partes)
    if pago.get("retirado"):
        texto += " Ojo, cartón retirado."
    return f"{texto} Referencia {ref}"


def _fila(conn, transaction_id):
    return conn.execute(
        "select p.transaction_id, p.amount, p.origen, p.retirado, c.nombre as carton, e.vecino"
        " from pagos p left join cartones c on c.op_id = p.carton_op"
        " left join operaciones o on o.num_ref = p.num_ref"
        " left join partes e on e.op_id = o.op_id"
        " where p.transaction_id=?", (transaction_id,)).fetchone()


def texto_de(conn, transaction_id: str) -> str:
    """Pregón de un pago ya registrado."""
    return pregon(dict(_fila(conn, transaction_id)))


def guardar(conn, transaction_id: str) -> str:
    """Deja el pregón del pago recién insertado en `pregones`; el commit es del llamador."""
    texto = texto_de(conn, transaction_id)
    conn.execute("insert into pregones (texto, created_at) values (?, ?)",
                 (texto, datetime.now(timezone.utc).isoformat()))
    return texto


def desde(conn, ultimo: int) -> dict:
    from chicharra import registro
    with registro._CANDADO:
        filas = conn.execute("select id, texto from pregones where id > ? order by id limit 50",
                             (ultimo,)).fetchall()
        tope = conn.execute("select coalesce(max(id), 0) from pregones").fetchone()[0]
    return {"pregones": [dict(f) for f in filas], "ultimo": tope}
