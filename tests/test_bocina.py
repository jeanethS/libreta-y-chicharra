import json
import os
import tempfile
import threading
import unittest
from unittest import mock
import urllib.error
import urllib.request

from chicharra.pregon import pregon
from chicharra.registro import abrir, marcar_operacion
from chicharra.server import Config, servir
from tests.test_esqueleto import SECRETO, firmar  # noqa: F401

TOKEN = "tok-bocina"


class PregonTest(unittest.TestCase):
    def test_pregon_de_carton_lleva_monto_carton_y_ref(self):
        self.assertEqual(pregon({"amount": "100.00", "origen": "carton", "carton": "Playeras 3 x 100",
                                 "transaction_id": "01JX4F2A"}),
                         "¡Cayeron 100, marchanta! Playeras 3 x 100. Referencia 4F2A")

    def test_pregon_de_carton_retirado_avisa(self):
        self.assertIn("cartón retirado", pregon({"amount": "20.00", "origen": "carton", "carton": "Todo a 20",
                                                "transaction_id": "x1234", "retirado": 1}))

    def test_pregon_generico_y_centavos(self):
        self.assertEqual(pregon({"amount": "100.00", "transaction_id": "tx-4f2a"}),
                         "¡Cayeron 100, marchanta! Referencia 4F2A")
        self.assertIn("Cayeron 0.01,", pregon({"amount": "0.01", "transaction_id": "abcd"}))
        self.assertIn("un pago", pregon({"amount": "NaN", "transaction_id": "abcd"}))
        self.assertIn("un pago", pregon({"amount": "abc", "transaction_id": "abcd"}))


class BocinaTest(unittest.TestCase):
    token = TOKEN

    def setUp(self):
        carpeta = tempfile.mkdtemp()
        config = Config()
        config.registro_path = os.path.join(carpeta, "r.sqlite")
        config.limites_path = os.path.join(carpeta, "l.sqlite")
        config.host, config.port = "127.0.0.1", 0
        config.pey_webhook_secret = SECRETO
        config.bocina_token = self.token
        self.config = config
        httpd = servir(config)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        self.base = f"http://127.0.0.1:{httpd.server_address[1]}"

    def get(self, ruta, token=None):
        req = urllib.request.Request(self.base + ruta)
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        try:
            r = urllib.request.urlopen(req)
        except urllib.error.HTTPError as e:
            return e.code, e.read()
        return r.status, r.read()

    def guardar(self, *textos):
        conn = abrir(self.config.registro_path)
        for t in textos:
            conn.execute("insert into pregones (texto, created_at) values (?, 'x')", (t,))
        conn.commit()
        conn.close()

    def test_pagina(self):
        status, cuerpo = self.get("/bocina")
        self.assertEqual(status, 200)
        self.assertIn(b"es-MX", cuerpo)
        self.assertIn("Activar bocina".encode(), cuerpo)

    def test_eventos_sin_token_401_y_desde_filtra(self):
        self.guardar("uno", "dos")
        self.assertEqual(self.get("/bocina/eventos?desde=0")[0], 401)
        self.assertEqual(self.get("/bocina/eventos?desde=0", "malo")[0], 401)
        status, cuerpo = self.get("/bocina/eventos?desde=1", TOKEN)
        datos = json.loads(cuerpo)
        self.assertEqual([p["id"] for p in datos["pregones"]], [2])
        self.assertEqual(datos["ultimo"], 2)

    def test_webhook_de_carton_llega_a_la_bocina_con_el_nombre(self):
        conn = abrir(self.config.registro_path)
        conn.execute("insert into operaciones (op_id, dueno, chat, tipo, amount_cents, concept, estado,"
                     " codi_qr_id, created_at) values ('op1','d','c','carton',10000,'x','creada','qr1','t')")
        conn.execute("insert into cartones (op_id, nombre, cents) values ('op1','Playeras 3 x 100',10000)")
        conn.commit()
        conn.close()
        evento = {"type": "codi.qr.payment_received", "amount": 100, "codiQrId": "qr1",
                  "transactionId": "01JX4F2A", "metadata": {}}
        crudo = json.dumps(evento).encode()
        req = urllib.request.Request(self.base + "/webhooks/pey", data=crudo,
                                     headers={**firmar(crudo), "Content-Type": "application/json"})
        cuerpo = json.load(urllib.request.urlopen(req))
        self.assertTrue(cuerpo["nuevo"])
        esperado = "¡Cayeron 100, marchanta! Playeras 3 x 100. Referencia 4F2A"
        self.assertEqual(cuerpo["aviso"], esperado)
        datos = json.loads(self.get("/bocina/eventos?desde=0", TOKEN)[1])
        self.assertEqual([p["texto"] for p in datos["pregones"]], [esperado])


    def pagar(self, tx="01JX4F2A"):
        evento = {"type": "codi.qr.payment_received", "amount": 100, "codiQrId": "qr1",
                  "transactionId": tx, "metadata": {}}
        crudo = json.dumps(evento).encode()
        req = urllib.request.Request(self.base + "/webhooks/pey", data=crudo,
                                     headers={**firmar(crudo), "Content-Type": "application/json"})
        return json.load(urllib.request.urlopen(req))

    def carton(self):
        conn = abrir(self.config.registro_path)
        conn.execute("insert into operaciones (op_id, dueno, chat, tipo, amount_cents, concept, estado,"
                     " created_at) values ('op1','d','c','carton',10000,'x','pendiente','t')")
        conn.commit()
        return conn

    def test_pregon_que_falla_no_pierde_pago_ni_aviso(self):
        self.carton().close()
        conn = abrir(self.config.registro_path)
        conn.execute("update operaciones set codi_qr_id='qr1' where op_id='op1'")
        conn.commit()
        with mock.patch("chicharra.pregon.pregon", side_effect=RuntimeError("x")):
            cuerpo = self.pagar()
        self.assertTrue(cuerpo["nuevo"])
        self.assertIn("100", cuerpo["aviso"])
        self.assertEqual(conn.execute("select count(*) from pagos").fetchone()[0], 1)

    def test_pago_conciliado_despues_crea_un_solo_pregon(self):
        conn = self.carton()
        self.assertFalse(self.pagar()["nuevo"])  # llega antes de ligar el QR
        self.assertEqual(self.get("/bocina/eventos?desde=0", TOKEN)[0], 200)
        marcar_operacion(conn, "op1", "creada", qr_id="qr1", carton=("Gorras", 10000))
        textos = lambda: [p["texto"] for p in json.loads(
            self.get("/bocina/eventos?desde=0", TOKEN)[1])["pregones"]]
        self.assertEqual(textos(), ["¡Cayeron 100, marchanta! Gorras. Referencia 4F2A"])
        self.assertFalse(self.pagar()["nuevo"])  # repetido
        self.assertEqual(len(textos()), 1)

    def test_desde_basura_es_200(self):
        self.assertEqual(self.get("/bocina/eventos?desde=abc", TOKEN)[0], 200)


class BocinaSinTokenTest(BocinaTest):
    token = ""

    def test_sin_token_configurado_503(self):
        status, cuerpo = self.get("/bocina/eventos?desde=0", "")
        self.assertEqual(status, 503)
        self.assertIn(b"bocina no configurada", cuerpo)
        self.assertEqual(self.get("/bocina/eventos?desde=0", "cualquiera")[0], 503)

    # heredadas: no aplican sin token
    test_eventos_sin_token_401_y_desde_filtra = None
    test_webhook_de_carton_llega_a_la_bocina_con_el_nombre = None
    test_pagina = None
    test_pregon_que_falla_no_pierde_pago_ni_aviso = None
    test_pago_conciliado_despues_crea_un_solo_pregon = None
    test_desde_basura_es_200 = None


if __name__ == "__main__":
    unittest.main()
