"""Conciliación acotada y respaldo diario del registro del puesto."""

from datetime import date, timedelta
import logging
import os
from pathlib import Path
import sqlite3
import tempfile
from contextlib import closing

from chicharra.libreta import hoy, registrar_consulta_qr
from chicharra.pey import PeyError
from chicharra.registro import _CANDADO, abrir, registrar_link, registrar_pago

log = logging.getLogger("chicharra")


def respaldar(conn, carpeta) -> Path:
    carpeta = Path(carpeta)
    carpeta.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(carpeta, 0o700)
    destino = carpeta / f"registro-{hoy().isoformat()}.sqlite"
    fd, temporal = tempfile.mkstemp(dir=carpeta, prefix=".respaldo-")
    os.close(fd)
    try:
        with _CANDADO, closing(sqlite3.connect(temporal)) as copia:
            conn.backup(copia)
        os.replace(temporal, destino)
    finally:
        if os.path.exists(temporal):
            os.unlink(temporal)
    if os.environ.get("ROTAR_RESPALDOS") != "1":
        return destino
    corte = hoy() - timedelta(days=30)
    for ruta in carpeta.glob("registro-????-??-??.sqlite"):
        try:
            fecha = date.fromisoformat(ruta.stem.removeprefix("registro-"))
        except ValueError:
            continue
        if fecha <= corte and ruta.is_file() and not ruta.is_symlink():
            ruta.unlink(missing_ok=True)
    return destino


def _guardar(conn, clave, valor):
    conn.execute("insert or replace into ajustes(clave,valor) values (?,?)", (clave, str(valor)))
    conn.commit()


def paso(conn, pey, carpeta):
    """Una consulta por ciclo; los siguientes ciclos reanudan cada QR por su cursor."""
    with _CANDADO:
        filas = conn.execute(
            "select * from operaciones where (tipo='carton' and codi_qr_id is not null)"
            " or (estado not in ('pagado','fallida') and"
            " (codi_qr_id is not null or payment_link_id is not null or pey_transaction_id is not null))"
            " order by op_id").fetchall()
        turno = conn.execute("select valor from ajustes where clave='mantenimiento.turno'").fetchone()
        indice = int(turno[0]) if turno else 0
    if filas and pey is not None:
        op = filas[indice % len(filas)]
        token = None
        try:
            if op["codi_qr_id"]:
                clave = "mantenimiento.qr." + op["op_id"]
                with _CANDADO:
                    fila = conn.execute("select valor from ajustes where clave=?", (clave,)).fetchone()
                token = fila[0] if fila and fila[0] else None
                pagina = pey.pagina_qr(op["codi_qr_id"], token)
                registrar_consulta_qr(conn, op["codi_qr_id"], op["op_id"], pagina.get("data") or [], avisar=True)
                siguiente = pagina.get("nextToken")
                with _CANDADO:
                    _guardar(conn, clave, siguiente if isinstance(siguiente, str) and siguiente != token else "")
            elif op["payment_link_id"]:
                datos = pey.consultar_link(op["payment_link_id"])
                registrar_link(conn, {**datos, "type": "payment_link.status_updated",
                                      "paymentLinkId": op["payment_link_id"]})
            else:
                datos = pey.consultar_transaccion(op["pey_transaction_id"])
                if datos.get("status") == "PAID":
                    registrar_pago(conn, {**datos, "type": "codi.pn.payment_received",
                                          "transactionId": op["pey_transaction_id"]})
        except Exception as exc:
            if token and isinstance(exc, PeyError) and exc.status in (400, 410):
                with _CANDADO:
                    _guardar(conn, clave, "")
            log.warning("No se pudo conciliar la operación; se conserva para otro ciclo")
        finally:
            with _CANDADO:
                _guardar(conn, "mantenimiento.turno", (indice + 1) % len(filas))
    with _CANDADO:
        fila = conn.execute("select valor from ajustes where clave='respaldo.dia'").fetchone()
    if not fila or fila[0] != hoy().isoformat():
        respaldar(conn, carpeta)
        with _CANDADO:
            _guardar(conn, "respaldo.dia", hoy().isoformat())


def mantener(config, detener):
    conn = abrir(config.registro_path)
    from chicharra.server import crear_pey
    pey = crear_pey(config)
    try:
        while not detener.is_set():
            try:
                paso(conn, pey, Path(config.registro_path).parent / "respaldos")
            except Exception:
                log.warning("Mantenimiento pendiente; se volverá a intentar")
            detener.wait(300)
    finally:
        conn.close()
