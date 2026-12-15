import hashlib
import json
import os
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

    def apartar(self, precio="0.01"):
        self.preparar()
        publicar = self.mandar(f"catálogo\nF1 morado ${precio}").splitlines()[-1]
        self.assertIn("Publicado", self.mandar(publicar))
        confirmar = self.mandar(f"apartados\nF1 morado ${precio}: Ana > Laura").splitlines()[-1]
        self.confirmar = confirmar.split()[-1]
        cerrar = self.mandar(confirmar).splitlines()[-1]
        self.ref = cerrar.split()[-1]
        return cerrar

    def cerrar(self):
        return self.mandar(self.apartar()).splitlines()[-1]

    def test_descuento_y_entrega(self):
        cerrar = self.apartar("0.03")
        oferta = self.mandar(cerrar+" descuento $0.02")
        self.assertIn("$0.01 MXN", oferta)
        woo = self.Woo.return_value
        piezas = woo.pedido.call_args.args[1]
        self.assertEqual(piezas[0]["precio_centavos"], 1)
        self.Pey.return_value.qr.assert_not_called()
        entregar = "entregar "+self.ref
        self.assertIn("pendiente", self.mandar(entregar))
        self.mandar(oferta.splitlines()[-1])
        self.assertEqual(self.Pey.return_value.qr.call_args.kwargs["amount"], flujo.pesos(1))
        self.mandar("", transactionId="m", centavos=3)
        woo.pagado.assert_not_called()
        self.mandar("", transactionId="t", centavos=1)
        self.mandar("", transactionId="t", centavos=1)
        woo.pagado.assert_called_once_with(self.ref, piezas, "t")
        self.assertIn("vendida", b.catalogo({}, None)["body"])
        self.cfg["cuenta"] = "otra"
        self.assertIn("no disponible", self.mandar(entregar))
        self.cfg["cuenta"] = "cuenta"
        self.assertIn("sello", self.mandar(entregar))
        self.assertIn("Ya entregada", self.mandar(entregar))
        bolsa = flujo.leer(b.tabla(), "bolsa", self.ref)
        self.assertEqual((bolsa["estado"], bolsa["sello"], bolsa["transaccion"]), ("entregada", 1, "t"))

    def test_descuento_invalido_o_fuera_del_tope(self):
        cerrar = self.apartar("0.03")
        for monto in ("0.03", "0.04", "-0.01", "0.001"):
            self.mandar(cerrar+" descuento $"+monto)
        self.Woo.return_value.pedido.assert_not_called()
        self.assertIn("bloqueado", self.mandar(cerrar+" descuento $0.01"))

    def test_cierre_con_lectura_simultanea(self):
        cerrar = self.apartar("0.03")
        abierta = flujo.leer(b.tabla(), "bolsa", self.ref)
        self.mandar(cerrar+" descuento $0.02")
        leer = flujo.leer
        with patch.object(flujo, "leer", side_effect=lambda t, pk, sk: abierta if pk == "bolsa" else leer(t, pk, sk)):
            self.mandar(cerrar+" descuento $0.01")
        self.Woo.return_value.pedido.assert_called_once()
        self.assertEqual(flujo.leer(b.tabla(), "bolsa", self.ref)["total"], 1)

    def test_descuento_con_varias_piezas(self):
        self.preparar()
        self.mandar(self.mandar("catálogo\nF1 azul $2\nF2 rojo $3").splitlines()[-1])
        confirmar = self.mandar("apartados\nF1 azul $2: Ana\nF2 rojo $3: Ana").splitlines()[-1]
        cerrar = self.mandar(confirmar).splitlines()[-1]
        self.mandar(cerrar+" descuento $4.99")
        self.Woo.return_value.pedido.assert_not_called()
        self.assertIn("bloqueado", self.mandar(cerrar+" descuento $4.98"))
        piezas = self.Woo.return_value.pedido.call_args.args[1]
        self.assertEqual([p["precio_centavos"] for p in piezas], [1, 1])

    def test_oferta_fija_antes_de_woo(self):
        cerrar = self.apartar("0.03")
        pedido = self.Woo.return_value.pedido
        pedido.side_effect = TimeoutError()
        with self.assertRaises(TimeoutError):
            self.mandar(cerrar+" descuento $0.02")
        pedido.side_effect = None
        self.mandar(cerrar+" descuento $0.01")
        pedido.assert_called_once()
        self.assertIn("autorizar ", self.mandar(cerrar))
        self.assertEqual(pedido.call_args_list[0], pedido.call_args_list[1])
        self.mandar(cerrar+" descuento $0.01")
        self.assertEqual(pedido.call_count, 2)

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
        evento = self.event
        self.assertIn("pendiente", self.mandar("entregar "+self.ref))
        with patch.object(b, "config", return_value=self.cfg):
            b.procesar(evento, None)
            b.procesar(evento, None)
        self.assertIn("sello", self.mandar("entregar "+self.ref))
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

    def test_entregada_conserva_cita_original(self):
        self.mandar(self.cerrar())
        self.mandar("", transactionId="t", centavos=1)
        self.mandar(f"entrega {self.ref} 2026-12-19 Norte")
        self.mandar("entregar "+self.ref)
        self.mandar(f"entrega {self.ref} 2026-12-20 Sur")
        self.assertIn("Norte", self.mandar("entregas 2026-12-19"))
        self.assertEqual(flujo.leer(b.tabla(), "agenda", self.ref)["estado"], "2026-12-19")

    def test_descuento_no_elude_tope_invalido(self):
        cerrar = self.apartar("0.03")
        autorizar = self.mandar(cerrar+" descuento $0.02").splitlines()[-1]
        self.cfg["PEY_MAX_AMOUNT"] = "0.02"
        self.mandar(autorizar)
        self.assertIn("bloqueado", self.mandar(cerrar))
        self.Pey.return_value.qr.assert_not_called()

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

    @patch.object(flujo.whatsapp, "_abrir")
    def test_aviso_kapso_texto_y_qr_al_mismo_destino(self, abrir):
        cfg = dict(test_bazar.KAPSO, wa_token="otra")
        abrir.return_value.__enter__.return_value.read.side_effect = [b'{}', b'{"id":"foto"}', b'{}']
        flujo.avisar(cfg, "hola")
        flujo.avisar(cfg, "QR", b"png")
        texto, media, aviso = [llamada.args[0] for llamada in abrir.call_args_list]
        for req, ruta in ((texto, "messages"), (media, "media"), (aviso, "messages")):
            self.assertEqual(req.full_url, f"{flujo.whatsapp.KAPSO_API}/n/{ruta}")
            self.assertEqual(req.get_header("X-api-key"), cfg["kapso_api_key"])
            self.assertIsNone(req.get_header("Authorization"))
        self.assertIn(b"image/png", media.data)
        self.assertEqual(json.loads(texto.data)["to"], cfg["titular"])
        self.assertEqual(json.loads(aviso.data)["to"], cfg["titular"])
        self.assertEqual(json.loads(aviso.data)["image"], {"id": "foto", "caption": "QR"})

    @patch.object(flujo.whatsapp, "_abrir")
    def test_no_envia_por_meta_si_kapso_esta_incompleto(self, abrir):
        abrir.return_value.__enter__.return_value.read.return_value = b'{}'
        for campo in test_bazar.KAPSO:
            cfg = dict(test_bazar.KAPSO, wa_token="otra", **{campo: ""})
            with self.assertRaises(ValueError):
                flujo.avisar(cfg, "hola")
        abrir.assert_not_called()

    @patch.object(flujo.whatsapp, "_abrir")
    def test_meta_incompleto_no_envia_ni_toma_la_clave_de_kapso(self, abrir):
        abrir.return_value.__enter__.return_value.read.return_value = b'{}'
        cfg = dict(test_bazar.KAPSO, whatsapp_provider="meta", wa_token="demo")
        for campo in ("wa_token", "titular", "negocio"):
            with self.assertRaises(ValueError):
                flujo.avisar(dict(cfg, **{campo: ""}), "hola")
        abrir.assert_not_called()

    def test_identidad_meta_conserva_los_mensajes_en_cola(self):
        cfg = dict(test_bazar.KAPSO, cuenta="c", comercio="x", woo_url="u")
        kapso = flujo.identidad(cfg)
        del cfg["whatsapp_provider"]
        previa = hashlib.sha256(json.dumps([cfg["titular"], "n", "c", "x", "u"]).encode()).hexdigest()
        self.assertEqual(flujo.identidad(cfg), previa)
        self.assertEqual(flujo.identidad(dict(cfg, whatsapp_provider="meta")), previa)
        self.assertNotEqual(kapso, previa)

    def test_identidad_para_conciliar_no_depende_de_la_clave_de_envio(self):
        cfg = dict(test_bazar.KAPSO, cuenta="c", comercio="x", woo_url="u")
        vinculo = flujo.identidad(cfg)
        del cfg["kapso_api_key"]
        self.assertEqual(flujo.identidad(cfg), vinculo)
        with self.assertRaises(ValueError):
            flujo.identidad(dict(cfg, whatsapp_provider="desconocido"))

    def test_venta_kapso_reintenta_el_aviso_sin_repetir_el_qr_ni_el_pago(self):
        self.preparar()
        self.cfg.update(test_bazar.KAPSO)
        self.enterContext(patch.object(b, "config", return_value=self.cfg))

        def chat(texto):
            self.i += 1
            datos = test_bazar.mensaje(id=str(self.i), text={"body": texto})
            self.assertEqual(b.webhook(test_bazar.entrega(datos), None)["statusCode"], 200)
            tarea = self.sqs.receive_message(QueueUrl=os.environ["COLA"])["Messages"][0]["Body"]
            self.event = dict(Records=[dict(body=tarea)])
            b.procesar(self.event, None)
            return self.avisar.call_args.args[1].splitlines()[-1]

        publicar = chat("catálogo\nF1 morado $0.01")
        chat(publicar)
        confirmar = chat("apartados\nF1 morado $0.01: Ana")
        cierre = chat(confirmar)
        codigo = chat(cierre)
        self.Woo.return_value.pedido.assert_called_once()
        self.Pey.return_value.qr.assert_not_called()
        self.avisar.side_effect = [TimeoutError(), None, None]
        with self.assertRaises(TimeoutError):
            chat(codigo)
        b.procesar(self.event, None)
        self.Pey.return_value.qr.assert_called_once()
        self.mandar("", transactionId="pagada", centavos=1)
        b.procesar(self.event, None)
        self.Woo.return_value.pagado.assert_called_once()
        self.assertIn("Pagada la bolsa", self.avisar.call_args.args[1])
