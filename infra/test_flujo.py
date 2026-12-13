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
        self.confirmar = confirmar.split()[-1]
        cerrar = self.mandar(confirmar).splitlines()[-1]
        self.ref = cerrar.split()[-1]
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

    def test_borrador_y_foto(self):
        self.preparar()
        foto = "https://example.org/wp-content/uploads/2026/12/aretes.jpg"
        anterior = self.mandar("catálogo\nF1 aretes $5 "+foto).splitlines()[-1]
        vigente = self.mandar("precio F1 aretes $4.50").splitlines()[-1]
        self.mandar(anterior)
        self.assertNotIn("aretes", b.catalogo({}, None)["body"])
        self.mandar(vigente)
        pieza = next(p for p in json.loads(b.catalogo({}, None)["body"])["piezas"] if p["id"] != "P1")
        self.assertEqual((pieza["nombre"], pieza["precio_centavos"], pieza["imagen_url"]),
                         ("F1 aretes", 450, foto))
        self.assertIn("F1 aretes", self.mandar("qué queda"))
        self.mandar("oculta F1 aretes")
        self.assertNotIn("aretes", b.catalogo({}, None)["body"])

    def test_entrega_y_cierre(self):
        self.preparar()
        publicar = self.mandar("catálogo\nF1 collar $5\nF2 tela $1").splitlines()[-1]
        self.mandar(publicar)
        confirmar = self.mandar("apartados\nF1 collar $5: Ana").splitlines()[-1]
        ref = self.mandar(confirmar).split()[-1]
        self.mandar("cierra la venta")
        self.mandar(f"entrega {ref} 2026-12-19 Plaza Norte")
        self.assertIn("Ana", self.mandar("entregas 2026-12-19 Plaza Norte"))
        self.assertNotIn("Ana", self.mandar("entregas 2026-12-19 Sur"))
        piezas = json.loads(b.catalogo({}, None)["body"])["piezas"]
        self.assertEqual([p["estado"] for p in piezas], ["apartada"])
        self.assertNotIn("Ana", str(piezas))
        self.assertNotIn("Plaza", str(piezas))

    def test_url_rechazada(self):
        self.preparar()
        for url in ("http://example.org/a.jpg", "https://example.org.evil/a.jpg",
                    "https://example.org/wp-content/uploads/../a.jpg", "https://example.org/a.jpg?privado"):
            self.assertNotIn("publicar ", self.mandar("catálogo\nF1 aretes $5 "+url))

    def test_precio_fuera_de_woo(self):
        self.preparar()
        self.assertNotIn("publicar ", self.mandar("catálogo\nF1 aretes $5\nF1 aretes $5"))
        self.assertNotIn("publicar ", self.mandar("catálogo\nF1 aretes $1000001"))

    def test_lista_de_fotos(self):
        self.preparar()
        self.cfg["catalogo_url"] = "https://example.org/bazar/"
        urls = ["https://example.org/wp-content/uploads/"+n+".png" for n in ("a","b")]
        self.mandar("catálogo\nF1 aretes $5\nF2 collar $8")
        publicar = self.mandar(f"fotos\nF2 {urls[1]}\nF1 {urls[0]}").splitlines()[-1]
        self.assertIn(self.cfg["catalogo_url"], self.mandar(publicar))
        self.assertEqual([p["imagen_url"] for p in json.loads(b.catalogo({}, None)["body"])["piezas"]
                          if p["id"] != "P1"], urls)

    def test_codigo_ajeno_o_de_otra_accion(self):
        autorizar = self.cerrar()
        self.mandar("confirmar "+autorizar.split()[-1])
        cfg = self.cfg
        self.cfg = dict(cfg, cuenta="otra")
        self.mandar(autorizar)
        self.cfg = cfg
        self.Pey.return_value.qr.assert_not_called()

    def test_codigo_reemplazado(self):
        viejo = self.cerrar()
        nuevo = self.mandar("cerrar "+self.ref).splitlines()[-1]
        self.mandar(viejo)
        self.Pey.return_value.qr.assert_not_called()
        self.mandar(nuevo)
        self.Pey.return_value.qr.assert_called_once()

    def test_segundo_pago_y_cuenta_ajena(self):
        self.mandar(self.cerrar())
        self.mandar("", transactionId="a", centavos=1, bankAccountId="otra")
        self.Woo.return_value.pagado.assert_not_called()
        self.mandar("", transactionId="t", centavos=1)
        self.assertIn("revisar", self.mandar("", transactionId="t2", centavos=1).lower())
        self.Woo.return_value.pagado.assert_called_once()
        self.assertEqual(b.tabla().get_item(Key=dict(pk="bolsa", sk=self.ref))["Item"]["transaccion"], "t")

    def test_qr_sin_id_o_caida(self):
        autorizar = self.cerrar()
        self.Pey.return_value.qr.return_value = {}
        self.assertIn("incierta", self.mandar(autorizar))
        self.mandar("cerrar "+self.ref)
        self.mandar("", transactionId="t", centavos=1)
        self.Woo.return_value.pagado.assert_not_called()
        self.Pey.return_value.qr.assert_called_once()

    def test_reintento_tras_caida_no_emite_otro(self):
        autorizar = self.cerrar()
        self.Pey.return_value.qr.side_effect = SystemExit()
        with self.assertRaises(SystemExit):
            self.mandar(autorizar)
        with patch.object(b, "config", return_value=self.cfg):
            b.procesar(self.event, None)
        self.Pey.return_value.qr.assert_called_once()
        self.assertIn("incierta", self.avisar.call_args.args[1])
