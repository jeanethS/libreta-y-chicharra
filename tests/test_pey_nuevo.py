import json
import unittest

from chicharra.pey import Pey, PeyError


class Base(unittest.TestCase):
    def setUp(self):
        self.llamadas = []
        self.rutas = []
        self.metodos = []
        self.paginas = []
        self.pey = Pey("key-de-prueba", max_amount="0.01", transport=self._transport)

    def _transport(self, method, path, crudo, headers):
        self.metodos.append(method)
        self.rutas.append(path)
        self.llamadas.append((path, json.loads(crudo) if crudo else None))
        if path == "/payment-link/create":
            return 200, json.dumps({"id": "pl1", "url": "https://pay/pl1"}).encode()
        if path == "/bank-account":
            return 201, json.dumps({"id": "ba1", "codiStatus": "PENDING"}).encode()
        if path.startswith("/transaction/codi/qr/"):
            return 200, json.dumps(self.paginas.pop(0)).encode()
        return 404, b"{}"


class TestLink(Base):
    def test_link_manda_campos_y_respeta_tope(self):
        r = self.pey.link(amount="0.01", referencia="op1", success_url="https://x/gracias", back_url="https://x/gracias")
        self.assertEqual(r, {"id": "pl1", "url": "https://pay/pl1"})
        path, cuerpo = self.llamadas[-1]
        self.assertEqual(path, "/payment-link/create")
        self.assertEqual(cuerpo, {"amount": 0.01, "successUrl": "https://x/gracias",
                                  "backUrl": "https://x/gracias", "clientReferenceId": "op1"})
        self.assertNotIn("hasTip", cuerpo)
        with self.assertRaises(PeyError):
            self.pey.link(amount="0.02", referencia="op2", success_url="https://x", back_url="https://x")

    def test_link_con_metadata(self):
        self.pey.link(amount="0.01", referencia="op1", success_url="https://x", back_url="https://x",
                      metadata={"k": "v"})
        self.assertEqual(self.llamadas[-1][1]["metadata"], {"k": "v"})

    def test_link_rechaza_url_sin_https(self):
        with self.assertRaises(PeyError):
            self.pey.link(amount="0.01", referencia="op1", success_url="http://x", back_url="https://x")
        with self.assertRaises(PeyError):
            self.pey.link(amount="0.01", referencia="op1", success_url="https://x", back_url="http://x")
        self.assertEqual(self.llamadas, [])

    def test_link_rechaza_monto_cero_negativo_o_malformado(self):
        for amount in (0, "-0.01", "basura"):
            with self.subTest(amount=amount), self.assertRaises(PeyError):
                self.pey.link(amount=amount, referencia="op1", success_url="https://x", back_url="https://x")
        self.assertEqual(self.llamadas, [])


class TestPagosQr(Base):
    def test_pagos_qr_sigue_next_token(self):
        self.paginas = [{"data": [{"id": "a"}], "nextToken": "t"}, {"data": [{"id": "b"}]}]
        self.assertEqual([p["id"] for p in self.pey.pagos_qr("IDC1")], ["a", "b"])
        self.assertEqual(self.rutas, ["/transaction/codi/qr/IDC1", "/transaction/codi/qr/IDC1?nextToken=t"])
        self.assertEqual(self.metodos, ["GET", "GET"])
        self.assertEqual([c[1] for c in self.llamadas], [None, None])


class TestAltaCuenta(Base):
    def test_alta_cuenta_manda_campos(self):
        r = self.pey.alta_cuenta(alias="a", name="n", clabe="123456789012345678", entity="PERSON")
        self.assertEqual(r["codiStatus"], "PENDING")
        self.assertEqual(self.llamadas[-1], ("/bank-account", {
            "alias": "a", "name": "n", "clabe": "123456789012345678", "entity": "PERSON"}))

    def test_alta_cuenta_valida_clabe_de_18_digitos(self):
        for clabe in ("123", "12345678901234567x", "1234567890123456789"):
            with self.assertRaises(PeyError):
                self.pey.alta_cuenta(alias="a", name="n", clabe=clabe, entity="PERSON")

    def test_alta_cuenta_valida_entity(self):
        with self.assertRaises(PeyError):
            self.pey.alta_cuenta(alias="a", name="n", clabe="123456789012345678", entity="OTRO")
        self.assertEqual(self.llamadas, [])


if __name__ == "__main__":
    unittest.main()
