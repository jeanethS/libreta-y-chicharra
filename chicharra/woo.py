"""Sincronización de pedidos del bazar con WooCommerce."""

import base64
import http.client
import json
from urllib.parse import urlsplit
from urllib.request import Request

from chicharra.whatsapp import _abrir


class WooError(Exception):
    """Sin confirmación del pedido. Reconciliar por la misma referencia."""


class Woo:
    def __init__(self, url, usuario, clave):
        if not all(isinstance(s, str) and s.strip() for s in (url, usuario, clave)):
            raise WooError("Falta configurar WooCommerce")
        try:
            sitio = urlsplit(url)
            if (sitio.scheme != "https" or not sitio.hostname or sitio.username is not None
                    or sitio.query or sitio.fragment or sitio.port not in (None, 443) or ":" in usuario):
                raise WooError("Configuración de WooCommerce inválida")
        except ValueError:
            raise WooError("URL de WooCommerce inválida") from None
        self.base = url.rstrip("/") + "/wp-json/chicharra/v1/"
        self.auth = "Basic " + base64.b64encode(f"{usuario}:{clave}".encode()).decode()

    def pedido(self, bolsa, piezas):
        return self._enviar("pedidos", bolsa=bolsa, piezas=piezas)

    def pagado(self, bolsa, piezas, transaccion):
        return self._enviar("pagos", bolsa=bolsa, piezas=piezas, transaccion=transaccion)

    def _enviar(self, ruta, **datos):
        try:
            req = Request(self.base + ruta, json.dumps(datos).encode(),
                          {"Content-Type": "application/json", "Authorization": self.auth})
            with _abrir(req, 8) as respuesta:
                cuerpo = json.loads(respuesta.read(4096))
        except (OSError, http.client.HTTPException, ValueError, RecursionError):
            raise WooError("WooCommerce no confirmó la operación") from None
        if (not isinstance(cuerpo, dict) or type(cuerpo.get("pedido_id")) is not int
                or cuerpo["pedido_id"] < 1 or cuerpo.get("estado") not in ("pendiente", "pagado")
                or (ruta == "pagos" and cuerpo["estado"] != "pagado")):
            raise WooError("Respuesta de WooCommerce inválida")
        return cuerpo
