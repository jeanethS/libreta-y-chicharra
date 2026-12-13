import io
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from chicharra import woo


class WooTest(unittest.TestCase):
    piezas = [{"id": "F1 morado", "nombre": "Morado", "precio_centavos": 1}]

    def setUp(self):
        self.cliente = woo.Woo("https://example.org/tienda/", "bazar", "demo")

    def test_pedido_y_pago(self):
        for ruta, estado in (("pedidos", "pendiente"), ("pagos", "pagado")):
            esperado = {"pedido_id": 3, "estado": estado}
            with patch.object(woo, "_abrir", return_value=io.BytesIO(json.dumps(esperado).encode())) as abrir:
                if ruta == "pedidos":
                    salida = self.cliente.pedido("B1", self.piezas)
                else:
                    salida = self.cliente.pagado("B1", self.piezas, "T1")
            self.assertEqual(salida, esperado)
            req = abrir.call_args.args[0]
            self.assertEqual(req.full_url, "https://example.org/tienda/wp-json/chicharra/v1/" + ruta)
            self.assertEqual(json.loads(req.data).get("transaccion"), "T1" if ruta == "pagos" else None)
            self.assertEqual(req.get_method(), "POST")
            self.assertTrue(req.get_header("Authorization").startswith("Basic "))

    def test_rechaza_http_redireccion_y_pago_sin_confirmar(self):
        with self.assertRaises(woo.WooError):
            woo.Woo("http://example.org", "bazar", "demo")
        with patch.object(woo, "_abrir", side_effect=HTTPError("", 302, "redirect", {}, None)):
            with self.assertRaises(woo.WooError):
                self.cliente.pedido("B1", self.piezas)
        for codigo in (400, 409):
            with patch.object(woo, "_abrir", side_effect=HTTPError("", codigo, "conflicto", {}, None)):
                with self.assertRaises(woo.WooError):
                    self.cliente.pedido("B1", self.piezas)
                with self.assertRaises(woo.WooError):
                    self.cliente.pagado("B1", self.piezas, "T1")
        for datos in (b"{}", b"null", b'{"pedido_id":3,"estado":"pendiente"}',
                      b'{"pedido_id":true,"estado":"pagado"}', b'{"pedido_id":0,"estado":"pagado"}'):
            with patch.object(woo, "_abrir", return_value=io.BytesIO(datos)):
                with self.assertRaises(woo.WooError):
                    self.cliente.pagado("B1", self.piezas, "T1")
