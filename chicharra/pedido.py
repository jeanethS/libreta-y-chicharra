"""Pedido repartido: un encargo que el puesto cobra por separado a cada vecino con un link."""

import json
import re
from datetime import datetime, timezone

from chicharra.pey import centavos, pesos
from chicharra.registro import _CANDADO

MAX_PARTES = 10
_PARTE = re.compile(r"(.+?)\s+\$?\s*([\d.,]+)")


def parsear(arg: str):
    """'Aceite: Chuy 800, Lupe 400' -> (descripcion, [(vecino, cents)]) o un texto de error."""
    descripcion, _, resto = arg.partition(":")
    descripcion = descripcion.strip()[:100]
    if not descripcion or not resto.strip():
        return "Escribe: pedido <qué>: <vecino> <monto>, <vecino> <monto>"
    partes, vistos = [], set()
    for trozo in resto.split(","):
        m = _PARTE.fullmatch(trozo.strip())
        if not m:
            return f"No entendí «{trozo.strip()}». Cada vecino va como: Chuy 800"
        vecino = m.group(1).replace(":", "").strip()[:40]
        if not re.search(r"[^\W\d_]", vecino):
            return f"No entendí el nombre en «{trozo.strip()}». Cada vecino va como: Chuy 800"
        try:
            cents = centavos(m.group(2))
        except ValueError:
            return f"No entendí el monto de {vecino}. Usa pesos con hasta dos decimales."
        if cents <= 0:
            return f"El monto de {vecino} tiene que ser mayor que cero."
        if vecino.lower() in vistos:
            return f"El vecino {vecino} está repetido. Una sola parte por vecino."
        vistos.add(vecino.lower())
        partes.append((vecino, cents))
    if len(partes) > MAX_PARTES:
        return f"Máximo {MAX_PARTES} vecinos por pedido."
    return descripcion, partes


def nuevo(conn, descripcion: str) -> int:
    with _CANDADO:
        cur = conn.execute("insert into pedidos (descripcion, created_at) values (?,?)",
                           (descripcion, datetime.now(timezone.utc).isoformat()))
        conn.commit()
        return cur.lastrowid


def dejar_faltan(conn, pedido_id: int | None, descripcion: str, partes: list) -> int:
    """Guarda las partes sin link de un pedido que se cortó; sin pedido todavía, lo crea."""
    with _CANDADO:
        if pedido_id is None:
            cur = conn.execute("insert into pedidos (descripcion, created_at) values (?,?)",
                               (descripcion, datetime.now(timezone.utc).isoformat()))
            pedido_id = cur.lastrowid
        conn.execute("update pedidos set faltan=? where id=?",
                     (json.dumps([list(p) for p in partes]) if partes else None, pedido_id))
        conn.commit()
        return pedido_id


def con_faltan(conn):
    """(id, descripcion, partes) del pedido más reciente con partes sin link, o None."""
    with _CANDADO:
        fila = conn.execute("select id, descripcion, faltan from pedidos where faltan is not null"
                            " order by id desc limit 1").fetchone()
    if fila is None:
        return None
    return fila["id"], fila["descripcion"], [(v, c) for v, c in json.loads(fila["faltan"])]


def agregar_parte(conn, pedido_id: int, vecino: str, cents: int, op_id: str) -> None:
    with _CANDADO:
        conn.execute("insert into partes (pedido_id, vecino, cents, op_id) values (?,?,?,?)",
                     (pedido_id, vecino, cents, op_id))
        conn.commit()


def entregar(conn, vecino: str) -> bool:
    """Marca la parte más antigua sin entregar que tenga ese vecino."""
    with _CANDADO:
        fila = conn.execute("select rowid from partes where lower(vecino)=lower(?)"
                            " and entregado=0 order by pedido_id, rowid limit 1", (vecino,)).fetchone()
        if fila is None:
            return False
        conn.execute("update partes set entregado=1 where rowid=?", (fila[0],))
        conn.commit()
        return True


def estado(conn) -> str:
    """Estado por vecino del pedido más reciente."""
    with _CANDADO:
        ped = conn.execute("select id, descripcion, faltan from pedidos order by id desc limit 1").fetchone()
        if ped is None:
            return "No hay pedidos todavía."
        filas = conn.execute(
            "select p.vecino, p.cents, p.entregado, o.estado from partes p"
            " left join operaciones o on o.op_id=p.op_id where p.pedido_id=? order by p.rowid",
            (ped["id"],)).fetchall()
    lineas = [f"Pedido {ped['descripcion']}:"]
    if ped["faltan"]:
        lineas.append("Faltan: " + ", ".join(v for v, _ in json.loads(ped["faltan"]))
                      + ". Escribe pedido completar para armarlos.")
    for f in filas:
        pagado = f["estado"] == "pagado"
        est = ("entregado" if pagado else "entregado, sin pagar") if f["entregado"] else \
            "pagó" if pagado else "por cobrar"
        lineas.append(f"- {f['vecino']} · {est} · ${pesos(f['cents'])}")
    return "\n".join(lineas)
