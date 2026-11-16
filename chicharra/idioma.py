"""Idioma de la respuesta. La orden parseada no cambia, solo el texto."""

import re
import unicodedata

from chicharra.agente import AYUDA

_ES = {"cobra", "cobrar", "al", "a", "por", "favor", "el", "la", "de", "que", "se", "ha", "cobrado",
       "manda", "mandame", "pesos", "puesto", "hola", "gracias", "cuanto", "y", "un", "una", "del", "los"}
_EN = {"charge", "please", "to", "the", "for", "of", "and", "send", "what", "has", "been", "collected",
       "order", "pesos", "hello", "thanks", "hi", "my", "is", "a", "an", "how", "much"}
# palabras compartidas no cuentan: "a" y "pesos" aparecen en los dos
_ES -= _EN
_EN -= {"pesos"}

_MENSAJES = {
    "AYUDA": {
        "es": AYUDA,
        "en": "I am Libreta y Chicharra, the stall's payments bot. Write to me, for example: "
              "cobra 0.01 al 5512345678. Or ask: send the stall's qr.",
    },
    "TOPE": {
        "es": "Ese monto pasa el máximo permitido de ${tope}. Los pagos no se devuelven.",
        "en": "That amount exceeds the allowed limit of ${tope}. Payments are not refundable.",
    },
    "CELULAR": {
        "es": "El celular tiene que ser de 10 dígitos.",
        "en": "The phone number must have 10 digits.",
    },
    "VOZ_SIN_TRANSCRIPCION": {
        "es": "Recibí una nota de voz y todavía no la puedo transcribir. Escríbeme: cobra 0.01 al 5512345678.",
        "en": "I got a voice note but I cannot transcribe it yet. Please write: cobra 0.01 al 5512345678.",
    },
}

_UNIDADES = {
    "cero": 0, "un": 1, "uno": 1, "dos": 2, "tres": 3, "cuatro": 4, "cinco": 5,
    "seis": 6, "siete": 7, "ocho": 8, "nueve": 9, "diez": 10, "once": 11, "doce": 12,
    "trece": 13, "catorce": 14, "quince": 15, "dieciseis": 16, "diecisiete": 17,
    "dieciocho": 18, "diecinueve": 19, "veinte": 20, "veintiuno": 21, "veintidos": 22,
    "veintitres": 23, "veinticuatro": 24, "veinticinco": 25, "veintiseis": 26,
    "veintisiete": 27, "veintiocho": 28, "veintinueve": 29,
}
_DECENAS = {"treinta": 30, "cuarenta": 40, "cincuenta": 50, "sesenta": 60,
            "setenta": 70, "ochenta": 80, "noventa": 90}
_CENTENAS = {"cien": 100, "ciento": 100, "doscientos": 200, "trescientos": 300,
             "cuatrocientos": 400, "quinientos": 500, "seiscientos": 600,
             "setecientos": 700, "ochocientos": 800, "novecientos": 900}


def monto_dictado(texto) -> str | None:
    """Pesos enteros del 0 al 999, solo cuando todo el texto es un número en español."""
    normal = unicodedata.normalize("NFKD", str(texto or "").lower())
    palabras = "".join(c for c in normal if not unicodedata.combining(c)).split()
    if palabras[-1:] in (["peso"], ["pesos"]):
        palabras.pop()
    if not palabras:
        return None
    total = 0
    if palabras[0] in _CENTENAS:
        if (palabras[0] == "cien" and len(palabras) != 1 or
                palabras[0] == "ciento" and len(palabras) == 1):
            return None
        total = _CENTENAS[palabras.pop(0)]
    if not palabras:
        return str(total)
    if len(palabras) == 1 and palabras[0] in _UNIDADES:
        return str(total + _UNIDADES[palabras[0]])
    if palabras[0] in _DECENAS and (
        len(palabras) == 1 or
        len(palabras) == 3 and palabras[1] == "y" and 0 < _UNIDADES.get(palabras[2], 0) < 10
    ):
        return str(total + _DECENAS[palabras[0]] + (_UNIDADES[palabras[2]] if len(palabras) == 3 else 0))
    return None


def detectar(texto):
    """'es', 'en' o None si no hay señal clara."""
    palabras = re.findall(r"[a-záéíóúñ]+", (texto or "").lower())
    es = sum(p in _ES for p in palabras)
    en = sum(p in _EN for p in palabras)
    if es == en:
        return None
    return "es" if es > en else "en"


def mensaje(clave, idioma, **datos):
    textos = _MENSAJES[clave]
    return textos.get(idioma, textos["es"]).format(**datos)
