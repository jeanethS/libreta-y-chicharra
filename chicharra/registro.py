"""Registro local de pagos. No guarda CLABEs ni el cuerpo crudo del webhook."""

import logging
import secrets
import sqlite3
import threading
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from chicharra import pregon
from chicharra.pey import centavos

log = logging.getLogger("chicharra")
_CANDADO = threading.RLock()
try:
    _CDMX = ZoneInfo("America/Mexico_City")
except ZoneInfoNotFoundError:  # sin tzdata
    _CDMX = timezone(timedelta(hours=-6))  # CDMX sin horario de verano desde 2022


def dia_cdmx(iso_utc: str) -> date:
    """Día calendario en Ciudad de México de un created_at en ISO UTC."""
    d = datetime.fromisoformat(iso_utc)
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(_CDMX).date()


def dia_pago(fila) -> date:
    """Día CDMX en que se pagó: date_paid de pey (unix en segundos) o, si no vino, created_at."""
    try:
        return datetime.fromtimestamp(int(fila["date_paid"]), tz=_CDMX).date()
    except (TypeError, ValueError, OverflowError, OSError):
        return dia_cdmx(fila["created_at"])


def atendiendo(conn) -> str | None:
    fila = conn.execute("select valor from ajustes where clave='atiende'").fetchone()
    return fila["valor"] if fila else None


def atendia_en(conn, date_paid) -> str | None:
    """Quién atendía cuando pey dice que se pagó; sin fecha, quien atiende ahora."""
    try:
        t = int(date_paid)
    except (TypeError, ValueError):
        return atendiendo(conn)
    fila = conn.execute("select nombre from atenciones where desde<=? order by desde desc, rowid desc limit 1",
                        (t,)).fetchone()
    if fila is not None:
        return fila["nombre"] or None  # '' es la persona dada de baja: sin asignar
    return None if conn.execute("select 1 from atenciones limit 1").fetchone() else atendiendo(conn)


def abrir(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        create table if not exists pagos (
            transaction_id text primary key,
            tipo text not null,
            amount text not null,
            concept text,
            num_ref text,
            date_paid integer,
            canal text,
            puesto text,
            webhook_id text,
            created_at text not null
        )
        """
    )
    conn.execute(
        """
        create table if not exists operaciones (
            op_id text primary key,
            dueno text not null,
            chat text not null,
            tipo text not null,
            amount_cents integer not null,
            concept text,
            num_ref text unique,
            bank_account_id text,
            estado text not null,
            pey_transaction_id text,
            codi_qr_id text,
            created_at text not null
        )
        """
    )
    conn.execute(
        """
        create table if not exists eventos (
            transaction_id text primary key,
            tipo text not null,
            amount text not null,
            concept text,
            num_ref text,
            date_paid integer,
            canal text,
            puesto text,
            bank_account_id text,
            codi_qr_id text,
            webhook_id text,
            created_at text not null
        )
        """
    )
    conn.execute(
        "create table if not exists cartones (op_id text primary key, nombre text,"
        " cents integer, retirado_at text)"
    )
    conn.execute(
        "create table if not exists pregones (id integer primary key autoincrement,"
        " texto text not null, created_at text not null)"
    )
    conn.execute("create table if not exists efectivo (id integer primary key, cents integer not null,"
                 " atendio text, created_at text not null)")
    conn.execute("create table if not exists ajustes (clave text primary key, valor text)")
    conn.execute("create table if not exists atenciones (desde integer not null, nombre text not null)")
    conn.execute("create table if not exists pedidos (id integer primary key autoincrement,"
                 " descripcion text not null, created_at text not null)")
    if "faltan" not in {r[1] for r in conn.execute("pragma table_info(pedidos)")}:
        conn.execute("alter table pedidos add column faltan text")
    conn.execute("create table if not exists partes (pedido_id integer not null, vecino text not null,"
                 " cents integer not null, op_id text not null, entregado int default 0)")
    conn.execute("create table if not exists etiquetas (clase text not null check (clase in ('persona','venta')),"
                 " clave text not null, nombre text not null, created_at text not null, baja_at text,"
                 " primary key (clase, clave))")
    _columnas_pagos(conn)
    cols = {f["name"] for f in conn.execute("pragma table_info(operaciones)")}
    for col in ("origen", "payment_link_id", "etiqueta"):
        if col not in cols:
            conn.execute(f"alter table operaciones add column {col} text")
    conn.commit()
    return conn


def _columnas_pagos(conn) -> None:
    tiene = {f["name"] for f in conn.execute("pragma table_info(pagos)")}
    for col, tipo in (("origen", "text"), ("carton_op", "text"), ("atendio", "text"),
                      ("retirado", "int default 0"), ("etiqueta", "text")):
        if col not in tiene:
            conn.execute(f"alter table pagos add column {col} {tipo}")


def crear_operacion(conn, dueno, chat, tipo, amount_cents, concept, bank_account_id=None,
                    origen=None, etiqueta=None) -> dict:
    """Guarda la operación en estado 'creando' ANTES de llamar a pey.

    Devuelve None si el dueño ya tiene una operación creando o incierta: revisar y
    reservar van bajo el mismo candado para que dos confirmaciones no manden dos POST.
    """
    with _CANDADO:
        if conn.execute(
            # ponytail: global, el bot tiene un solo dueño y dos identidades (webhook y /mensaje)
            # no deben poder brincarse el bloqueo; por dueño si algún día hay varios
            "select 1 from operaciones where estado in ('creando', 'incierto') limit 1",
        ).fetchone():
            return None
        for _ in range(10):
            op_id = secrets.token_hex(8)
            num_ref = f"{secrets.randbelow(10**7):07d}"
            try:
                conn.execute(
                    "insert into operaciones (op_id, dueno, chat, tipo, amount_cents, concept,"
                    " num_ref, bank_account_id, estado, created_at, origen, etiqueta)"
                    " values (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (op_id, dueno, chat, tipo, amount_cents, concept, num_ref,
                     bank_account_id or None, "creando", datetime.now(timezone.utc).isoformat(), origen,
                     etiqueta),
                )
            except sqlite3.IntegrityError:
                continue
            conn.commit()
            return {"op_id": op_id, "num_ref": num_ref}
    raise RuntimeError("no se pudo reservar la operación")


def marcar_operacion(conn, op_id, estado, transaction_id=None, qr_id=None, carton=None,
                     link_id=None) -> list[dict]:
    """Liga el id de pey a la operación y concilia los eventos pendientes de ese id.

    Devuelve los pagos que quedaron registrados en esta llamada.
    """
    with _CANDADO:
        conn.execute(
            "update operaciones set estado=?, pey_transaction_id=coalesce(?, pey_transaction_id),"
            " codi_qr_id=coalesce(?, codi_qr_id), payment_link_id=coalesce(?, payment_link_id)"
            " where op_id=?",
            (estado, transaction_id, qr_id, link_id, op_id),
        )
        if carton:  # (nombre, cents): misma transacción que el 'creada'
            conn.execute("insert or ignore into cartones (op_id, nombre, cents) values (?,?,?)",
                         (op_id, carton[0], carton[1]))
        pagados = []
        if transaction_id:
            pagados = _reconciliar_pendientes(conn, op_id, por_qr=False, valor=str(transaction_id))
        elif qr_id:
            pagados = _reconciliar_pendientes(conn, op_id, por_qr=True, valor=str(qr_id))
        conn.commit()
        return pagados


def _reconciliar_pendientes(conn, op_id, por_qr: bool, valor: str) -> list[dict]:
    fila = conn.execute("select * from operaciones where op_id=?", (op_id,)).fetchone()
    if fila is None:
        return []
    if por_qr:
        pendientes = conn.execute("select * from eventos where codi_qr_id=?", (valor,)).fetchall()
    else:
        pendientes = conn.execute("select * from eventos where transaction_id=?", (valor,)).fetchall()
    pagados = []
    for pendiente in pendientes:
        transaction_id = str(pendiente["transaction_id"])
        ya = conn.execute("select 1 from pagos where transaction_id=?", (transaction_id,)).fetchone()
        if ya is not None:
            conn.execute("delete from eventos where transaction_id=?", (transaction_id,))
            continue
        datos = {
            "type": pendiente["tipo"],
            "amount": pendiente["amount"],
            "concept": pendiente["concept"],
            "numRef": pendiente["num_ref"],
            "datePaid": pendiente["date_paid"],
            "bankAccountId": pendiente["bank_account_id"],
            "codiQrId": pendiente["codi_qr_id"],
        }
        if not _monto_cuenta_ok(datos, fila):
            if fila["tipo"] != "carton":
                conn.execute("update operaciones set estado=? where op_id=?", ("pendiente", op_id))
            continue
        if _recibir(conn, datos, transaction_id, op_id, pendiente["canal"], pendiente["puesto"],
                    pendiente["webhook_id"]):
            pagados.append(datos)
    return pagados


def tiene_incierto(conn, dueno) -> bool:
    """Hay una operación de ese dueño en estado incierto sin reconciliar."""
    with _CANDADO:
        fila = conn.execute(
            "select 1 from operaciones where estado='incierto' limit 1",
        ).fetchone()
    return fila is not None


def _buscar_operacion(conn, evento: dict) -> sqlite3.Row | None:
    """Push se liga por pey_transaction_id, QR por codiQrId."""
    if evento.get("type") == "codi.qr.payment_received":
        qr_id = evento.get("codiQrId")
        if qr_id is None:
            return None
        return conn.execute("select * from operaciones where codi_qr_id=?", (str(qr_id),)).fetchone()
    transaction_id = evento.get("transactionId")
    if transaction_id is None:
        return None
    return conn.execute(
        "select * from operaciones where pey_transaction_id=?", (str(transaction_id),)
    ).fetchone()


def _monto_cuenta_ok(evento: dict, fila: sqlite3.Row) -> bool:
    """Monto y cuenta del evento tienen que coincidir con la operación."""
    try:
        monto = centavos(evento.get("amount"))
    except ValueError:
        monto = None
    cuenta = evento.get("bankAccountId")
    # sin cuenta en el evento o en la operación, es la cuenta ligada a la key
    cuenta_ok = not cuenta or not fila["bank_account_id"] or cuenta == fila["bank_account_id"]
    return monto == fila["amount_cents"] and cuenta_ok


def _guardar_pendiente(conn, evento, webhook_id, transaction_id) -> bool:
    """Deja el evento pendiente de conciliación, sin contarlo como recibido."""
    externo = _externo(evento.get("metadata"))
    cursor = conn.execute(
        """
        insert or ignore into eventos (
            transaction_id, tipo, amount, concept, num_ref, date_paid,
            canal, puesto, bank_account_id, codi_qr_id, webhook_id, created_at
        ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            transaction_id,
            evento.get("type"),
            str(evento.get("amount")),
            evento.get("concept"),
            evento.get("numRef"),
            evento.get("datePaid"),
            _texto(externo.get("canal")),
            _texto(externo.get("puesto")),
            evento.get("bankAccountId"),
            evento.get("codiQrId"),
            webhook_id,
            datetime.now(timezone.utc).isoformat(),
        ),
    )
    return cursor.rowcount == 1


def _insertar_pago(conn, transaction_id, tipo, amount, concept, num_ref, date_paid,
                   canal, puesto, webhook_id, extra=None) -> bool:
    cursor = conn.execute(
        """
        insert or ignore into pagos (
            transaction_id, tipo, amount, concept, num_ref, date_paid,
            canal, puesto, webhook_id, created_at, atendio
        ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            transaction_id,
            tipo,
            amount,
            concept,
            num_ref,
            date_paid,
            canal,
            puesto,
            webhook_id,
            datetime.now(timezone.utc).isoformat(),
            atendia_en(conn, date_paid),
        ),
    )
    if cursor.rowcount == 1 and extra:
        conn.execute(
            "update pagos set origen=?, carton_op=?, retirado=? where transaction_id=?",
            (extra["origen"], extra["carton_op"], extra["retirado"], transaction_id),
        )
    return cursor.rowcount == 1


def _recibir(conn, datos, transaction_id, op_id, canal, puesto, webhook_id, pregonar=True) -> bool:
    """Guarda el pago, quita el evento pendiente y marca la operación pagada."""
    op = conn.execute("select tipo, origen, estado, etiqueta from operaciones where op_id=?", (op_id,)).fetchone()
    if op is not None and op["tipo"] == "qr" and op["estado"] == "pagado":
        # la canasta y el qr suelto se pagan una vez: otro pago queda en eventos, visible pero sin contar
        if _guardar_pendiente(conn, datos, webhook_id, transaction_id):
            texto = (
                f"Ojo: llegó otro pago de ${datos.get('amount')} al QR ya pagado. "
                f"No se contó como venta. Referencia {transaction_id[-4:].upper()}"
            )
            conn.execute("insert into pregones (texto, created_at) values (?, ?)",
                         (texto, datetime.now(timezone.utc).isoformat()))
        return False
    carton = op is not None and op["tipo"] == "carton"
    extra = None
    if op is not None and op["origen"] in ("canasta", "link", "pedido"):
        extra = {"origen": op["origen"], "carton_op": None, "retirado": 0}
    if carton:
        c = conn.execute("select retirado_at from cartones where op_id=?", (op_id,)).fetchone()
        extra = {"origen": "carton", "carton_op": op_id,
                 "retirado": 1 if c is not None and c["retirado_at"] else 0}
    nuevo = _insertar_pago(
        conn,
        transaction_id,
        tipo=datos.get("type"),
        amount=str(datos.get("amount")),
        concept=datos.get("concept"),
        num_ref=datos.get("numRef"),
        date_paid=datos.get("datePaid"),
        canal=canal,
        puesto=puesto,
        webhook_id=webhook_id,
        extra=extra,
    )
    if nuevo and op is not None and op["etiqueta"]:  # pedido y cartón no llevan etiqueta
        conn.execute("update pagos set etiqueta=? where transaction_id=?", (op["etiqueta"], transaction_id))
    if nuevo and pregonar:
        try:  # el pregón nunca tumba el registro del pago
            conn.execute("savepoint pregon")
            pregon.guardar(conn, transaction_id)
            conn.execute("release pregon")
        except Exception:
            log.exception("pregón no guardado")
            conn.execute("rollback to pregon")
            conn.execute("release pregon")
    conn.execute("delete from eventos where transaction_id=?", (transaction_id,))
    if nuevo and not carton and not (op is not None and op["origen"] in ("link", "pedido")):  # link: lo decide registrar_link
        # el QR de un cartón sigue aceptando pagos
        conn.execute("update operaciones set estado=? where op_id=?", ("pagado", op_id))
    return nuevo


def _procesar(conn, evento, webhook_id, transaction_id, pregonar=True) -> bool:
    ya = conn.execute("select 1 from pagos where transaction_id=?", (transaction_id,)).fetchone()
    if ya is not None:
        return False
    fila = _buscar_operacion(conn, evento)
    if fila is None:
        _guardar_pendiente(conn, evento, webhook_id, transaction_id)
        conn.commit()
        return False
    if not _monto_cuenta_ok(evento, fila):
        if fila["tipo"] != "carton":
            conn.execute("update operaciones set estado=? where op_id=?", ("pendiente", fila["op_id"]))
        _guardar_pendiente(conn, evento, webhook_id, transaction_id)
        conn.commit()
        return False
    externo = _externo(evento.get("metadata"))
    nuevo = _recibir(
        conn, evento, transaction_id, fila["op_id"],
        _texto(externo.get("canal")), _texto(externo.get("puesto")), webhook_id, pregonar,
    )
    conn.commit()
    return nuevo


def registrar_pago(conn: sqlite3.Connection, evento: dict, webhook_id: str | None = None,
                   pregonar: bool = True) -> bool:
    """Registra solo pagos conciliados con una operación propia.

    Devuelve True únicamente cuando el evento concilió y era nuevo. Eventos
    desconocidos o con monto o cuenta distinta quedan pendientes, sin contar
    como recibidos ni avisar.
    """
    tipo = evento.get("type")
    if tipo not in ("codi.pn.payment_received", "codi.qr.payment_received"):
        return False
    transaction_id = evento.get("transactionId")
    if not transaction_id:
        raise ValueError("falta transactionId")
    with _CANDADO:
        return _procesar(conn, evento, webhook_id, str(transaction_id), pregonar)


def _base_link(tx: dict):
    """Lo que le toca al puesto: amountBreakdown.base; amount trae comisión y propina."""
    desglose = tx.get("amountBreakdown")
    if isinstance(desglose, dict) and desglose.get("base") is not None:
        return desglose["base"]
    return tx.get("amount")


def registrar_link(conn: sqlite3.Connection, evento: dict, webhook_id: str | None = None) -> list[dict]:
    """Registra las transacciones de un payment_link.status_updated ligado a una operación propia.

    Devuelve los pagos nuevos. Un link desconocido se ignora: no se cuenta dinero que no
    podemos atar a una operación nuestra. Se cuenta la base de cada transacción mientras la
    suma no pase el monto del link; lo demás queda en eventos. La operación pasa a 'pagado'
    cuando el evento es 'paid' y lo registrado suma el total.
    """
    link_id = evento.get("paymentLinkId")
    if not link_id or not isinstance(evento.get("transactions"), list):
        return []
    nuevos = []
    with _CANDADO:
        fila = conn.execute("select * from operaciones where payment_link_id=?", (str(link_id),)).fetchone()
        if fila is None:
            log.warning("evento de link desconocido: %s", str(link_id)[:12])
            return []

        def suma() -> int:
            return sum(centavos(p["amount"]) for p in conn.execute(
                "select amount from pagos where origen in ('link','pedido') and num_ref=?", (fila["num_ref"],)))

        for tx in evento["transactions"]:
            if not isinstance(tx, dict) or not tx.get("transactionId"):
                continue
            if "status" in tx:
                estado_tx = tx["status"]
                if not isinstance(estado_tx, str) or estado_tx.lower() != "paid":
                    continue
            elif not isinstance(evento.get("status"), str) or evento["status"].lower() not in ("paid", "partial"):
                continue
            tid = str(tx["transactionId"])
            if conn.execute("select 1 from pagos where transaction_id=?", (tid,)).fetchone():
                continue
            base = _base_link(tx)
            datos = {"type": evento.get("type"), "amount": base, "transactionId": tid,
                     "concept": fila["concept"], "numRef": fila["num_ref"],
                     "datePaid": tx.get("datePaid")}
            try:
                cents = centavos(base)
            except ValueError:
                cents = 0
            if cents <= 0 or suma() + cents > fila["amount_cents"]:
                _guardar_pendiente(
                    conn, {**datos, "concept": "link rechazado: monto fuera del total del link"},
                    webhook_id, tid)
                if fila["estado"] != "pagado":
                    conn.execute("update operaciones set estado='pendiente' where op_id=?", (fila["op_id"],))
                continue
            if _recibir(conn, datos, tid, fila["op_id"], _texto(tx.get("paymentMethod")), None, webhook_id):
                nuevos.append(datos)
        if evento.get("status") == "paid" and suma() == fila["amount_cents"]:
            conn.execute("update operaciones set estado='pagado' where op_id=?", (fila["op_id"],))
        conn.commit()
    return nuevos


def listar(conn: sqlite3.Connection, limite: int = 10) -> list[dict]:
    with _CANDADO:
        filas = conn.execute(
        """
        select transaction_id, tipo, amount, concept, date_paid
        from pagos
        order by created_at desc
        limit ?
        """,
        (limite,),
    ).fetchall()
    return [dict(fila) for fila in filas]


def aviso(fila: dict) -> str:
    concepto = fila.get("concept") or "sin concepto"
    return f"Entró un pago de ${fila['amount']} ({concepto}). Ya quedó en el registro."


def _externo(metadata) -> dict:
    if not isinstance(metadata, dict):
        return {}
    externo = metadata.get("externalMetadata")
    if not isinstance(externo, dict):
        return {}
    return externo


def _texto(valor) -> str | None:
    if valor is None:
        return None
    return str(valor)


_EN_DUDA = "(estado='incierto' or (estado='creando' and created_at < ?))"


def _limite_creando() -> str:
    """Una operación 'creando' de más de 10 minutos ya no está en curso: quedó atorada."""
    return (datetime.now(timezone.utc) - timedelta(minutes=10)).isoformat()


def inciertos(conn) -> list[dict]:
    """Operaciones que quedaron en duda (o atoradas creando) y bloquean cobros nuevos."""
    with _CANDADO:
        filas = conn.execute(
            "select op_id, tipo, amount_cents, created_at from operaciones"
            f" where {_EN_DUDA} order by created_at", (_limite_creando(),)
        ).fetchall()
    return [dict(f) for f in filas]


def resolver(conn, op_id, estado) -> bool:
    """El operador cierra un incierto después de revisarlo en pey: 'fallida' si no se creó,
    'creada' solo si ya tiene id de pey. Solo toca operaciones inciertas o atoradas creando."""
    if estado not in ("fallida", "creada"):
        return False
    with _CANDADO:
        cur = conn.execute(
            f"update operaciones set estado=? where op_id=? and {_EN_DUDA}"
            " and (?<>'creada' or coalesce(nullif(pey_transaction_id,''),"
            " nullif(codi_qr_id,''),nullif(payment_link_id,'')) is not null)",
            (estado, op_id, _limite_creando(), estado),
        )
        conn.commit()
    return cur.rowcount == 1


def cartones(conn) -> list[dict]:
    """Cartones activos con sus ventas de hoy (día de Ciudad de México)."""
    hoy = dia_cdmx(datetime.now(timezone.utc).isoformat())
    with _CANDADO:
        filas = [dict(f) for f in conn.execute(
            "select op_id, nombre, cents from cartones where retirado_at is null order by rowid")]
        for f in filas:
            f["ventas_hoy"] = sum(
                dia_pago(p) == hoy for p in conn.execute(
                    "select date_paid, created_at from pagos where carton_op=?", (f["op_id"],)))
    return filas


def carton_activo(conn, nombre) -> bool:
    with _CANDADO:
        return conn.execute("select 1 from cartones where retirado_at is null and lower(nombre)=lower(?)",
                            (nombre,)).fetchone() is not None


def retirar_carton(conn, nombre) -> bool:
    """Da de baja el cartón: su QR sigue vivo en pey, los pagos nuevos se guardan marcados."""
    with _CANDADO:
        cur = conn.execute(
            "update cartones set retirado_at=? where retirado_at is null and lower(nombre)=lower(?)",
            (datetime.now(timezone.utc).isoformat(), nombre),
        )
        conn.commit()
    return cur.rowcount > 0


if __name__ == "__main__":
    import os
    import sys

    _conn = abrir(os.environ.get("REGISTRO_PATH", "data/registro.sqlite"))
    if sys.argv[1:2] == ["resolver"] and len(sys.argv) == 4:
        print("listo" if resolver(_conn, sys.argv[2], sys.argv[3]) else "no se cambió nada")
    else:
        for _op in inciertos(_conn):
            print(_op["op_id"], _op["tipo"], _op["amount_cents"], _op["created_at"])
