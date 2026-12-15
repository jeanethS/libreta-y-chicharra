import http.client
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from chicharra.ensayo_kapso import servidor
from tests.test_kapso import (
    API_KEY, DUENO, PHONE_ID, WEBHOOK_SECRETO, evento, evento_audio, evento_imagen,
    firma_kapso, textos,
)

RUTA = "/webhooks/whatsapp"


class EnsayoKapso(unittest.TestCase):
    def setUp(self):
        self.datos = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.dict(os.environ, {
            "WHATSAPP_PROVIDER": "kapso", "KAPSO_API_KEY": API_KEY,
            "KAPSO_PHONE_NUMBER_ID": PHONE_ID, "KAPSO_WEBHOOK_SECRET": WEBHOOK_SECRETO,
            "OWNER_WHATSAPP": DUENO, "HOST": "0.0.0.0", "PORT": "0",
            "REGISTRO_PATH": str(self.datos / "normal.sqlite"),
            "LIMITES_PATH": str(self.datos / "limites-normal.sqlite"),
            "COBROS_ACTIVOS": "1", "PEY_API_KEY": "inutil", "OPENROUTER_API_KEY": "inutil",
        }, clear=True))
        self.salida = self.enterContext(patch("chicharra.server.urllib.request.urlopen"))
        self.pey = self.enterContext(patch("chicharra.server.Pey"))

    def iniciar(self):
        httpd = self.enterContext(servidor(self.datos / "ensayo"))
        self.assertEqual(httpd.server_address[0], "127.0.0.1")
        self.direccion = httpd.server_address
        hilo = threading.Thread(target=httpd.serve_forever, args=(0.02,))
        hilo.start()
        self.addCleanup(hilo.join)
        self.addCleanup(httpd.shutdown)

    def pedir(self, ruta=RUTA, cuerpo=None, metodo="POST"):
        cliente = http.client.HTTPConnection(*self.direccion, timeout=3)
        headers = {}
        if cuerpo:
            headers["X-Webhook-Signature"] = firma_kapso(cuerpo)
            headers["X-Webhook-Event"] = "whatsapp.message.received"
        try:
            cliente.request(metodo, ruta, cuerpo, headers)
            respuesta = cliente.getresponse()
            respuesta.read()
            return respuesta.status
        finally:
            cliente.close()

    def test_falla_cerrado_si_falta_configuracion(self):
        for variable in ("WHATSAPP_PROVIDER", "KAPSO_API_KEY", "KAPSO_PHONE_NUMBER_ID",
                         "KAPSO_WEBHOOK_SECRET", "OWNER_WHATSAPP"):
            with self.subTest(variable=variable), patch.dict(os.environ, {variable: ""}):
                with self.assertRaises(ValueError):
                    with servidor(self.datos):
                        pass

    def test_solo_acepta_el_webhook_firmado_del_dueno(self):
        self.iniciar()
        for ruta in ("/health", RUTA):
            self.assertEqual(self.pedir(ruta, metodo="GET"), 404)
        for ruta in ("/webhooks/pey", "/mensaje", "/etiquetas", RUTA + "/"):
            self.assertEqual(self.pedir(ruta), 404)
        self.assertEqual(self.pedir(), 401)
        self.assertEqual(self.pedir(cuerpo=evento("ayuda", de="desconocido")), 403)
        self.assertEqual(self.pedir(cuerpo=evento("ayuda", phone_id="otro")), 200)
        self.salida.assert_not_called()

    def test_ayuda_una_vez_y_cobros_siempre_apagados(self):
        self.iniciar()
        for _ in range(2):
            self.assertEqual(self.pedir(cuerpo=evento("ayuda")), 200)
        self.assertEqual(self.pedir(cuerpo=evento("cobra 0.01", mid="qr")), 200)
        self.assertEqual(self.pedir(cuerpo=evento(f"cobra 0.01 al {DUENO}", mid="push")), 200)
        self.pey.assert_not_called()
        peticiones = [llamada.args[0] for llamada in self.salida.call_args_list]
        self.assertEqual(len(peticiones), 3)
        for peticion in peticiones:
            self.assertTrue(peticion.full_url.startswith("https://api.kapso.ai/"))
        ayuda, qr, push = textos(peticiones)
        self.assertIn("apartados", ayuda)
        for texto in (ayuda, qr, push):
            self.assertIn("sin cobros", texto)
        self.assertIn("pausa", qr)
        self.assertIn("pausa", push)
        self.assertFalse((self.datos / "normal.sqlite").exists())
        self.assertFalse((self.datos / "limites-normal.sqlite").exists())

    def test_sin_modelos_voz_y_foto_sugieren_solo_comandos_del_ensayo(self):
        self.iniciar()
        for cuerpo in (evento_audio("voz"), evento_imagen("foto")):
            self.assertEqual(self.pedir(cuerpo=cuerpo), 200)
        peticiones = [llamada.args[0] for llamada in self.salida.call_args_list]
        self.assertEqual(len(peticiones), 2)
        for texto in textos(peticiones):
            self.assertIn("apartados", texto)
            self.assertNotIn("cobra ", texto)
