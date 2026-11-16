import json
import unittest

from chicharra.pey import Pey, PeyError


class ConsultaTests(unittest.TestCase):
    def test_limite_habla_del_tope_permitido(self):
        with self.assertRaises(PeyError) as error:
            Pey("prueba").qr(amount="0.02", concept="Puesto")
        self.assertNotIn("prueba", error.exception.message)

    def test_consultas_son_get_codifican_ids_y_no_reintentan(self):
        llamadas = []

        def transport(metodo, ruta, cuerpo, headers):
            llamadas.append((metodo, ruta, cuerpo))
            return 200, json.dumps({"data": [], "status": "PENDING"}).encode()

        pey = Pey("prueba", transport=transport)
        for metodo in ("pagina_qr", "consultar_link", "consultar_transaccion"):
            self.assertTrue(callable(getattr(pey, metodo, None)), metodo)
        pey.pagina_qr("q/1", "p=2")
        pey.consultar_link("l/1")
        pey.consultar_transaccion("t/1")
        self.assertEqual(llamadas, [
            ("GET", "/transaction/codi/qr/q%2F1?nextToken=p%3D2", None),
            ("GET", "/payment-link/l%2F1", None),
            ("GET", "/transaction/t%2F1", None)])
