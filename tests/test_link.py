import json
import os
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

from chicharra.agente import Agente
from chicharra.pey import Pey, PeyIncierto
from chicharra.registro import abrir, crear_operacion, registrar_link
from chicharra.server import Config, servir
from tests.test_esqueleto import SECRETO, firmar

PUBLICA = "https://bot.example"


class Base(unittest.TestCase):
    def setUp(self):
        self.carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(self.carpeta.cleanup)
        self.conn = abrir(os.path.join(self.carpeta.name, "r.sqlite"))
        self.llamadas = []
        self.error = None
        self.pey = Pey("k", max_amount="0.01", transport=self._transport)
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", public_url=PUBLICA, puesto_nombre="Sol")

    def _transport(self, method, path, crudo, headers):
        self.llamadas.append((path, json.loads(crudo)))
        if self.error:
            raise self.error
        return 200, json.dumps({"id": "PL1", "url": "https://pay.example/PL1"}).encode()

    def crear_link(self, monto):
        r = self.agente.responder(f"link {monto}")
        c = re.search(r"confirmar ([0-9A-F]{6})", r.texto).group(1)
        self.assertIn("https://pay.example/PL1", self.agente.responder(f"confirmar {c}").texto)
        return "PL1"

    def evento(self, link_id, status="paid", txs=None):
        txs = [{"transactionId": "t1", "paymentMethod": "CARD", "amount": 0.01}] if txs is None else txs
        return {"type": "payment_link.status_updated", "paymentLinkId": link_id,
                "status": status, "transactions": txs}


class LinkTests(Base):
    def test_link_pagado_registra_cada_transaccion_una_vez(self):
        link_id = self.crear_link("0.01")
        ev = self.evento(link_id)
        self.assertEqual(len(registrar_link(self.conn, ev)), 1)
        self.assertEqual(registrar_link(self.conn, ev), [])
        p = self.conn.execute("select * from pagos").fetchone()
        self.assertEqual((p["origen"], p["canal"]), ("link", "CARD"))
        self.assertEqual(self.conn.execute("select count(*) from pregones").fetchone()[0], 1)
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pagado")

    def test_link_partial_sin_transaction_id_no_registra(self):
        ev = {"type": "payment_link.status_updated", "paymentLinkId": self.crear_link("0.01"),
              "status": "partial", "transactions": [{"amount": 0.01}]}
        self.assertEqual(registrar_link(self.conn, ev), [])

    def test_partial_con_id_registra_pero_no_marca_pagado(self):
        link_id = self.crear_link("0.01")
        self.assertEqual(len(registrar_link(self.conn, self.evento(link_id, "partial"))), 1)
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "creada")

    def test_link_desconocido_se_ignora_y_se_registra_en_log(self):
        ev = {"type": "payment_link.status_updated", "paymentLinkId": "NO-ES-NUESTRO", "status": "paid",
              "transactions": [{"transactionId": "t5", "amount": 0.01}]}
        self.assertEqual(registrar_link(self.conn, ev), [])
        self.assertIsNone(self.conn.execute("select 1 from pagos where transaction_id='t5'").fetchone())
        with self.assertLogs("chicharra", "WARNING") as cm:
            registrar_link(self.conn, ev)
        self.assertIn("NO-ES-NUESTR", cm.output[0])

    def test_comision_y_propina_no_rechazan_el_pago(self):
        link_id = self.crear_link("0.01")
        tx = {"transactionId": "t1", "paymentMethod": "CARD", "amount": 0.05,
              "amountBreakdown": {"base": 0.01, "tip": 0.02, "fee": 0.02}}
        self.assertEqual(len(registrar_link(self.conn, self.evento(link_id, txs=[tx]))), 1)
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pagado")

    def test_transaccion_con_base_cero_no_cuenta(self):
        link_id = self.crear_link("0.01")
        tx = {"transactionId": "t0", "amount": 0.01, "amountBreakdown": {"base": 0}}
        self.assertEqual(registrar_link(self.conn, self.evento(link_id, "paid", [tx])), [])
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 0)
        self.assertEqual(self.conn.execute("select count(*) from eventos").fetchone()[0], 1)

    def test_partial_y_luego_paid_suma_el_total(self):
        self.pey.max_cents = self.agente.max_cents = 2
        link_id = self.crear_link("0.02")
        a = {"transactionId": "t1", "amount": 0.01}
        b = {"transactionId": "t2", "amount": 0.01}
        self.assertEqual(len(registrar_link(self.conn, self.evento(link_id, "partial", [a]))), 1)
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "creada")
        self.assertEqual(len(registrar_link(self.conn, self.evento(link_id, "paid", [a, b]))), 1)
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 2)
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pagado")

    def test_transaccion_que_excede_el_total_no_cuenta_y_deja_rastro(self):
        link_id = self.crear_link("0.01")
        ev = self.evento(link_id, txs=[{"transactionId": "t1", "amount": 0.01},
                                       {"transactionId": "t2", "amount": 0.01}])
        self.assertEqual(len(registrar_link(self.conn, ev)), 1)
        self.assertIsNone(self.conn.execute("select 1 from pagos where transaction_id='t2'").fetchone())
        e = self.conn.execute("select * from eventos where transaction_id='t2'").fetchone()
        self.assertEqual(e["amount"], "0.01")
        self.assertIn("rechazado", e["concept"])

    def test_monto_distinto_no_cuenta(self):
        link_id = self.crear_link("0.01")
        ev = self.evento(link_id, txs=[{"transactionId": "t2", "amount": 5}])
        self.assertEqual(registrar_link(self.conn, ev), [])
        self.assertIsNone(self.conn.execute("select 1 from pagos").fetchone())
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pendiente")
        self.assertEqual(self.conn.execute("select amount from eventos where transaction_id='t2'").fetchone()[0], "5")
        registrar_link(self.conn, self.evento(link_id, "partial", []))  # un evento posterior no lo deshace
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pendiente")

    def test_sin_public_url_https_no_llama_a_pey(self):
        self.agente.public_url = "http://local"
        r = self.agente.responder("link 0.01")
        self.assertIn("no está configurado", r.texto)
        self.assertEqual(self.llamadas, [])

    def test_manda_urls_y_referencia(self):
        self.crear_link("0.01")
        path, cuerpo = self.llamadas[0]
        self.assertEqual(path, "/payment-link/create")
        self.assertEqual(cuerpo["successUrl"], PUBLICA + "/gracias")
        self.assertEqual(cuerpo["backUrl"], PUBLICA + "/gracias")
        op = self.conn.execute("select * from operaciones").fetchone()
        self.assertEqual(cuerpo["clientReferenceId"], op["num_ref"])
        self.assertEqual((op["estado"], op["payment_link_id"]), ("creada", "PL1"))

    def test_pide_codigo_antes_de_llamar(self):
        r = self.agente.responder("link 0.01")
        self.assertIn("confirmar", r.texto)
        self.assertEqual(self.llamadas, [])

    def test_incierto_y_fallido(self):
        self.error = PeyIncierto("x")
        c = re.search(r"confirmar ([0-9A-F]{6})", self.agente.responder("link 0.01").texto).group(1)
        self.agente.responder(f"confirmar {c}")
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "incierto")

    def test_guia(self):
        self.assertIn(PUBLICA + "/guia", self.agente.responder("guía").texto)
        self.agente.public_url = ""
        self.assertIn("La guía no está publicada", self.agente.responder("guia").texto)


class ServidorTests(unittest.TestCase):
    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        config = Config()
        config.pey_api_key = ""
        config.pey_webhook_secret = SECRETO
        config.owner_whatsapp = ""
        config.registro_path = os.path.join(carpeta.name, "r.sqlite")
        config.limites_path = os.path.join(carpeta.name, "l.sqlite")
        config.host, config.port, config.max_amount = "127.0.0.1", 0, "0.01"
        httpd = servir(config)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        self.base = f"http://127.0.0.1:{httpd.server_address[1]}"
        self.conn = abrir(config.registro_path)
        crear_operacion(self.conn, "d", "c", "link", 1, "Link", None)
        self.conn.execute("update operaciones set payment_link_id='PL1', estado='creada'")
        self.conn.commit()

    def post(self, crudo, headers):
        headers["Content-Type"] = "application/json"
        return urllib.request.urlopen(
            urllib.request.Request(self.base + "/webhooks/pey", data=crudo, headers=headers))

    def test_webhook_firmado_registra_y_repetido_no_avisa_otra_vez(self):
        crudo = json.dumps({"type": "payment_link.status_updated", "paymentLinkId": "PL1",
                            "status": "paid", "transactions": [
                                {"transactionId": "t1", "paymentMethod": "CARD", "amount": 0.01}]}).encode()
        r = json.load(self.post(crudo, firmar(crudo)))
        self.assertTrue(r["nuevo"])
        self.assertIn("Cayeron", r["aviso"])
        r = json.load(self.post(crudo, firmar(crudo)))
        self.assertFalse(r["nuevo"])
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)

    def test_firma_mala_da_401(self):
        crudo = b'{"type":"payment_link.status_updated","paymentLinkId":"PL1","transactions":[{"transactionId":"t1","amount":0.01}]}'
        h = firmar(crudo)
        h["webhook-signature"] = "v1,AAAA"
        with self.assertRaises(urllib.error.HTTPError) as e:
            self.post(crudo, h)
        self.assertEqual(e.exception.code, 401)
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 0)

    def test_gracias(self):
        r = urllib.request.urlopen(self.base + "/gracias")
        self.assertEqual(r.headers["Content-Type"], "text/html; charset=utf-8")
        self.assertIn("Gracias", r.read().decode())


if __name__ == "__main__":
    unittest.main()
