"""Autorización local de Plaza, sin conexión a proveedores.

En cada petición, el servidor obtiene la sesión verificada, el reloj y las
asignaciones vigentes. La ruta elige el puesto y el handler fija el rol
requerido. Ninguno de los permisos se toma del cuerpo de la petición.
Descartar el contexto al terminar la petición, incluso al cambiar de perfil.
"""

import re
from dataclasses import dataclass


def _id(valor):
    if not isinstance(valor, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", valor):
        raise ValueError("Identificador inválido")
    return valor


@dataclass(frozen=True)
class SesionVerificada:
    identidad: str
    puesto: str
    perfil: str
    expira: int


@dataclass(frozen=True)
class _Contexto:
    sesion: SesionVerificada
    bolsas: frozenset[str]

    @property
    def grupo_fifo(self):
        return "PUESTO#" + self.sesion.puesto

    def pieza(self, pieza):
        if self.sesion.perfil != "dueña":
            raise PermissionError("Acceso denegado")
        return {"pk": self.grupo_fifo + "#PIEZAS", "sk": "PIEZA#" + _id(pieza)}

    def bolsa(self, referencia):
        referencia = _id(referencia)
        if self.sesion.perfil != "dueña" and referencia not in self.bolsas:
            raise PermissionError("Acceso denegado")
        return {"pk": self.grupo_fifo + "#PRIVADO", "sk": "BOLSA#" + referencia}


def autorizar(sesion, permisos, puesto, rol, *, ahora):
    """Los permisos asocian (identidad, puesto, perfil) con las bolsas asignadas."""
    if (not isinstance(sesion, SesionVerificada)
            or type(sesion.expira) is not int or sesion.expira <= ahora):
        raise PermissionError("Sesión inválida")
    if (sesion.puesto != puesto or sesion.perfil != rol
            or rol not in ("dueña", "compradora", "recolectora")):
        raise PermissionError("Acceso denegado")
    bolsas = permisos.get((_id(sesion.identidad), _id(puesto), rol))
    if not isinstance(bolsas, (set, frozenset)):
        raise PermissionError("Acceso denegado")
    return _Contexto(sesion, frozenset(bolsas))
