import unittest
from datetime import date, datetime, timezone

from chicharra.agente import Agente
from chicharra.libreta import apuntar_efectivo, atiende, atendiendo, corte, texto_corte
from chicharra.registro import _insertar_pago, crear_operacion, dia_cdmx, marcar_operacion, registrar_pago
from tests.test_cobro import Base

HOY = dia_cdmx(datetime.now(timezone.utc).isoformat())


def _ayer_22_cdmx():
    """Unix de ayer a las 22:00 en CDMX (UTC-6) y la fecha de ayer."""
    from datetime import timedelta
    ayer = HOY - timedelta(days=1)
    return int(datetime(ayer.year, ayer.month, ayer.day, 22, tzinfo=timezone(timedelta(hours=-6))).timestamp()), ayer


class LibretaTests(Base):
    def setUp(self):
        super().setUp()
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj, puesto_nombre="Sol")
        self.n = 0

    def pagar_carton(self, nombre, cents, tx):
        op = crear_operacion(self.conn, "local", "local", "carton", cents, nombre)
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id="q" + tx, carton=(nombre, cents))
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": "q" + tx,
                                   "transactionId": tx, "amount": cents / 100})

    def pagar_pedido(self, cents, tx):
        _insertar_pago(self.conn, tx, "codi.pn.payment_received", str(cents / 100), None, None, None,
                       None, None, None, extra={"origen": "pedido", "carton_op": None, "retirado": 0})

    def test_corte_breve_omite_nombres_y_encargos(self):
        atiende(self.conn, "Mari")
        self.pagar_carton("Blusa azul", 1, "t1")
        apuntar_efectivo(self.conn, [5000], "Mari")
        self.pagar_pedido(80000, "t2")
        self.assertEqual(self.agente.responder("Corte breve").texto.splitlines(), [
            "CoDi confirmado: $0.01", "Pagos digitales: 1",
            "Efectivo apuntado: $50.00", "Total recibido: $50.01",
        ])

    def test_corte_separa_carton_persona_efectivo_y_pedido(self):
        atiende(self.conn, "Toño")
        self.pagar_carton("Playeras 3 x 100", 10000, "t1")
        atiende(self.conn, "Mari")
        self.pagar_carton("Playeras 3 x 100", 10000, "t2")
        apuntar_efectivo(self.conn, [5000, 8000], "Mari")
        self.pagar_pedido(80000, "t3")
        c = corte(self.conn, HOY)
        self.assertEqual(atendiendo(self.conn), "Mari")
        self.assertEqual(c["por_carton"]["Playeras 3 x 100"], (2, 20000))
        self.assertEqual(c["por_persona"], {"Toño": 10000, "Mari": 23000})
        self.assertEqual((c["digital"], c["efectivo"], c["pedidos"]), (20000, 13000, 80000))
        self.assertIn("Por cartón", texto_corte(c))

    def test_pago_tardio_se_acredita_a_quien_atendia_cuando_se_pago(self):
        import time
        ahora = int(time.time())
        self.conn.execute("insert into atenciones (desde, nombre) values (?, 'Toño')", (ahora - 7200,))
        self.conn.execute("insert into atenciones (desde, nombre) values (?, 'Mari')", (ahora - 600,))
        self.conn.execute("insert or replace into ajustes (clave, valor) values ('atiende', 'Mari')")
        for tx, hace in (("tard", 3600), ("nuevo", 60)):
            _insertar_pago(self.conn, tx, "codi.pn.payment_received", "1.0", None, None, ahora - hace,
                           None, None, None)
        quien = dict(self.conn.execute("select transaction_id, atendio from pagos").fetchall())
        self.assertEqual(quien, {"tard": "Toño", "nuevo": "Mari"})

    def test_atiende_deja_historial(self):
        atiende(self.conn, "Toño")
        atiende(self.conn, "Mari")
        self.assertEqual([r[0] for r in self.conn.execute("select nombre from atenciones order by rowid")],
                         ["Toño", "Mari"])

    def test_pago_2330_cdmx_cuenta_ese_dia(self):
        self.pagar_carton("Gorras", 10000, "t1")
        self.conn.execute("update pagos set created_at='2026-11-17T05:30:00+00:00'")
        self.assertEqual(corte(self.conn, date(2026, 11, 16))["digital"], 10000)
        self.assertEqual(corte(self.conn, date(2026, 11, 17))["digital"], 0)

    def test_retirado_no_es_venta(self):
        self.pagar_carton("Gorras", 10000, "t1")
        self.conn.execute("update pagos set retirado=1")
        c = corte(self.conn, HOY)
        self.assertEqual((c["digital"], c["retirados"], c["por_carton"]), (0, 1, {}))

    def test_efectivo_no_se_guarda_sin_confirmar(self):
        r = self.agente.responder("efectivo 50; 80")
        self.assertIn("Revisa el efectivo", r.texto)
        self.assertEqual(corte(self.conn, HOY)["efectivo"], 0)
        self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(corte(self.conn, HOY)["efectivo"], 13000)

    def test_efectivo_se_guarda_con_cobros_en_pausa(self):
        a = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj, cobros_activos=False)
        r = a.responder("efectivo 50; 80")
        a.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(corte(self.conn, HOY)["efectivo"], 13000)

    def test_dia_cdmx(self):
        self.assertEqual(dia_cdmx("2026-11-17T05:30:00+00:00"), date(2026, 11, 16))

    def test_comandos_atiende_y_corte(self):
        self.assertIn("Toño", self.agente.responder("atiende Toño").texto)
        self.assertEqual(atendiendo(self.conn), "Toño")
        self.assertIn("Tu corte de hoy", self.agente.responder("corte").texto)


    def test_pago_de_anoche_que_llega_hoy_cuenta_ayer(self):
        unix, ayer = _ayer_22_cdmx()
        op = crear_operacion(self.conn, "local", "local", "carton", 10000, "Gorras")
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id="qg", carton=("Gorras", 10000))
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": "qg",
                                   "transactionId": "t1", "amount": 100, "datePaid": unix})
        self.assertEqual(corte(self.conn, ayer)["digital"], 10000)
        self.assertEqual(corte(self.conn, HOY)["digital"], 0)

    def test_efectivo_de_otro_dia_no_entra_al_corte_de_hoy(self):
        apuntar_efectivo(self.conn, [5000], "Mari")
        self.conn.execute("update efectivo set created_at=?", ("2020-01-01T12:00:00+00:00",))
        c = corte(self.conn, HOY)
        self.assertEqual(c["efectivo"], 0)
        self.assertEqual(c["por_persona"], {})

if __name__ == "__main__":
    unittest.main()
