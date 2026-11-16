import json
import os
import re
import tempfile
import unittest

from chicharra.agente import Agente
from chicharra.libreta import corte, hoy
from chicharra.pey import Pey, PeyIncierto
from chicharra.registro import abrir, registrar_link

PUBLICA = "https://bot.example"
HOY = hoy()


class PedidoTests(unittest.TestCase):
    def setUp(self):
        self.carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(self.carpeta.cleanup)
        self.conn = abrir(os.path.join(self.carpeta.name, "r.sqlite"))
        self.llamadas = []
        self.falla_en = None
        self.pey = Pey("k", max_amount="0.01", transport=self._transport)
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", public_url=PUBLICA)
        self.pey.max_cents = self.agente.max_cents = 3  # tope_centavos limita a 0.01; se sube a mano

    def _transport(self, method, path, crudo, headers):
        self.llamadas.append((path, json.loads(crudo)))
        n = len(self.llamadas)
        if self.falla_en == n:
            raise PeyIncierto("x")
        return 200, json.dumps({"id": f"PL{n}", "url": f"https://pay.example/PL{n}"}).encode()

    def codigo(self, r):
        return re.search(r"confirmar ([0-9A-F]{6})", r.texto).group(1)

    def crear(self, texto="pedido Aceite 3 cajas: Chuy 0.01, Lupe 0.02"):
        r = self.agente.responder(texto)
        return self.agente.responder(f"confirmar {self.codigo(r)}")

    def pagar_parte(self, vecino, tid):
        link = self.conn.execute(
            "select o.payment_link_id, o.amount_cents from partes p join operaciones o on o.op_id=p.op_id"
            " where p.vecino=?", (vecino,)).fetchone()
        ev = {"type": "payment_link.status_updated", "paymentLinkId": link[0], "status": "paid",
              "transactions": [{"transactionId": tid, "paymentMethod": "CARD",
                                "amount": link[1] / 100}]}
        return registrar_link(self.conn, ev)

    def test_pedido_crea_un_link_por_vecino_con_un_solo_codigo(self):
        r = self.agente.responder("pedido Aceite 3 cajas: Chuy 0.01, Lupe 0.02")
        self.assertIn("No entra al corte de ventas", r.texto)
        self.assertEqual(self.llamadas, [])
        r = self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual([p for p, _ in self.llamadas].count("/payment-link/create"), 2)
        self.assertIn("Chuy · $0.01 · https://pay.example/PL1", r.texto)
        self.assertIn("Lupe · $0.02 · https://pay.example/PL2", r.texto)

    def test_parte_pagada_no_entra_a_ventas(self):
        self.crear()
        self.assertEqual(len(self.pagar_parte("Chuy", "t1")), 1)
        p = self.conn.execute("select origen from pagos").fetchone()
        self.assertEqual(p["origen"], "pedido")
        c = corte(self.conn, HOY)
        self.assertEqual((c["digital"], c["pedidos"]), (0, 1))
        self.assertEqual((c["por_carton"], c["por_persona"]), ({}, {}))

    def test_pedido_con_vecino_repetido_se_rechaza(self):
        r = self.agente.responder("pedido Aceite: Chuy 0.01, chuy 0.01")
        self.assertIn("repetido", r.texto)
        self.assertNotIn("confirmar", r.texto)

    def test_entradas_invalidas(self):
        for t in ("pedido Aceite: Chuy 0, Lupe 0.01", "pedido Aceite: Chuy 0.01, 0.01",
                  "pedido Aceite: " + ", ".join(f"V{i} 0.01" for i in range(11))):
            self.assertNotIn("confirmar", self.agente.responder(t).texto, t)

    def test_parte_sobre_el_tope_no_crea_nada(self):
        r = self.agente.responder("pedido Aceite: Chuy 0.01, Lupe 9")
        self.assertNotIn("confirmar", r.texto)
        self.assertEqual(self.llamadas, [])

    def test_falla_una_parte_las_anteriores_quedan_y_se_dice_cuales_faltan(self):
        self.falla_en = 2
        r = self.crear("pedido Aceite: Chuy 0.01, Lupe 0.02, Beto 0.03")
        self.assertIn("Chuy · $0.01 · https://pay.example/PL1", r.texto)
        self.assertIn("Faltan", r.texto)
        self.assertIn("Lupe", r.texto.split("Faltan")[1])
        self.assertIn("Beto", r.texto.split("Faltan")[1])
        self.assertEqual(len(self.llamadas), 2)  # no reintenta ni sigue
        self.assertEqual(self.conn.execute("select count(*) from partes").fetchone()[0], 1)

    def test_estado_y_entregado(self):
        self.assertIn("No hay pedidos", self.agente.responder("pedido").texto)
        self.crear()
        self.pagar_parte("Chuy", "t1")
        t = self.agente.responder("pedido").texto
        self.assertIn("Chuy · pagó", t)
        self.assertIn("Lupe · por cobrar", t)
        self.agente.responder("entregado chuy")
        self.assertIn("Chuy · entregado", self.agente.responder("pedido").texto)
        self.assertIn("No encontré", self.agente.responder("entregado Pepe").texto)

    def test_entregado_marca_el_pedido_mas_reciente_con_ese_vecino(self):
        self.crear()
        self.crear("pedido Frijol: Chuy 0.01")
        self.agente.responder("entregado Chuy")
        filas = self.conn.execute("select p.descripcion, e.entregado from partes e"
                                  " join pedidos p on p.id=e.pedido_id order by p.id").fetchall()
        self.assertEqual([tuple(f) for f in filas], [("Aceite 3 cajas", 0), ("Aceite 3 cajas", 0), ("Frijol", 1)])


if __name__ == "__main__":
    unittest.main()
