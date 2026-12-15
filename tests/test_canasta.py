import unittest

from chicharra.agente import Agente
from chicharra.registro import registrar_pago
from tests.test_cobro import Base


class CanastaTests(Base):
    def setUp(self):
        super().setUp()
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj, puesto_nombre="Sol")

    def crear_canasta(self, monto):
        r = self.agente.responder(f"cobra {monto}")
        self.agente.responder(f"confirmar {self.codigo(r)}")
        return "qr1"

    def test_cobra_sin_numero_hace_qr_por_ese_monto(self):
        r = self.agente.responder("cobra 0.01")
        self.assertEqual(self.llamadas, [])
        self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.llamadas[-1][0], "/codi/qr")
        self.assertEqual(self.llamadas[-1][1]["amount"], 0.01)

    def test_cobra_con_numero_sigue_siendo_push(self):
        r = self.agente.responder("cobra 0.01 al 5512345678")
        self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.llamadas[-1][0], "/codi/pn")

    def test_monto_sobre_tope_se_rechaza(self):
        r = self.agente.responder("cobra 5")
        self.assertNotIn("confirmar", r.texto)
        self.assertEqual(self.llamadas, [])

    def test_pago_de_canasta_queda_con_origen_canasta_y_pagado(self):
        qr = self.crear_canasta("0.01")
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": "t1", "amount": 0.01})
        self.assertEqual(self.conn.execute("select origen from pagos").fetchone()[0], "canasta")
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pagado")

    def test_qr_fijo_no_queda_como_canasta(self):
        r = self.agente.responder("qr")
        self.agente.responder(f"confirmar {self.codigo(r)}")
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": "qr1",
                                   "transactionId": "t1", "amount": 0.01})
        self.assertIsNone(self.conn.execute("select origen from pagos").fetchone()[0])


    def test_canasta_y_qr_suelto_vencen_y_el_carton_no(self):
        self.crear_canasta("0.01")
        self.assertEqual(self.llamadas[-1][1]["expiration"], 600)
        self.conn.execute("update operaciones set estado='pagado'")
        r = self.agente.responder("qr")
        self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.llamadas[-1][1]["expiration"], 600)
        r = self.agente.responder("cartón Gorras $0.01")
        self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.llamadas[-1][1]["expiration"], 0)

    def test_expiration_corta_se_rechaza(self):
        from chicharra.pey import PeyError
        with self.assertRaises(PeyError):
            self.pey.qr(amount="0.01", concept="x", expiration=60)
        self.assertEqual(self.llamadas, [])

    def test_segundo_pago_a_la_misma_canasta_no_es_venta(self):
        qr = self.crear_canasta("0.01")
        evento = {"type": "codi.qr.payment_received", "codiQrId": qr, "amount": 0.01}
        self.assertTrue(registrar_pago(self.conn, {**evento, "transactionId": "t1"}))
        self.assertFalse(registrar_pago(self.conn, {**evento, "transactionId": "t2"}))
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)
        self.assertEqual(self.conn.execute("select transaction_id from eventos").fetchone()[0], "t2")

    def test_qr_suelto_tambien_es_de_un_solo_cobro(self):
        r = self.agente.responder("qr")
        r2 = self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.llamadas[-1][1]["expiration"], 600)
        self.assertNotIn("dejar pegado", r2.texto)
        evento = {"type": "codi.qr.payment_received", "codiQrId": "qr1", "amount": 0.01}
        self.assertTrue(registrar_pago(self.conn, {**evento, "transactionId": "t1"}))
        self.assertFalse(registrar_pago(self.conn, {**evento, "transactionId": "t2"}))
        self.assertEqual(self.conn.execute("select transaction_id from eventos").fetchone()[0], "t2")

    def test_canasta_solo_si_el_mensaje_empieza_con_cobra(self):
        for texto in ("cobra 0.01", "cobra 0.01 pesos", "cobrame 0.01", "  Cobrar $0.01"):
            self.assertIn("armar el QR del puesto", self.agente.responder(texto).texto, texto)
        self.assertIn("tope", self.agente.responder("cobra 250").texto)
        for texto in ("no le cobra 5", "ya no cobra 0.01"):
            r = self.agente.responder(texto)
            self.assertNotIn("confirmar", r.texto, texto)
            self.assertNotIn("tope", r.texto, texto)
        r = self.agente.responder("cobra 0.01 al 5512345678")
        self.assertIn("al 5512345678", r.texto)
        self.assertEqual(self.llamadas, [])

if __name__ == "__main__":
    unittest.main()
