"""Pregón de cada pago nuevo: el texto que dice la bocina y que también va al dueño."""

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from chicharra import registro


def _monto(valor) -> str:
    try:
        d = Decimal(str(valor))
    except InvalidOperation:
        return str(valor)
    return str(int(d)) if d == d.to_integral_value() else f"{d:f}"


def pregon(pago: dict) -> str:
    ref = str(pago.get("transaction_id") or "")[-4:].upper()
    partes = [f"¡Cayeron {_monto(pago.get('amount'))}, marchanta!"]
    if pago.get("origen") == "carton" and pago.get("carton"):
        partes.append(f"{pago['carton']}.")
    texto = " ".join(partes)
    if pago.get("retirado"):
        texto += " Ojo, cartón retirado."
    return f"{texto} Referencia {ref}"


def guardar(conn, transaction_id: str) -> str:
    """Arma el pregón del pago ya registrado y lo deja en `pregones`."""
    with registro._CANDADO:
        fila = conn.execute(
            "select p.transaction_id, p.amount, p.origen, p.retirado, c.nombre as carton"
            " from pagos p left join cartones c on c.op_id = p.carton_op"
            " where p.transaction_id=?", (transaction_id,)).fetchone()
        texto = pregon(dict(fila))
        conn.execute("insert into pregones (texto, created_at) values (?, ?)",
                     (texto, datetime.now(timezone.utc).isoformat()))
        conn.commit()
    return texto


def desde(conn, ultimo: int) -> dict:
    with registro._CANDADO:
        filas = conn.execute("select id, texto from pregones where id > ? order by id limit 50",
                             (ultimo,)).fetchall()
        tope = conn.execute("select coalesce(max(id), 0) from pregones").fetchone()[0]
    return {"pregones": [dict(f) for f in filas], "ultimo": tope}
