import json
import unittest
from unittest.mock import patch

from infra import test_bazar
from lambdas import bazar as b, flujo


@test_bazar.mock_aws
class Flujo(unittest.TestCase):
    setUp = test_bazar.Bazar.setUp

    def preparar(self):
        self.cfg = dict(titular="a", negocio="n", comercio="Prueba", cuenta="cuenta",
                        habilitar_qr=True, pey_key="demo", woo_url="https://example.org",
                        woo_usuario="u", woo_clave="c")
        for name in ("avisar", "Woo", "Pey"):
            mock = patch("lambdas.flujo."+name)
            setattr(self, name, mock.start())
            self.addCleanup(mock.stop)
        self.Woo.return_value.pedido.return_value = {"pedido_id":1, "estado":"pendiente"}
        self.Woo.return_value.pagado.return_value = {"pedido_id":1, "estado":"pagado"}
        self.Pey.return_value.qr.return_value = {"id":"qr", "qrString":"contenido"}
        self.i = 0

    def mandar(self, texto, **pago):
        self.i += 1
        self.event = dict(Records=[dict(body=json.dumps(dict(id=str(self.i), vinculo=flujo.identidad(self.cfg), **(
            dict(origen="pey", firmado=int(flujo.time.time()), type="codi.qr.payment_received", codiQrId="qr", **pago)
            if pago else dict(origen="whatsapp", texto=texto)))))])
        with patch.object(b, "config", return_value=self.cfg):
            b.procesar(self.event, None)
        return self.avisar.call_args.args[1]

    def cerrar(self):
        self.preparar()
        publicar = self.mandar("catálogo\nF1 morado $0.01").splitlines()[-1]
        self.assertIn("Publicado", self.mandar(publicar))
        confirmar = self.mandar("apartados\nF1 morado $0.01: Ana > Laura").splitlines()[-1]
        cerrar = self.mandar(confirmar).splitlines()[-1]
        return self.mandar(cerrar).splitlines()[-1]

    def test_venta(self):
        autorizar = self.cerrar()
        self.mandar("autorizar 00000000")
        self.Pey.return_value.qr.assert_not_called()
        self.mandar(autorizar)
        self.mandar(autorizar)
        self.Pey.return_value.qr.assert_called_once()
        self.mandar("", transactionId="otro", centavos=2)
        self.Woo.return_value.pagado.assert_not_called()
        self.mandar("", transactionId="t", centavos=1)
        self.mandar("", transactionId="t", centavos=1)
        self.Woo.return_value.pagado.assert_called_once()
        self.assertIn("vendida", b.catalogo({}, None)["body"])

    def test_incierta(self):
        autorizar = self.cerrar()
        self.Pey.return_value.qr.side_effect = TimeoutError()
        self.assertIn("incierta", self.mandar(autorizar))
        self.mandar(autorizar)
        self.Pey.return_value.qr.assert_called_once()

    def test_woo_reintenta_solo_pago(self):
        autorizar = self.cerrar()
        self.mandar(autorizar)
        woo = self.Woo.return_value
        woo.pagado.side_effect = [TimeoutError(), {"pedido_id":1, "estado":"pagado"}]
        with self.assertRaises(TimeoutError):
            self.mandar("", transactionId="t", centavos=1)
        with patch.object(b, "config", return_value=self.cfg):
            b.procesar(self.event, None)
            b.procesar(self.event, None)
        self.assertEqual(woo.pagado.call_count, 2)
        self.Pey.return_value.qr.assert_called_once()
        self.assertEqual(woo.pagado.call_args_list[0], woo.pagado.call_args_list[1])

    def test_tope_y_vencimiento(self):
        autorizar = self.cerrar()
        self.cfg["PEY_MAX_AMOUNT"] = "2"
        self.mandar(autorizar)
        self.cfg["PEY_MAX_AMOUNT"] = "0.01"
        with patch("time.time", return_value=flujo.time.time()+121):
            self.mandar(autorizar)
        self.Pey.return_value.qr.assert_not_called()


    def test_aviso(self):
        with patch.object(flujo.whatsapp, "_abrir") as abrir:
            abrir.return_value.__enter__.return_value.read.return_value = b'{}'
            flujo.avisar(dict(titular="a", negocio="n", wa_token="demo"), "hola")
            req = abrir.call_args.args[0]
            self.assertEqual(json.loads(req.data)["to"], "a")
            self.assertEqual(req.get_header("Authorization"), "Bearer demo")

    def test_pago_tardio(self):
        autorizar = self.cerrar()
        self.mandar(autorizar)
        with patch("time.time", return_value=flujo.time.time()+601):
            self.mandar("", transactionId="t", centavos=1)
        self.Woo.return_value.pagado.assert_not_called()
