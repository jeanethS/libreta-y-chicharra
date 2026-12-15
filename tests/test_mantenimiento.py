import importlib
import importlib.util
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from chicharra.registro import abrir, crear_operacion, marcar_operacion
from chicharra.pey import PeyError


class MantenimientoTests(unittest.TestCase):
    def setUp(self):
        self.conn = abrir(":memory:")
        self.addCleanup(self.conn.close)
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.destino = Path(self.tmp.name) / "respaldos"

    def modulo(self):
        self.assertIsNotNone(importlib.util.find_spec("chicharra.mantenimiento"))
        return importlib.import_module("chicharra.mantenimiento")

    def test_respaldo_se_restaura_y_es_privado(self):
        m = self.modulo()
        self.conn.execute("insert into efectivo(cents,created_at) values(10,'2026-11-16T12:00:00+00:00')")
        self.conn.commit()
        ruta = m.respaldar(self.conn, self.destino)
        with sqlite3.connect(ruta) as copia:
            self.assertEqual(copia.execute("select cents from efectivo").fetchone()[0], 10)
        self.assertEqual(os.stat(ruta).st_mode & 0o777, 0o600)
        self.assertEqual(os.stat(self.destino).st_mode & 0o777, 0o700)

    def test_rotar_solo_copias_propias_tras_respaldo(self):
        m = self.modulo()
        self.destino.mkdir()
        vieja = self.destino / "registro-2020-01-01.sqlite"
        otra = self.destino / "registro-manual.sqlite"
        vieja.touch()
        otra.touch()
        with patch.dict(os.environ, ROTAR_RESPALDOS="0"):
            m.respaldar(self.conn, self.destino)
        self.assertTrue(vieja.exists())
        with patch.dict(os.environ, ROTAR_RESPALDOS="1"):
            actual = m.respaldar(self.conn, self.destino)
        self.assertFalse(vieja.exists())
        self.assertTrue(otra.exists())
        self.assertTrue(actual.exists())

    def test_paso_hace_una_peticion_y_reanuda_pagina_sin_duplicar(self):
        m = self.modulo()
        op = crear_operacion(self.conn, "local", "local", "carton", 1, "Gorras")
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id="q1", carton=("Gorras", 1))
        llamadas = []

        class Pey:
            def pagina_qr(self, qr, token=None):
                llamadas.append((qr, token))
                return {"data": [None, [], {"id": "t1", "status": "PAID", "amount": 0.01}],
                        "nextToken": "pagina2" if token is None else None}

        m.paso(self.conn, Pey(), self.destino)
        self.assertEqual(llamadas, [("q1", None)])
        m.paso(self.conn, Pey(), self.destino)
        self.assertEqual(llamadas, [("q1", None), ("q1", "pagina2")])
        self.assertEqual(self.conn.execute("select count(*) from pagos").fetchone()[0], 1)
        pregones = self.conn.execute("select texto from pregones").fetchall()
        self.assertEqual(len(pregones), 1)
        self.assertIn("recuperado", pregones[0][0].lower())
        self.assertEqual(len(list(self.destino.glob("*.sqlite"))), 1)

    def test_cursor_vencido_se_reinicia_y_canastas_pagadas_no_gastan_consultas(self):
        m = self.modulo()
        op = crear_operacion(self.conn, "local", "local", "carton", 1, "Gorras")
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id="q1", carton=("Gorras", 1))
        otro = crear_operacion(self.conn, "local", "local", "qr", 1, "Canasta")
        marcar_operacion(self.conn, otro["op_id"], "pagado", qr_id="q2")
        self.conn.execute("insert into ajustes values (?, 'vencido')", ("mantenimiento.qr." + op["op_id"],))
        self.conn.commit()
        llamadas = []

        class Pey:
            def pagina_qr(self, qr, token=None):
                llamadas.append((qr, token))
                if token:
                    raise PeyError(400, "cursor vencido")
                return {"data": []}

        with self.assertLogs("chicharra", "WARNING"):
            m.paso(self.conn, Pey(), self.destino)
        m.paso(self.conn, Pey(), self.destino)
        self.assertEqual(llamadas, [("q1", "vencido"), ("q1", None)])

    def test_link_perdido_se_recupera_y_no_se_vuelve_a_consultar(self):
        m = self.modulo()
        op = crear_operacion(self.conn, "local", "local", "link", 1, "Venta", origen="link")
        marcar_operacion(self.conn, op["op_id"], "creada", link_id="pl1")
        llamadas = []

        class Pey:
            def consultar_link(self, link):
                llamadas.append(link)
                return {"status": "paid", "transactions": [{"transactionId": "t1", "amount": 0.01}]}

        m.paso(self.conn, Pey(), self.destino)
        m.paso(self.conn, Pey(), self.destino)
        self.assertEqual(llamadas, ["pl1"])
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "pagado")

    def test_error_de_pey_no_impide_el_respaldo(self):
        m = self.modulo()
        op = crear_operacion(self.conn, "local", "local", "carton", 1, "Gorras")
        marcar_operacion(self.conn, op["op_id"], "creada", qr_id="q1", carton=("Gorras", 1))

        class Pey:
            def pagina_qr(self, qr, token=None):
                raise TimeoutError("no hay red")

        with self.assertLogs("chicharra", "WARNING"):
            m.paso(self.conn, Pey(), self.destino)
        self.assertEqual(len(list(self.destino.glob("*.sqlite"))), 1)


if __name__ == "__main__":
    unittest.main()
