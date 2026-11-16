"""Etiquetas que comparten WhatsApp y la webapp: persona (quién atiende) y venta (qué se vende)."""

from datetime import datetime, timezone

from chicharra.registro import _CANDADO

CLASES = ("persona", "venta")


def validar(clase, nombre) -> str:
    """Nombre limpio, o ValueError con el motivo para decírselo a quien lo escribió."""
    if clase not in CLASES:
        raise ValueError("La clase tiene que ser persona o venta.")
    limpio = " ".join(str(nombre or "").split())
    if not 1 <= len(limpio) <= 30 or not any(c.isalpha() for c in limpio):
        raise ValueError("El nombre de la etiqueta lleva de 1 a 30 caracteres y al menos una letra.")
    return limpio


def _fila(conn, clase, nombre):
    try:
        limpio = validar(clase, nombre)
    except ValueError:
        return None
    # clave en Python: lower() de SQLite solo entiende ASCII y Ñoño no sería ñoño
    return conn.execute("select nombre, baja_at from etiquetas where clase=? and clave=?",
                        (clase, limpio.casefold())).fetchone()


def crear(conn, clase, nombre) -> str:
    """Crea la etiqueta o reactiva la dada de baja. Devuelve el nombre como quedó guardado."""
    limpio = validar(clase, nombre)
    with _CANDADO:
        fila = _fila(conn, clase, limpio)
        if fila is None:
            conn.execute("insert into etiquetas (clase, clave, nombre, created_at) values (?,?,?,?)",
                         (clase, limpio.casefold(), limpio, datetime.now(timezone.utc).isoformat()))
        elif fila["baja_at"]:
            conn.execute("update etiquetas set baja_at=null where clase=? and clave=?",
                         (clase, limpio.casefold()))
        conn.commit()
        return limpio if fila is None else fila["nombre"]


def listar(conn) -> dict:
    out = {c: [] for c in CLASES}
    with _CANDADO:
        for f in conn.execute("select clase, nombre from etiquetas where baja_at is null order by rowid"):
            out[f["clase"]].append(f["nombre"])
    return out


def existe(conn, clase, nombre) -> bool:
    with _CANDADO:
        fila = _fila(conn, clase, nombre)
    return fila is not None and not fila["baja_at"]


def dada_de_baja(conn, clase, nombre) -> bool:
    with _CANDADO:
        fila = _fila(conn, clase, nombre)
    return fila is not None and bool(fila["baja_at"])


def baja(conn, clase, nombre) -> bool:
    """Retira la etiqueta. Si es la persona que atiende, ya nadie queda atendiendo."""
    with _CANDADO:
        fila = _fila(conn, clase, nombre)
        if fila is None or fila["baja_at"]:
            return False
        conn.execute("update etiquetas set baja_at=? where clase=? and clave=?",
                     (datetime.now(timezone.utc).isoformat(), clase, fila["nombre"].casefold()))
        if clase == "persona":
            actual = conn.execute("select valor from ajustes where clave='atiende'").fetchone()
            if actual and str(actual["valor"]).casefold() == fila["nombre"].casefold():
                conn.execute("delete from ajustes where clave='atiende'")
                # nombre vacío en el historial: los pagos que lleguen después quedan sin asignar
                conn.execute("insert into atenciones (desde, nombre) values (strftime('%s','now'), '')")
        conn.commit()
    return True
