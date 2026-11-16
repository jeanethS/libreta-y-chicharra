import os
import re
import tempfile
import unittest

from chicharra import etiquetas
from chicharra.agente import Agente
from chicharra.libreta import atendiendo
from chicharra.registro import abrir, registrar_link, registrar_pago
from tests.test_cobro import TEL, Base
from tests.test_link import PUBLICA, Base as BaseLink


class ModuloTests(unittest.TestCase):
    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.conn = abrir(os.path.join(carpeta.name, "r.sqlite"))

    def test_crear_recorta_y_no_duplica_sin_importar_mayusculas(self):
        self.assertEqual(etiquetas.crear(self.conn, "venta", "  Playeras  "), "Playeras")
        self.assertEqual(etiquetas.crear(self.conn, "venta", "PLAYERAS"), "Playeras")
        self.assertEqual(etiquetas.crear(self.conn, "venta", "Ñoño"), "Ñoño")
        self.assertEqual(etiquetas.crear(self.conn, "venta", "ñOÑO"), "Ñoño")
        self.assertEqual(etiquetas.listar(self.conn), {"persona": [], "venta": ["Playeras", "Ñoño"]})

    def test_mismo_nombre_en_las_dos_clases(self):
        etiquetas.crear(self.conn, "persona", "Mari")
        etiquetas.crear(self.conn, "venta", "mari")
        self.assertEqual(etiquetas.listar(self.conn), {"persona": ["Mari"], "venta": ["mari"]})
        self.assertTrue(etiquetas.existe(self.conn, "persona", "MARI"))

    def test_nombres_y_clases_invalidos(self):
        for malo in ("", "   ", "123", "  45 6 ", "x" * 31, None):
            with self.assertRaises(ValueError, msg=repr(malo)):
                etiquetas.crear(self.conn, "venta", malo)
        with self.assertRaises(ValueError):
            etiquetas.crear(self.conn, "otra", "Playeras")
        self.assertEqual(etiquetas.crear(self.conn, "venta", "x" * 30), "x" * 30)
        self.assertEqual(etiquetas.crear(self.conn, "venta", "Talla 2"), "Talla 2")

    def test_baja_esconde_y_crear_otra_vez_reactiva(self):
        etiquetas.crear(self.conn, "venta", "Gorras")
        self.assertTrue(etiquetas.baja(self.conn, "venta", "gorras"))
        self.assertFalse(etiquetas.baja(self.conn, "venta", "gorras"))
        self.assertFalse(etiquetas.existe(self.conn, "venta", "Gorras"))
        self.assertEqual(etiquetas.listar(self.conn)["venta"], [])
        self.assertTrue(etiquetas.dada_de_baja(self.conn, "venta", "GORRAS"))
        self.assertEqual(etiquetas.crear(self.conn, "venta", "GORRAS"), "Gorras")
        self.assertEqual(etiquetas.listar(self.conn)["venta"], ["Gorras"])
        self.assertFalse(etiquetas.dada_de_baja(self.conn, "venta", "Gorras"))

    def test_baja_de_lo_que_no_existe(self):
        self.assertFalse(etiquetas.baja(self.conn, "venta", "Nada"))
        self.assertFalse(etiquetas.baja(self.conn, "venta", ""))
        self.assertFalse(etiquetas.baja(self.conn, "otra", "Nada"))

    def test_abrir_dos_veces_no_rompe(self):
        etiquetas.crear(self.conn, "venta", "Playeras")
        ruta = self.conn.execute("pragma database_list").fetchone()[2]
        self.assertEqual(etiquetas.listar(abrir(ruta))["venta"], ["Playeras"])


class ComandosTests(Base):
    def setUp(self):
        super().setUp()
        self.a = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj)

    def test_atiende_crea_la_etiqueta_de_persona_y_guarda_historial(self):
        self.assertIn("Toño", self.a.responder("atiende Toño").texto)
        self.assertIn("Toño", self.a.responder("atiende toño").texto)
        self.assertEqual(etiquetas.listar(self.conn)["persona"], ["Toño"])
        self.assertEqual(atendiendo(self.conn), "Toño")
        self.assertEqual(self.conn.execute("select count(*) from atenciones").fetchone()[0], 2)

    def test_atiende_con_nombre_invalido(self):
        r = self.a.responder("atiende 123")
        self.assertIn("nombre", r.texto)
        self.assertIsNone(atendiendo(self.conn))

    def test_etiqueta_listar_y_baja(self):
        self.a.responder("atiende Mari")
        self.assertIn("Playeras", self.a.responder("etiqueta Playeras").texto)
        texto = self.a.responder("etiquetas").texto
        self.assertIn("Mari", texto)
        self.assertIn("Playeras", texto)
        self.assertIn("baja", self.a.responder("baja etiqueta playeras").texto)
        self.assertNotIn("Playeras", self.a.responder("etiquetas").texto)
        self.assertIn("No encontré", self.a.responder("baja etiqueta playeras").texto)
        self.assertIn("nombre", self.a.responder("etiqueta 99").texto)

    def test_baja_persona_que_atiende_la_quita_de_atiende(self):
        self.a.responder("atiende Mari")
        self.a.responder("baja persona mari")
        self.assertIsNone(atendiendo(self.conn))
        self.assertEqual(etiquetas.listar(self.conn)["persona"], [])
        # un pago que llega después ya no se le apunta a Mari
        self.a.responder("atiende Toño")
        self.a.responder("baja persona Toño")
        from chicharra.registro import _insertar_pago
        _insertar_pago(self.conn, "tz", "codi.pn.payment_received", "0.01", None, None, None,
                       None, None, None)
        self.assertIsNone(self.conn.execute("select atendio from pagos").fetchone()[0])

    def test_baja_persona_que_no_atiende_no_toca_atiende(self):
        self.a.responder("atiende Toño")
        self.a.responder("atiende Mari")
        self.a.responder("baja persona Toño")
        self.assertEqual(atendiendo(self.conn), "Mari")

    def test_comandos_viejos_siguen_igual(self):
        self.assertIn("No encontré un cartón", self.a.responder("baja cartón Gorras").texto)
        self.assertIn("etiquetas", self.a.responder("ayuda").texto)


class CobroConEtiquetaTests(Base):
    def setUp(self):
        super().setUp()
        self.a = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj)

    def test_push_con_etiqueta_nueva_de_punta_a_punta(self):
        r = self.a.responder(f"cobra 0.01 al {TEL} #Playeras")
        self.assertIn("etiqueta Playeras", r.texto)
        self.assertEqual(etiquetas.listar(self.conn)["venta"], ["Playeras"])
        self.a.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.op()["etiqueta"], "Playeras")
        self.assertTrue(registrar_pago(self.conn, {"type": "codi.pn.payment_received", "amount": 0.01,
                                                    "transactionId": "tx1"}))
        self.assertEqual(self.conn.execute("select etiqueta from pagos").fetchone()[0], "Playeras")

    def test_canasta_con_etiqueta_existente_usa_el_nombre_guardado(self):
        etiquetas.crear(self.conn, "venta", "Playeras")
        r = self.a.responder("cobra 0.01 #playeras")
        self.assertIn("etiqueta Playeras", r.texto)
        self.a.responder(f"confirmar {self.codigo(r)}")
        self.assertEqual(self.llamadas[0][0], "/codi/qr")
        registrar_pago(self.conn, {"type": "codi.qr.payment_received", "codiQrId": "qr1",
                                   "transactionId": "t1", "amount": 0.01})
        self.assertEqual(self.conn.execute("select etiqueta from pagos").fetchone()[0], "Playeras")
        self.assertEqual(etiquetas.listar(self.conn)["venta"], ["Playeras"])

    def test_etiqueta_dada_de_baja_no_se_usa_ni_se_reactiva(self):
        etiquetas.crear(self.conn, "venta", "Gorras")
        etiquetas.baja(self.conn, "venta", "Gorras")
        r = self.a.responder(f"cobra 0.01 al {TEL} #Gorras")
        self.assertNotIn("confirmar", r.texto)
        self.assertIn("baja", r.texto)
        self.assertTrue(etiquetas.dada_de_baja(self.conn, "venta", "Gorras"))

    def test_etiqueta_invalida_no_arma_borrador(self):
        r = self.a.responder("cobra 0.01 #123")
        self.assertNotIn("confirmar", r.texto)
        self.assertEqual(etiquetas.listar(self.conn)["venta"], [])

    def test_sin_etiqueta_el_pago_queda_sin_etiqueta(self):
        r = self.a.responder(f"cobra 0.01 al {TEL}")
        self.assertNotIn("etiqueta", r.texto)
        self.a.responder(f"confirmar {self.codigo(r)}")
        registrar_pago(self.conn, {"type": "codi.pn.payment_received", "amount": 0.01, "transactionId": "tx1"})
        self.assertIsNone(self.conn.execute("select etiqueta from pagos").fetchone()[0])

    def test_qr_y_carton_no_llevan_gato(self):
        r = self.a.responder("qr #Playeras")
        self.assertNotIn("confirmar", r.texto)
        self.assertIn("cobra y link", r.texto)
        self.assertEqual(etiquetas.listar(self.conn)["venta"], [])


class LinkConEtiquetaTests(BaseLink):
    def test_link_con_etiqueta(self):
        r = self.agente.responder("link 0.01 #Playeras")
        self.assertIn("etiqueta Playeras", r.texto)
        c = re.search(r"confirmar ([0-9A-F]{6})", r.texto).group(1)
        self.assertIn("https://pay.example/PL1", self.agente.responder(f"confirmar {c}").texto)
        registrar_link(self.conn, self.evento("PL1"))
        p = self.conn.execute("select origen, etiqueta from pagos").fetchone()
        self.assertEqual((p["origen"], p["etiqueta"]), ("link", "Playeras"))

    def test_pedido_no_lleva_etiqueta(self):
        self.assertEqual(PUBLICA, self.agente.public_url)
        r = self.agente.responder("pedido tamales: Ana 0.01 #Playeras")
        self.assertNotIn("etiqueta Playeras", r.texto)


if __name__ == "__main__":
    unittest.main()
