import json
import os
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

from chicharra import etiquetas
from chicharra.agente import Agente
from chicharra.libreta import atendiendo, corte, hoy, texto_corte
from chicharra.registro import _insertar_pago, abrir, registrar_link, registrar_pago
from chicharra.server import Config, servir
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
        otra = abrir(ruta)
        self.addCleanup(otra.close)
        self.assertEqual(etiquetas.listar(otra)["venta"], ["Playeras"])


class ComandosTests(Base):
    def setUp(self):
        super().setUp()
        self.a = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj, puesto_nombre="Sol")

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
        self.a = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj, puesto_nombre="Sol")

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


class CorteTests(Base):
    def setUp(self):
        super().setUp()
        self.a = Agente(self.pey, self.conn, max_amount="0.01", reloj=self.reloj, puesto_nombre="Sol")

    def test_cobro_con_etiqueta_llega_al_corte(self):
        r = self.a.responder(f"cobra 0.01 al {TEL} #Playeras")
        self.a.responder(f"confirmar {self.codigo(r)}")
        registrar_pago(self.conn, {"type": "codi.pn.payment_received", "amount": 0.01, "transactionId": "tx1"})
        c = corte(self.conn, hoy())
        self.assertEqual(c["por_etiqueta"], {"Playeras": (1, 1)})
        self.assertEqual(c["digital"], 1)
        texto = texto_corte(c)
        self.assertIn("Por etiqueta de venta", texto)
        self.assertIn("- Playeras · 1: $0.01", texto)

    def test_pedido_retirado_y_sin_etiqueta_no_entran(self):
        def pago(tx, origen, retirado, etiqueta):
            _insertar_pago(self.conn, tx, "codi.pn.payment_received", "0.50", None, None, None, None, None,
                           None, extra={"origen": origen, "carton_op": None, "retirado": retirado})
            self.conn.execute("update pagos set etiqueta=? where transaction_id=?", (etiqueta, tx))
        pago("a", "link", 0, "Gorras")
        pago("b", "pedido", 0, "Gorras")
        pago("c", "link", 1, "Gorras")
        pago("d", "link", 0, None)
        c = corte(self.conn, hoy())
        self.assertEqual(c["por_etiqueta"], {"Gorras": (1, 50)})
        self.assertEqual((c["digital"], c["pedidos"], c["retirados"]), (100, 50, 1))

    def test_corte_sin_etiquetas(self):
        c = corte(self.conn, hoy())
        self.assertEqual(c["por_etiqueta"], {})
        self.assertIn("Sin ventas con etiqueta todavía.", texto_corte(c))


class HttpTests(unittest.TestCase):
    def levantar(self, token):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        config = Config()
        config.pey_api_key = ""
        config.owner_whatsapp = ""
        config.mensaje_token = token
        config.registro_path = os.path.join(carpeta.name, "r.sqlite")
        config.limites_path = os.path.join(carpeta.name, "l.sqlite")
        config.host, config.port = "127.0.0.1", 0
        httpd = servir(config)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        self.base = f"http://127.0.0.1:{httpd.server_address[1]}"
        self.conn = abrir(config.registro_path)
        self.addCleanup(self.conn.close)

    def pedir(self, metodo, ruta, cuerpo=None, token="tok"):
        h = {"Content-Type": "application/json"}
        if token:
            h["Authorization"] = f"Bearer {token}"
        datos = None if cuerpo is None else json.dumps(cuerpo).encode()
        try:
            r = urllib.request.urlopen(urllib.request.Request(self.base + ruta, data=datos, headers=h,
                                                              method=metodo))
            return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            with e:
                return e.code, json.load(e)

    def test_sin_token_configurado_no_existe(self):
        self.levantar("")
        for metodo, cuerpo in (("GET", None), ("POST", {"clase": "venta", "nombre": "X"}), ("DELETE", None)):
            self.assertEqual(self.pedir(metodo, "/etiquetas?clase=venta&nombre=X", cuerpo)[0], 404)

    def test_token_equivocado_401(self):
        self.levantar("tok")
        for metodo, cuerpo in (("GET", None), ("POST", {"clase": "venta", "nombre": "X"}), ("DELETE", None)):
            self.assertEqual(self.pedir(metodo, "/etiquetas?clase=venta&nombre=X", cuerpo, "otro")[0], 401)
            self.assertEqual(self.pedir(metodo, "/etiquetas?clase=venta&nombre=X", cuerpo, None)[0], 401)
        self.assertEqual(etiquetas.listar(self.conn)["venta"], [])

    def test_crear_listar_y_dar_de_baja(self):
        self.levantar("tok")
        self.assertEqual(self.pedir("GET", "/etiquetas"), (200, {"persona": [], "venta": []}))
        self.assertEqual(self.pedir("POST", "/etiquetas", {"clase": "venta", "nombre": " Playeras "}),
                         (201, {"clase": "venta", "nombre": "Playeras"}))
        self.assertEqual(self.pedir("POST", "/etiquetas", {"clase": "persona", "nombre": "Toño"})[0], 201)
        self.assertEqual(self.pedir("GET", "/etiquetas"), (200, {"persona": ["Toño"], "venta": ["Playeras"]}))
        self.assertEqual(self.pedir("DELETE", "/etiquetas?clase=venta&nombre=playeras")[0], 200)
        self.assertEqual(self.pedir("DELETE", "/etiquetas?clase=venta&nombre=playeras")[0], 404)
        self.assertEqual(self.pedir("GET", "/etiquetas")[1]["venta"], [])

    def test_post_valida(self):
        self.levantar("tok")
        for cuerpo in ({"clase": "venta", "nombre": "123"}, {"clase": "otra", "nombre": "X"},
                       {"clase": "venta"}, ["venta"], "x"):
            status, r = self.pedir("POST", "/etiquetas", cuerpo)
            self.assertEqual(status, 400, cuerpo)
            self.assertIn("error", r)
        req = urllib.request.Request(self.base + "/etiquetas", data=b"{no", method="POST",
                                     headers={"Authorization": "Bearer tok"})
        with self.assertRaises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(req)
        e.exception.close()
        self.assertEqual(e.exception.code, 400)
        self.assertEqual(etiquetas.listar(self.conn), {"persona": [], "venta": []})


if __name__ == "__main__":
    unittest.main()
