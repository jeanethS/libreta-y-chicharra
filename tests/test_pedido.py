import json
import os
import re
import tempfile
import unittest

from chicharra.agente import Agente
from chicharra.libreta import corte, hoy, texto_corte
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
        self.rechaza_en = None
        self.pey = Pey("k", max_amount="0.01", transport=self._transport)
        self.agente = Agente(self.pey, self.conn, max_amount="0.01", public_url=PUBLICA, puesto_nombre="Sol")
        self.pey.max_cents = self.agente.max_cents = 3  # tope_centavos limita a 0.01; se sube a mano

    def _transport(self, method, path, crudo, headers):
        self.llamadas.append((path, json.loads(crudo)))
        n = len(self.llamadas)
        if self.falla_en == n:
            raise PeyIncierto("x")
        if self.rechaza_en == n:
            return 400, json.dumps({"message": "no"}).encode()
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

    def test_incierto_no_invita_a_repetir_esa_parte(self):
        self.falla_en = 2
        r = self.crear("pedido Aceite: Chuy 0.01, Lupe 0.01, Beto 0.01")
        self.assertIn("Chuy · $0.01 · https://pay.example/PL1", r.texto)
        self.assertIn("Lupe: en duda, no lo vuelvas a pedir hasta revisarlo", r.texto)
        faltan = r.texto.split("Faltan")[1]
        self.assertIn("Beto", faltan)
        self.assertNotIn("Lupe", faltan)
        self.assertEqual(len(self.llamadas), 2)  # no reintenta ni sigue
        self.assertEqual(self.conn.execute("select count(*) from partes").fetchone()[0], 1)

    def test_error_de_pey_a_media_secuencia_deja_faltar_esa_parte(self):
        self.rechaza_en = 2
        r = self.crear("pedido Aceite: Chuy 0.01, Lupe 0.01, Beto 0.01")
        self.assertIn("Chuy · $0.01 · https://pay.example/PL1", r.texto)
        faltan = r.texto.split("Faltan")[1]
        self.assertIn("Lupe", faltan)
        self.assertIn("Beto", faltan)
        self.assertEqual(len(self.llamadas), 2)
        self.assertEqual(self.conn.execute("select count(*) from partes").fetchone()[0], 1)

    def test_pregon_de_parte_pagada_no_suena_a_venta(self):
        self.crear()
        self.pagar_parte("Chuy", "tx-ab12")
        t = self.conn.execute("select texto from pregones").fetchone()[0]
        self.assertEqual(t, "Pagó Chuy su parte del pedido: $0.01. Referencia AB12")

    def test_texto_del_corte_muestra_encargos(self):
        self.crear()
        self.pagar_parte("Chuy", "t1")
        t = texto_corte(corte(self.conn, HOY))
        self.assertIn("Encargos de vecinos · no son ventas: $0.01", t)

    def test_entregado_sin_pagar(self):
        self.crear()
        self.agente.responder("entregado Chuy")
        self.assertIn("Chuy · entregado, sin pagar", self.agente.responder("pedido").texto)

    def test_nombres_invalidos(self):
        for t in ("pedido Aceite: $ 0.01", "pedido Aceite: : 0.01, Lupe 0.01"):
            self.assertNotIn("confirmar", self.agente.responder(t).texto, t)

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

    def test_entregado_marca_el_pedido_mas_antiguo_sin_entregar_de_ese_vecino(self):
        self.crear()
        self.crear("pedido Frijol: Chuy 0.01")
        self.agente.responder("entregado Chuy")
        filas = self.conn.execute("select p.descripcion, e.entregado from partes e"
                                  " join pedidos p on p.id=e.pedido_id order by p.id, e.rowid").fetchall()
        self.assertEqual([tuple(f) for f in filas], [("Aceite 3 cajas", 1), ("Aceite 3 cajas", 0), ("Frijol", 0)])


    def test_si_el_primer_link_queda_en_duda_no_queda_pedido_vacio(self):
        self.falla_en = 1
        self.crear("pedido Aceite: Chuy 0.01")
        self.assertEqual(self.conn.execute("select count(*) from pedidos").fetchone()[0], 0)
        self.falla_en = None
        self.conn.execute("update operaciones set estado='fallida'")
        self.crear()
        self.assertEqual(self.conn.execute("select count(*) from pedidos").fetchone()[0], 1)

    def test_pedido_a_medias_se_completa_con_un_solo_codigo(self):
        self.rechaza_en = 2
        r = self.crear("pedido Aceite: Chuy 0.01, Lupe 0.01, Beto 0.01")
        self.assertIn("pedido completar", r.texto)
        self.assertIn("Faltan: Lupe, Beto", self.agente.responder("pedido").texto)
        self.rechaza_en = None
        r = self.agente.responder("pedido completar")
        self.assertIn("Lupe", r.texto)
        self.assertIn("Beto", r.texto)
        self.assertNotIn("Chuy", r.texto)
        self.assertEqual(len(self.llamadas), 2)  # el borrador no llama a pey
        r = self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertIn("Lupe · $0.01 · ", r.texto)
        self.assertIn("Beto · $0.01 · ", r.texto)
        self.assertEqual(self.conn.execute("select count(*) from pedidos").fetchone()[0], 1)
        self.assertEqual(self.conn.execute("select count(*) from partes").fetchone()[0], 3)
        self.assertNotIn("Faltan", self.agente.responder("pedido").texto)
        self.assertIn("No hay nada", self.agente.responder("pedido completar").texto)

    def test_completar_con_primer_link_fallido_conserva_el_pedido(self):
        self.rechaza_en = 1
        r = self.crear("pedido Aceite: Chuy 0.01, Lupe 0.01")
        self.assertIn("pedido completar", r.texto)
        self.assertEqual(self.conn.execute("select count(*) from partes").fetchone()[0], 0)
        self.conn.execute("update operaciones set estado='fallida'")
        self.rechaza_en = None
        r = self.agente.responder("pedido completar")
        r = self.agente.responder(f"confirmar {self.codigo(r)}")
        self.assertIn("Chuy · $0.01 · ", r.texto)
        self.assertEqual(self.conn.execute("select count(*) from pedidos").fetchone()[0], 1)
        self.assertEqual(self.conn.execute("select count(*) from partes").fetchone()[0], 2)

    def test_duda_no_entra_en_faltan(self):
        self.falla_en = 2
        self.crear("pedido Aceite: Chuy 0.01, Lupe 0.01, Beto 0.01")
        faltan = self.agente.responder("pedido").texto.split("Faltan")[1]
        self.assertIn("Beto", faltan)
        self.assertNotIn("Lupe", faltan)


if __name__ == "__main__":
    unittest.main()
