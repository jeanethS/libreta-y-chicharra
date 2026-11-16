import unittest

from chicharra.agente import Agente
from chicharra.libreta import cuadrar
from chicharra.pey import PeyError
from chicharra.registro import crear_operacion, marcar_operacion, registrar_pago, retirar_carton
from tests.test_cobro import Base


class PeyFalso:
    def __init__(self):
        self.por_qr = {}
        self.llamadas = []

    def pagos_qr(self, qr_id):
        self.llamadas.append(qr_id)
        r = self.por_qr.get(qr_id, [])
        if isinstance(r, Exception):
            raise r
        return r


class CuadrarTests(Base):
    def setUp(self):
        super().setUp()
        self.falso = PeyFalso()

    def crear_carton(self, nombre, monto):
        cents = round(float(monto) * 100)
        op = crear_operacion(self.conn, "local", "local", "carton", cents, nombre)
        qr = "q" + nombre
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id=qr, carton=(nombre, cents))
        return qr

    def test_recupera_pago_sin_webhook_y_no_duplica(self):
        qr = self.crear_carton("Gorras", "0.01")
        self.falso.por_qr[qr] = [{"id": "t1", "status": "PAID", "amount": 0.01, "datePaid": 1},
                                 {"id": "t2", "status": "PENDING", "amount": 0.01}]
        self.assertEqual(cuadrar(self.conn, self.falso), 1)
        self.assertEqual(cuadrar(self.conn, self.falso), 0)
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)

    def test_monto_distinto_no_cuenta(self):
        qr = self.crear_carton("Gorras", "0.01")
        self.falso.por_qr[qr] = [{"id": "t1", "status": "PAID", "amount": 5, "datePaid": 1}]
        self.assertEqual(cuadrar(self.conn, self.falso), 0)

    def test_un_qr_con_error_no_aborta_y_retirado_se_revisa(self):
        q1 = self.crear_carton("Gorras", "0.01")
        q2 = self.crear_carton("Playeras", "0.01")
        retirar_carton(self.conn, "Playeras")
        self.falso.por_qr[q1] = PeyError(500, "x")
        self.falso.por_qr[q2] = [{"id": "t9", "status": "PAID", "amount": 0.01, "datePaid": 1}]
        fallos = []
        self.assertEqual(cuadrar(self.conn, self.falso, fallos), 1)
        self.assertEqual(fallos, [q1])

    def test_recuperado_no_se_pregona_pero_el_webhook_si(self):
        qr = self.crear_carton("Gorras", "0.01")
        self.falso.por_qr[qr] = [{"id": "t1", "status": "PAID", "amount": 0.01, "datePaid": 1}]
        self.assertEqual(cuadrar(self.conn, self.falso), 1)
        self.assertEqual(self.conn.execute("select count(*) from pregones").fetchone()[0], 0)
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": "t2", "amount": 0.01})
        self.assertEqual(self.conn.execute("select count(*) from pregones").fetchone()[0], 1)

    def test_carton_sin_qr_id_no_se_esconde(self):
        op = crear_operacion(self.conn, "local", "local", "carton", 1, "Sin")
        marcar_operacion(self.conn, op["op_id"], "creada", carton=("Sin", 1))
        sin = []
        self.assertEqual(cuadrar(self.conn, self.falso, sin=sin), 0)
        self.assertEqual(len(sin), 1)
        ag = Agente(self.falso, self.conn, max_amount="0.01", reloj=self.reloj)
        self.assertIn("1 cartón porque su QR no tiene id", ag.responder("cuadrar").texto)

    def test_montos_float_de_pey_registran_cents_exactos(self):
        for nombre, monto, cents in (("A", 12.5, 1250), ("B", 0.07, 7)):
            qr = self.crear_carton(nombre, monto)
            self.falso.por_qr[qr] = [{"id": "t" + nombre, "status": "PAID", "amount": monto}]
        self.assertEqual(cuadrar(self.conn, self.falso), 2)
        got = {f["amount"] for f in self.conn.execute("select amount from pagos")}
        self.assertEqual(got, {"12.50", "0.07"})

    def test_comando(self):
        qr = self.crear_carton("Gorras", "0.01")
        self.falso.por_qr[qr] = [{"id": "t1", "status": "PAID", "amount": 0.01, "datePaid": 1}]
        ag = Agente(self.falso, self.conn, max_amount="0.01", reloj=self.reloj)
        self.assertIn("Recuperé 1 pago", ag.responder("cuadrar").texto)
        self.assertIn("Todo cuadra", ag.responder("cuadrar").texto)
        self.falso.por_qr[qr] = PeyError(500, "x")
        self.assertIn("no pude revisar 1", ag.responder("cuadrar").texto)
        self.assertIn("PEY_API_KEY", Agente(None, self.conn, max_amount="0.01").responder("cuadrar").texto)


    def test_recuperado_de_ayer_cuenta_ayer(self):
        from chicharra.libreta import corte
        from chicharra.registro import cartones
        from tests.test_libreta import HOY, _ayer_22_cdmx
        unix, ayer = _ayer_22_cdmx()
        qr = self.crear_carton("Gorras", "0.01")
        self.falso.por_qr[qr] = [{"id": "t1", "status": "PAID", "amount": 0.01, "datePaid": unix}]
        self.assertEqual(cuadrar(self.conn, self.falso), 1)
        self.assertEqual(corte(self.conn, ayer)["digital"], 1)
        self.assertEqual(corte(self.conn, HOY)["digital"], 0)
        self.assertEqual(cartones(self.conn)[0]["ventas_hoy"], 0)

    def test_mismo_pago_con_otro_id_no_se_duplica(self):
        # sin sandbox no sabemos si el id del listado es el transactionId del webhook
        qr = self.crear_carton("Gorras", "0.01")
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": "wh1", "amount": 0.01, "datePaid": 1700000000})
        self.falso.por_qr[qr] = [
            {"id": "lst1", "status": "PAID", "amount": "0.010", "datePaid": 1700000000},
            {"id": "lst2", "status": "PAID", "amount": 0.01, "datePaid": 1700000100},
        ]
        with self.assertLogs("chicharra", "WARNING"):
            self.assertEqual(cuadrar(self.conn, self.falso), 1)
        ids = {f[0] for f in self.conn.execute("select transaction_id from pagos")}
        self.assertEqual(ids, {"wh1", "lst2"})

if __name__ == "__main__":
    unittest.main()
