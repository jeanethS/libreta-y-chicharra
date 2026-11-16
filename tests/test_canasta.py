import unittest

from chicharra.agente import Agente
from chicharra.registro import registrar_pago
from tests.test_cobro import Base


class CanastaTests(Base):
    def setUp(self):
        super().setUp()
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj)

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


if __name__ == "__main__":
    unittest.main()
