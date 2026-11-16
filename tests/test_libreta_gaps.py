import unittest
import threading
from datetime import date
from unittest.mock import patch

from chicharra import libreta
from chicharra.registro import abrir, _insertar_pago, _CANDADO


class LibretaGapsTests(unittest.TestCase):
    def setUp(self):
        self.conn = abrir(":memory:")
        self.addCleanup(self.conn.close)

    def test_periodo_incluye_extremos_sin_contar_otros_dias(self):
        self.assertTrue(callable(getattr(libreta, "corte_periodo", None)))
        for dia, cents in (("2026-11-15", 100), ("2026-11-16", 200),
                           ("2026-11-22", 300), ("2026-11-23", 400)):
            self.conn.execute("insert into efectivo(cents,atendio,created_at) values (?,'Ana',?)",
                              (cents, dia + "T12:00:00+00:00"))
        c = libreta.corte_periodo(self.conn, date(2026, 11, 16), date(2026, 11, 22))
        self.assertEqual(c["efectivo"], 500)
        self.assertEqual(c["por_persona"], {"Ana": 500})

    def test_borrar_ultimo_solo_borra_efectivo(self):
        self.assertTrue(callable(getattr(libreta, "borrar_ultimo_efectivo", None)))
        _insertar_pago(self.conn, "digital", "codi.qr.payment_received", "1.00",
                       None, None, None, None, None, None)
        libreta.apuntar_efectivo(self.conn, [100, 200], "Ana")
        self.assertEqual(libreta.borrar_ultimo_efectivo(self.conn), 200)
        self.assertEqual(libreta.borrar_ultimo_efectivo(self.conn), 100)
        self.assertIsNone(libreta.borrar_ultimo_efectivo(self.conn))
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)

    def test_borrar_no_cambia_la_fila_si_se_agrego_otro_efectivo(self):
        self.assertTrue(callable(getattr(libreta, "borrar_ultimo_efectivo", None)))
        libreta.apuntar_efectivo(self.conn, [100], "Ana")
        esperado = self.conn.execute("select max(id) from efectivo").fetchone()[0]
        libreta.apuntar_efectivo(self.conn, [200], "Ana")
        self.assertIsNone(libreta.borrar_ultimo_efectivo(self.conn, esperado=esperado))
        self.assertEqual(self.conn.execute("select count(*) from efectivo").fetchone()[0], 2)

    def test_metricas_por_jornada_separan_codi_tarjeta_y_efectivo(self):
        self.assertTrue(callable(getattr(libreta, "metricas", None)))
        for tid, canal, origen in (("codi", "CODI", None), ("card", "CARD", "link"),
                                  ("pedido", "CODI", "pedido")):
            tipo = "payment_link.status_updated" if origen else "codi.qr.payment_received"
            _insertar_pago(self.conn, tid, tipo, "1.00", None,
                           None, None, canal, None, None,
                           extra={"origen": origen, "carton_op": None, "retirado": 0})
        self.conn.execute("update pagos set created_at='2026-11-16T12:00:00+00:00'")
        self.conn.execute("insert into efectivo(cents, created_at) values (50,'2026-11-16T12:00:00+00:00')")
        m = libreta.metricas(self.conn, date(2026, 11, 16))
        self.assertEqual((m["pagos"], m["codi"], m["tarjeta"], m["efectivo"]), (2, 100, 100, 50))
        self.assertEqual(m["puestos_activos"], 1)
        self.assertEqual(libreta.metricas(self.conn, date(2026, 11, 17))["puestos_activos"], 0)

    def test_metricas_codi_no_depende_del_canal_whatsapp(self):
        _insertar_pago(self.conn, "qr", "codi.qr.payment_received", "1.00", None,
                       None, None, "whatsapp", None, None)
        self.conn.execute("update pagos set created_at='2026-11-16T12:00:00+00:00'")
        m = libreta.metricas(self.conn, date(2026, 11, 16))
        self.assertEqual((m["codi"], m["tarjeta"]), (100, 0))

    def test_ningun_otro_escritor_entra_entre_dedupe_y_registro(self):
        intento, entro = threading.Event(), threading.Event()

        def escribir():
            intento.set()
            with _CANDADO:
                entro.set()

        hilo = threading.Thread(target=escribir)
        original = libreta._ya_entro_con_otro_id

        def revisar(*args):
            hilo.start()
            self.assertTrue(intento.wait(1))
            self.assertFalse(entro.wait(0.03))
            return original(*args)

        try:
            with patch.object(libreta, "_ya_entro_con_otro_id", revisar):
                libreta.registrar_consulta_qr(self.conn, "qr", "op", [
                    {"id": "tx", "status": "PAID", "amount": 0.01}])
        finally:
            hilo.join(1)
        self.assertTrue(entro.is_set())


if __name__ == "__main__":
    unittest.main()
