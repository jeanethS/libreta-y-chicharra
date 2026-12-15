"""Receptor de prueba para el sandbox de Kapso, sin acceso a pey."""

import os
from pathlib import Path

from chicharra.agente import AYUDA, PAUSADOS, TICKET_ILEGIBLE, VOZ_SIN_TRANSCRIPCION
from chicharra.pey import telefono_mx
from chicharra.server import Config, servir

AYUDA_ENSAYO = (
    "Soy Libreta y Chicharra. Escribe apartados para preparar bolsitas "
    "o corte para ver el resumen de este ensayo."
)


def servidor(datos=Path("data/ensayo-kapso")):
    config = Config()
    credenciales = (config.kapso_api_key, config.kapso_phone_number_id,
                    config.kapso_webhook_secret)
    if (config.whatsapp_provider != "kapso" or not telefono_mx(config.owner_whatsapp)
            or not all(valor.strip() for valor in credenciales)):
        raise ValueError("Falta configurar Kapso o el WhatsApp del dueño")

    config.host = "127.0.0.1"
    config.port = int(os.environ.get("PORT", "18787"))
    config.registro_path = str(datos / "registro.sqlite")
    config.limites_path = str(datos / "limites.sqlite")
    config.cobros_activos = False
    config.pey_api_key = ""
    config.openrouter_api_key = ""
    config.public_url = ""

    httpd = servir(config)

    class SoloKapso(httpd.RequestHandlerClass):
        timeout = 10

        def do_GET(self):
            self._json(404, {"error": "no existe"})

        def do_POST(self):
            if self.path != "/webhooks/whatsapp":
                self.close_connection = True
                self._json(404, {"error": "no existe"})
                return
            super().do_POST()

        def _avisar(self, destino, texto, imagen=None, texto_imagen=None):
            if texto in (AYUDA, VOZ_SIN_TRANSCRIPCION, TICKET_ILEGIBLE):
                texto = AYUDA_ENSAYO
            elif texto == PAUSADOS:
                texto = "Los cobros están en pausa."
            super()._avisar(destino, "Ensayo sin cobros. " + texto, imagen, texto_imagen)

    httpd.RequestHandlerClass = SoloKapso
    return httpd


if __name__ == "__main__":
    with servidor() as receptor:
        receptor.serve_forever()
