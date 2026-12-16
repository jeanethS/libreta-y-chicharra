import os
import sqlite3
import unittest

from chicharra.agente import Agente
from chicharra.registro import abrir, cartones, registrar_pago, retirar_carton
from tests.test_cobro import Base


class CartonesTests(Base):
    def setUp(self):
        super().setUp()
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj,
                             puesto_nombre="Ropa Mari", puesto_ruta="mar Col. Roma · sáb Portales")

    def crear_carton(self, nombre, precio):
        r = self.agente.responder(f"cartón {nombre} ${precio}")
        self.agente.responder(f"confirmar {self.codigo(r)}")
        return "qr1"

    def test_carton_pide_codigo_y_crea_qr_fijo_que_no_vence(self):
        r = self.agente.responder("cartón Playeras 3 x 100 $0.01")
        self.assertIn("Playeras 3 x 100", r.texto)
        self.assertEqual(self.llamadas, [])  # nada sale sin código
        aviso = self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertIn("movimientos", aviso.texto)
        self.assertNotIn("no te pagaron", aviso.texto)
        path, cuerpo = self.llamadas[-1]
        self.assertEqual(path, "/codi/qr")
        self.assertEqual(cuerpo["expiration"], 0)
        self.assertEqual(cuerpo["amount"], 0.01)
        self.assertEqual(cuerpo["concept"], "Playeras 3 x 100 · Ropa Mari · mar Col. Roma · sáb Portales")

    def test_dos_pagos_al_mismo_carton_cuentan_dos_y_el_repetido_uno(self):
        qr = self.crear_carton("Gorras", "0.01")
        for tx in ("t1", "t2", "t2"):
            registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                       "transactionId": tx, "amount": 0.01})
        self.assertEqual(cartones(self.conn)[0]["ventas_hoy"], 2)

    def test_pago_a_carton_retirado_se_guarda_marcado(self):
        qr = self.crear_carton("Gorras", "0.01")
        self.assertTrue(retirar_carton(self.conn, "Gorras"))
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": "t9", "amount": 0.01})
        fila = self.conn.execute("select retirado, origen from pagos where transaction_id='t9'").fetchone()
        self.assertEqual((fila["retirado"], fila["origen"]), (1, "carton"))

    def test_carton_arriba_del_tope_no_llama_a_pey(self):
        r = self.agente.responder("cartón Chamarras $500")
        self.assertIn("tope", r.texto)
        self.assertEqual(self.llamadas, [])

    def test_carton_no_bloquea_ni_se_cierra_y_monto_distinto_no_cuenta(self):
        qr = self.crear_carton("Gorras", "0.01")
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": "a", "amount": 0.01})
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()["estado"], "creada")
        self.assertFalse(registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                                    "transactionId": "b", "amount": 0.02}))
        self.assertEqual(cartones(self.conn)[0]["ventas_hoy"], 1)

    def test_nombre_repetido_activo_se_rechaza(self):
        self.crear_carton("Gorras", "0.01")
        r = self.agente.responder("cartón gorras $0.01")
        self.assertIn("baja cartón gorras", r.texto)
        self.assertNotIn("confirmar", r.texto)
        retirar_carton(self.conn, "Gorras")
        self.assertIn("confirmar", self.agente.responder("cartón gorras $0.01").texto)

    def test_pago_antes_de_ligar_el_qr_se_concilia_como_carton(self):
        ev = {"type": "codi.qr.payment_received", "codiQrId": "qr1",
              "transactionId": "t1", "amount": 0.01}
        self.assertFalse(registrar_pago(self.conn, ev))
        self.crear_carton("Gorras", "0.01")
        fila = self.conn.execute("select origen, carton_op, retirado from pagos where transaction_id='t1'").fetchone()
        self.assertEqual(fila["origen"], "carton")
        self.assertIsNotNone(fila["carton_op"])
        self.assertEqual(fila["retirado"], 0)
        self.assertEqual(cartones(self.conn)[0]["ventas_hoy"], 1)
        self.assertFalse(registrar_pago(self.conn, ev))  # repetido
        self.assertEqual(cartones(self.conn)[0]["ventas_hoy"], 1)

    def test_monto_distinto_no_cambia_estado_del_carton(self):
        qr = self.crear_carton("Gorras", "0.01")
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": qr,
                                   "transactionId": "b", "amount": 0.02})
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()["estado"], "creada")

    def test_mis_cartones_y_baja(self):
        self.crear_carton("Gorras", "0.01")
        self.assertIn("Gorras", self.agente.responder("mis cartones").texto)
        self.assertIn("Gorras", self.agente.responder("baja cartón Gorras").texto)
        self.assertEqual(cartones(self.conn), [])
        self.assertFalse(retirar_carton(self.conn, "Gorras"))

    def test_cobra_sigue_funcionando(self):
        r = self.agente.responder("cobra 0.01 al 5512345678")
        self.assertIn("cobrar", r.texto)

    def test_migracion_de_base_vieja(self):
        p = os.path.join(self.carpeta.name, "v.sqlite")
        v = sqlite3.connect(p)
        v.execute("create table pagos (transaction_id text primary key, tipo text not null,"
                  " amount text not null, concept text, num_ref text, date_paid integer, canal text,"
                  " puesto text, webhook_id text, created_at text not null)")
        v.commit()
        v.close()
        abrir(p)
        n = abrir(p)  # idempotente
        cols = {f["name"] for f in n.execute("pragma table_info(pagos)")}
        self.assertTrue({"origen", "carton_op", "atendio", "retirado"} <= cols)


if __name__ == "__main__":
    unittest.main()
