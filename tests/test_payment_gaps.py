import os
import tempfile
import unittest

from chicharra.registro import abrir, crear_operacion, marcar_operacion, registrar_link, registrar_pago


class PaymentLinkStatusTests(unittest.TestCase):
    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.conn = abrir(os.path.join(carpeta.name, "registro.sqlite"))
        self.addCleanup(self.conn.close)
        op = crear_operacion(self.conn, "dueno", "chat", "link", 1, "Venta", origen="link")
        marcar_operacion(self.conn, op["op_id"], "creada", link_id="PL1")

    def test_transaccion_rechazada_no_cuenta_aunque_el_link_diga_pagado(self):
        evento = {
            "type": "payment_link.status_updated",
            "paymentLinkId": "PL1",
            "status": "paid",
            "transactions": [
                {"transactionId": "tx-declined", "status": "declined", "amount": 0.01},
                {"transactionId": "tx-pending", "status": "pending", "amount": 0.01},
                {"transactionId": "tx-null", "status": None, "amount": 0.01},
                {"transactionId": "tx-num", "status": 0, "amount": 0.01},
            ],
        }

        self.assertEqual(registrar_link(self.conn, evento), [])
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 0)
        self.assertEqual(self.conn.execute("select count(*) from pregones").fetchone()[0], 0)

    def test_transaccion_sin_estado_requiere_sobre_pagado_o_parcial(self):
        evento = {
            "type": "payment_link.status_updated",
            "paymentLinkId": "PL1",
            "status": "pending",
            "transactions": [{"transactionId": "tx-pendiente", "amount": 0.01}],
        }

        self.assertEqual(registrar_link(self.conn, evento), [])
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 0)

    def test_link_conserva_fecha_y_atendio_historicos(self):
        self.conn.executemany(
            "insert into atenciones (desde, nombre) values (?, ?)",
            [(10, "Mari"), (200, "Ana")],
        )
        evento = {
            "type": "payment_link.status_updated",
            "paymentLinkId": "PL1",
            "status": "paid",
            "transactions": [
                {"transactionId": "tx-tardia", "amount": 0.01, "datePaid": 100}
            ],
        }

        self.assertEqual(len(registrar_link(self.conn, evento)), 1)
        pago = self.conn.execute(
            "select date_paid, atendio from pagos where transaction_id='tx-tardia'"
        ).fetchone()
        self.assertEqual((pago["date_paid"], pago["atendio"]), (100, "Mari"))


class OneShotQrWarningTests(unittest.TestCase):
    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.conn = abrir(os.path.join(carpeta.name, "registro.sqlite"))
        self.addCleanup(self.conn.close)
        op = crear_operacion(self.conn, "dueno", "chat", "qr", 1, "Venta")
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id="QR1")

    def test_segundo_pago_avisa_una_vez_sin_contarlo_como_venta(self):
        base = {
            "type": "codi.qr.payment_received",
            "codiQrId": "QR1",
            "amount": 0.01,
        }
        self.assertTrue(registrar_pago(self.conn, {**base, "transactionId": "tx-primera"}))
        segundo = {**base, "transactionId": "tx-segunda"}

        self.assertFalse(registrar_pago(self.conn, segundo))
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)
        self.assertEqual(self.conn.execute("select count(*) from eventos").fetchone()[0], 1)
        alertas = self.conn.execute(
            "select texto from pregones where texto like '%No se contó como venta%'"
        ).fetchall()
        self.assertEqual(len(alertas), 1)
        self.assertIn("UNDA", alertas[0]["texto"])

        self.assertFalse(registrar_pago(self.conn, segundo))
        self.assertEqual(
            self.conn.execute(
                "select count(*) from pregones where texto like '%No se contó como venta%'"
            ).fetchone()[0],
            1,
        )


if __name__ == "__main__":
    unittest.main()
