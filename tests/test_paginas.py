import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

from chicharra.server import Config, servir


class PaginasTest(unittest.TestCase):
    def setUp(self):
        carpeta = tempfile.mkdtemp()
        config = Config()
        config.registro_path = os.path.join(carpeta, "r.sqlite")
        config.limites_path = os.path.join(carpeta, "l.sqlite")
        config.host = "127.0.0.1"
        config.port = 0
        httpd = servir(config)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        self.base = f"http://127.0.0.1:{httpd.server_address[1]}"

    def test_guia(self):
        r = urllib.request.urlopen(self.base + "/guia")
        self.assertEqual(r.status, 200)
        self.assertEqual(r.headers["Content-Type"], "text/html; charset=utf-8")
        cuerpo = r.read().decode()
        self.assertIn("por verificar", cuerpo)
        self.assertIn("Prefiero pagar en efectivo", cuerpo)
        self.assertIn("viewport", cuerpo)

    def test_privacidad(self):
        r = urllib.request.urlopen(self.base + "/privacidad")
        self.assertEqual(r.status, 200)
        self.assertEqual(r.headers["Content-Type"], "text/html; charset=utf-8")
        cuerpo = r.read().decode()
        self.assertIn("Borrador. Lo redacta Jean antes del primer cobro real.", cuerpo)
        for titulo in ("Quién somos", "Qué datos tratamos", "Para qué", "Cuánto tiempo",
                       "Cómo pedir que se borren"):
            self.assertIn(titulo, cuerpo)

    def test_ruta_desconocida(self):
        with self.assertRaises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(self.base + "/nada")
        self.assertEqual(e.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
