"""Vista previa de una venta. Las piezas se identifican por foto y variante."""

import re
from typing import NamedTuple

from chicharra.pey import centavos, pesos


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


_GUIA = (
    "Escribe una pieza por línea, con la primera clienta a la izquierda. "
    "Usa ? si dudas del orden.\n"
    "apartados\nF1 morado $50: Ana > Laura\nF2 collar $80: Ana ? Eva"
)
_RENGLON = re.compile(r"([Ff][0-9]+) ([\w .-]{1,48}) *\$([0-9.,]+) *: *(.+)")
_ALIAS = re.compile(r"[\w][\w .'-]{0,39}")


def es_lote(texto: str) -> bool:
    return bool(re.match(r"\s*apartados\b", texto, re.IGNORECASE))


def parsear(texto: str) -> tuple[dict[tuple[str, str], int], list[Solicitud]]:
    lineas = texto.strip().splitlines()
    if len(lineas) < 2 or lineas[0].strip().lower() != "apartados":
        raise ValueError(_GUIA)

    precios = {}
    solicitudes = []
    for numero, linea in enumerate(lineas[1:], 2):
        if not linea.strip():
            continue
        error = f"Revisa la línea {numero}. " + _GUIA
        datos = _RENGLON.fullmatch(" ".join(linea.split()))
        if not datos:
            raise ValueError(error)
        foto, pieza, monto, nombres = datos.groups()
        clave = (foto.upper(), pieza.strip().lower())
        try:
            precio = centavos(monto)
        except ValueError:
            raise ValueError(error)
        if not precio or clave in precios:
            raise ValueError(error)
        precios[clave] = precio
        separador = "?" if "?" in nombres else ">"
        for turno, nombre in enumerate(nombres.split(separador), 1):
            alias = nombre.strip()
            if not _ALIAS.fullmatch(alias):
                raise ValueError(error)
            solicitudes.append(Solicitud(*clave, alias, turno if separador == ">" else None))

    return precios, solicitudes


def vista_previa(texto: str) -> str:
    try:
        precios, solicitudes = parsear(texto)
    except ValueError as error:
        return str(error)
    propuesta = proponer(precios, solicitudes)
    salida = ["Vista previa. No se reservó ni se cobró nada."]
    for alias, cuenta in propuesta["bolsitas"].items():
        piezas = ", ".join(f"{foto} {pieza}" for foto, pieza in cuenta["piezas"])
        salida.append(f"{alias} · ${pesos(cuenta['centavos']):.2f} · {piezas}")
    for campo, titulo in (("fila", "En fila"), ("revision", "Revisar")):
        for (foto, pieza), nombres in propuesta[campo].items():
            salida.append(f"{titulo} · {foto} {pieza}: {', '.join(nombres)}")
    resumen = "\n".join(salida)
    if len(resumen) > 4096:
        return "La vista previa no cabe en WhatsApp. Envía un lote más pequeño."
    return resumen
