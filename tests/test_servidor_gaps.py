import json
import os
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from unittest.mock import patch

from chicharra.pey import Pey
from chicharra.registro import abrir
from chicharra.server import Config, handler
from tests.test_esqueleto import SECRETO, firmar


class ServidorGapsTests(unittest.TestCase):
    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        config = Config()
        config.puesto_nombre = "Sol"
        config.mensaje_token = "solo-dueno"
        config.pey_webhook_secret = SECRETO
        config.owner_whatsapp = "5512345678"
        config.limites_path = os.path.join(carpeta.name, "limites.sqlite")
        self.conn = abrir(":memory:")
        self.addCleanup(self.conn.close)
        self.llamadas = []

        def transport(metodo, ruta, cuerpo, headers):
            self.llamadas.append(ruta)
            return 200, json.dumps({"id": "qr1", "qrString": "000201010212"}).encode()

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler(config, self.conn, Pey("prueba", transport=transport)))
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.addCleanup(self.httpd.server_close)
        self.addCleanup(self.httpd.shutdown)
        self.base = f"http://127.0.0.1:{self.httpd.server_port}"

    def mensaje(self, texto, token="solo-dueno"):
        peticion = urllib.request.Request(self.base + "/mensaje", json.dumps({"texto": texto}).encode(),
                                         {"Authorization": "Bearer " + token, "Content-Type": "application/json"})
        with urllib.request.urlopen(peticion) as r:
            return json.load(r)

    def test_calculadora_publica_no_contiene_credenciales_y_cobro_exige_codigo(self):
        with urllib.request.urlopen(self.base + "/calculadora") as r:
            html = r.read().decode()
        self.assertIn('inputmode="decimal"', html)
        self.assertNotIn("solo-dueno", html)
        borrador = self.mensaje("cobra 0.01")
        self.assertEqual(self.llamadas, [])
        codigo = re.search(r"confirmar ([0-9A-F]{6})", borrador["texto"]).group(1)
        resultado = self.mensaje("confirmar " + codigo)
        self.assertEqual(self.llamadas, ["/codi/qr"])
        self.assertEqual(resultado["qr_texto"], "000201010212")

    def test_corte_breve_es_privado_y_respeta_la_confirmacion_pendiente(self):
        with urllib.request.urlopen(self.base + "/calculadora") as r:
            html = r.read().decode()
        self.assertIn('type="button" id="ver-corte"', html)
        self.assertIn('<dialog id="corte"', html)
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.mensaje("corte breve", "incorrecto")
        self.assertEqual(error.exception.code, 401)
        borrador = self.mensaje("cobra 0.01")
        codigo = re.search(r"confirmar ([0-9A-F]{6})", borrador["texto"]).group(1)
        self.assertIn("CoDi confirmado: $0.00", self.mensaje("corte breve")["texto"])
        self.assertEqual(self.llamadas, [])
        self.mensaje("confirmar " + codigo)
        self.assertIn("CoDi confirmado: $0.00", self.mensaje("corte breve")["texto"])
        self.assertEqual(self.llamadas, ["/codi/qr"])

    def test_mensaje_no_acepta_json_que_no_es_objeto_o_texto_que_no_es_string(self):
        for datos in ([], None, {"texto": []}):
            req = urllib.request.Request(self.base + "/mensaje", json.dumps(datos).encode(),
                                         {"Authorization": "Bearer solo-dueno"})
            with self.subTest(datos=datos), self.assertRaises(urllib.error.HTTPError) as error:
                urllib.request.urlopen(req)
            self.assertEqual(error.exception.code, 400)
        self.assertEqual(self.llamadas, [])

    def test_mensaje_limita_el_texto_antes_de_crear_borrador(self):
        self.assertIn("texto", self.mensaje("a" * 2000))
        with self.assertRaises(urllib.error.HTTPError) as rechazo:
            self.mensaje("a" * 2001)
        self.assertEqual(rechazo.exception.code, 400)

    def test_mensaje_sin_token_no_crea_cobros(self):
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.mensaje("cobra 0.01", "incorrecto")
        self.assertEqual(error.exception.code, 401)
        self.assertEqual(self.llamadas, [])

    def test_segundo_pago_avisa_al_dueno_una_vez_sin_contarlo(self):
        avisos = []
        self.httpd.RequestHandlerClass._avisar = lambda bot, dueno, texto: avisos.append(texto)
        borrador = self.mensaje("cobra 0.01")
        codigo = re.search(r"confirmar ([0-9A-F]{6})", borrador["texto"]).group(1)
        self.mensaje("confirmar " + codigo)
        for tid in ("pago-1", "pago-2", "pago-2"):
            cuerpo = json.dumps({"type": "codi.qr.payment_received", "codiQrId": "qr1",
                                 "transactionId": tid, "amount": 0.01}).encode()
            req = urllib.request.Request(self.base + "/webhooks/pey", cuerpo, firmar(cuerpo))
            with urllib.request.urlopen(req) as r:
                self.assertEqual(r.status, 200)
        resumen = self.mensaje("corte breve")["texto"]
        self.assertIn("CoDi confirmado: $0.01", resumen)
        self.assertIn("Pagos digitales: 1", resumen)
        self.assertEqual(len(avisos), 2)
        self.assertIn("No se contó como venta", avisos[-1])
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)
