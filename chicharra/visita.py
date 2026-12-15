"""Recorrido por WhatsApp con inventario ficticio. No usa la libreta del puesto."""

import hashlib
import re
import secrets
import threading
from collections import deque
from dataclasses import dataclass, field

INICIO = "quiero probar chicharra"
MENU = ("¡Hola! Tienes una última pieza y dos personas la quieren. ¿Qué vendes?\n"
        "Responde *1* para una torta de $35 o *2* para una pulsera de $80.\n"
        "Son ejemplos. No envíes datos personales. Para terminar escribe *SALIR*.")
PIEZAS = {"1": "la torta de $35", "2": "la pulsera de $80"}
COMANDOS = {INICIO, *PIEZAS, "pasar", "simular", "resumen", "salir"}


@dataclass
class Partida:
    vence: float
    vistos: set = field(default_factory=set)
    activa: bool = False
    pieza: str = ""
    clienta: str = "Ana"
    vendida: bool = False

    def avanzar(self, opcion):
        if opcion == INICIO:
            self.activa, self.pieza, self.clienta, self.vendida = True, "", "Ana", False
            return MENU
        if opcion == "salir":
            return "Terminó la prueba. Gracias por probar Chicharra."
        if not self.pieza:
            if opcion not in PIEZAS:
                return MENU
            self.pieza = PIEZAS[opcion]
        if self.vendida:
            if opcion == "resumen":
                return (f"Corte de ejemplo · 1 venta, {self.pieza} para {self.clienta}. "
                        "Quedan 0 piezas. No se movió dinero. ¿Qué te serviría en tu puesto? "
                    "Para terminar escribe *SALIR*.")
            return "Ya se registró la venta de ejemplo. Escribe *RESUMEN* para ver el corte."
        if opcion == "simular":
            self.vendida = True
            return (f"¡Sonaría la chicharra! En este ejemplo {self.clienta} pagó {self.pieza}. "
                    "Escribe *RESUMEN* para ver el corte.")
        if opcion == "pasar":
            self.clienta = "Luz"
        fila = "Luz espera su turno. Escribe *PASAR* para darle el lugar. " if self.clienta == "Ana" else ""
        return (f"{self.clienta} tiene apartada {self.pieza}. {fila}"
                "Escribe *SIMULAR* para ver qué pasa cuando paga.")


class Visitas:
    def __init__(self):
        self._candado = threading.Lock()
        self._sal = secrets.token_bytes(32)
        self._chats = {}
        self._envios = deque()

    def responder(self, entrada, ahora):
        """None deja el mensaje al control privado. El texto vacío acusa sin reenviar."""
        de, mid, texto = (entrada.get(c) for c in ("de", "id", "texto"))
        if (entrada.get("tipo") != "text" or not isinstance(de, str)
                or not re.fullmatch(r"\+?[0-9]{8,15}", de)
                or not isinstance(mid, str) or not 0 < len(mid) <= 256
                or not isinstance(texto, str) or len(texto) > 80):
            return None
        opcion = texto.strip().casefold()
        if opcion not in COMANDOS:
            return None
        numero = re.sub(r"^521(?=[0-9]{10}$)", "52", de.lstrip("+"))
        chat = hashlib.blake2s(numero.encode(), key=self._sal).digest()
        with self._candado:
            self._chats = {k: v for k, v in self._chats.items() if v.vence > ahora}
            partida = self._chats.get(chat)
            if partida and mid in partida.vistos:
                return ""
            if opcion != INICIO and (not partida or not partida.activa):
                return None
            # La salida se respeta incluso cuando ya no podemos responder.
            if opcion == "salir":
                partida.activa = False
            while self._envios and self._envios[0] <= ahora - 60:
                self._envios.popleft()
            if len(self._envios) >= 60:
                return ""
            if partida is None:
                partida = self._chats[chat] = Partida(ahora + 600)
            if len(partida.vistos) >= 12:
                return ""
            partida.vistos.add(mid)
            self._envios.append(ahora)
            return partida.avanzar(opcion)
