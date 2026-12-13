"""Vista previa de una venta. Las piezas se identifican por foto y variante."""

from typing import NamedTuple


class Solicitud(NamedTuple):
    foto: str
    pieza: str | None
    clienta: str
    turno: int | None
    aclaracion: str | None = None


def proponer(precios: dict[tuple[str, str], int], solicitudes: list[Solicitud]) -> dict:
    """Recibe identificadores de clienta y turnos del hilo original, no del reenvío."""
    por_pieza = {}
    for solicitud in solicitudes:
        foto, pieza, clienta, turno, aclaracion = solicitud
        if aclaracion is not None:
            if pieza is not None:
                raise ValueError("Revisar el cambio de pieza con la vendedora")
            pieza = aclaracion
        if not all(isinstance(x, str) and x.strip() == x and x for x in (foto, pieza, clienta)):
            raise ValueError("Falta identificar foto, pieza o clienta")
        clave = (foto, pieza)
        precio = precios.get(clave)
        if type(precio) is not int or precio <= 0:
            raise ValueError("Pieza desconocida o precio inválido")
        if turno is not None and (type(turno) is not int or turno < 1):
            raise ValueError("Turno inválido")
        turnos = por_pieza.setdefault(clave, {})
        anterior = turnos.get(clienta, turno)
        turnos[clienta] = None if None in (anterior, turno) else min(anterior, turno)

    bolsitas = {}
    fila = {}
    revision = {}
    for clave, turnos in por_pieza.items():
        if None in turnos.values() or len(set(turnos.values())) != len(turnos):
            revision[clave] = sorted(turnos)
            continue
        primera, *resto = sorted(turnos, key=turnos.get)
        bolsita = bolsitas.setdefault(primera, {"piezas": [], "centavos": 0})
        bolsita["piezas"].append(clave)
        bolsita["centavos"] += precios[clave]
        if resto:
            fila[clave] = resto
    return {"bolsitas": bolsitas, "fila": fila, "revision": revision}
