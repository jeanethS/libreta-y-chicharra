import base64
import hmac
import json
import os
import time
import unittest
from unittest.mock import patch

import boto3
from moto import mock_aws

from lambdas import bazar as b


@mock_aws
class Bazar(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, AWS_DEFAULT_REGION="us-east-2", TABLA="bazar")
        self.env.start()
        self.addCleanup(self.env.stop)
        self.t = boto3.resource("dynamodb").create_table(
            TableName="bazar", BillingMode="PAY_PER_REQUEST",
            KeySchema=[dict(AttributeName="pk", KeyType="HASH"), dict(AttributeName="sk", KeyType="RANGE")],
            AttributeDefinitions=[dict(AttributeName=k, AttributeType="S") for k in ("pk", "sk")])
        self.t.put_item(Item=dict(pk="pieza", sk="P1", nombre="Aretes", precio_centavos=5000,
                                  estado="disponible", version=1, alias="privado", imagen_url="http://x"))
        self.sqs = boto3.client("sqs")
        os.environ["COLA"] = self.sqs.create_queue(QueueName="bazar")["QueueUrl"]
        os.environ["SECRETO"] = boto3.client("secretsmanager").create_secret(
            Name="prueba", SecretString=json.dumps(dict(cuenta="c", comercio="x", woo_url="u", wa="demo", verificacion="v", negocio="n", titular="a",
                                                        pey=base64.b64encode(b"demo").decode())))["ARN"]

    def test_apartado(self):
        self.t.put_item(Item=dict(pk="pieza", sk="mala", estado="disponible", precio_centavos=-1))
        op = dict(id="P1", version=1, bolsa="B", mensaje="M")
        self.assertEqual(b.apartar(op, None), "apartada")
        self.assertEqual(b.apartar(op, None), "repetida")
        self.assertEqual(b.apartar(dict(op, bolsa="C", mensaje="N"), None), "conflicto")
        r = b.catalogo({}, None)
        self.assertEqual(r["headers"]["Cache-Control"], "no-store")
        self.assertEqual(json.loads(r["body"]), {"piezas": [
            dict(id="P1", estado="apartada", nombre="Aretes", precio_centavos=5000)]})

    def test_alta(self):
        q = {"hub.mode":"subscribe", "hub.challenge":"123", "hub.verify_token":"x"}
        event = dict(routeKey="GET /webhooks/whatsapp", queryStringParameters=q)
        self.assertEqual(b.webhook(event, None)["statusCode"], 403)
        q["hub.verify_token"] = "v"
        self.assertEqual(b.webhook(event, None)["body"], "123")

    def test_carrera(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier, Lock
        inicio, lock = Barrier(2), Lock()
        aplicar = b.aplicar

        def transaccion(t, acciones):
            inicio.wait(timeout=5)
            # Moto no aísla transacciones concurrentes como DynamoDB.
            with lock:
                return aplicar(t, acciones)

        def reservar(k):
            return b.apartar(dict(id="P1", bolsa=k, mensaje=k, version=1), None)

        with patch.object(b, "aplicar", transaccion), ThreadPoolExecutor(2) as pool:
            self.assertCountEqual(pool.map(reservar, ["B", "C"]), ["apartada", "conflicto"])
        self.assertEqual(self.t.scan()["Count"], 3)

    @patch("lambdas.flujo.Flujo.ejecutar")
    def test_firmas(self, ejecutar):
        for origen in ("whatsapp", "pey"):
            if origen == "pey":
                body = b'{ "type":"codi.qr.payment_received","transactionId":"t","codiQrId":"q","amount":"0.01","metadata":"privado"}'
                ts = str(int(time.time()))
                sig = hmac.digest(b"demo", f"w.{ts}.".encode()+body, "sha256")
                h = {"webhook-id":"w", "webhook-timestamp":ts,
                     "webhook-signature":"v1,x v1,"+base64.b64encode(sig).decode()}
            else:
                body = b'{"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"n"},"messages":[{"id":"m","from":"a","type":"text","text":{"body":"hola"}}]}}]}]}'
                h = {"X-Hub-Signature-256":"sha256="+hmac.digest(b"demo", body, "sha256").hex()}
            event = dict(rawPath="/webhooks/"+origen, headers=h, body=body.decode()+" ")
            self.assertEqual(b.webhook(event, None)["statusCode"], 401)
            event.update(isBase64Encoded=True, body=base64.b64encode(body).decode())
            with patch.dict(os.environ, COLA=os.environ["COLA"]+"no"):
                self.assertEqual(b.webhook(event, None)["statusCode"], 503)
            self.assertEqual(b.webhook(event, None)["statusCode"], 200)
            msg = self.sqs.receive_message(QueueUrl=os.environ["COLA"])["Messages"][0]["Body"]
            self.assertNotIn("privado", msg)
            b.procesar({"Records":[{"body":msg}]*2}, None)
        b.procesar({"Records":[{"body":json.dumps(dict(json.loads(msg), id="w2"))}]}, None)
        filas = {i["pk"]:i for i in self.t.scan()["Items"]}
        self.assertEqual(set(filas), {"limite","pieza","entrada","whatsapp","pey","transaccion"})
        self.assertEqual(filas["transaccion"]["centavos"], 1)
        self.assertEqual(filas["transaccion"]["webhook"], "w")
        self.assertEqual(filas["entrada"]["texto"], "hola")

    @patch("lambdas.flujo.avisar")
    def test_kapso_encola_solo_texto_y_deduplica(self, avisar):
        cfg = dict(b.config(), **KAPSO)
        con = dict(phone_number="+5210000000000")
        evento = entrega(mensaje(conversation=con, **{"from": None}))
        with patch.object(b, "config", return_value=cfg):
            self.assertEqual(b.webhook(evento, None)["statusCode"], 200)
            tarea = self.sqs.receive_message(QueueUrl=os.environ["COLA"])["Messages"][0]["Body"]
            datos = json.loads(tarea)
            self.assertEqual(set(datos), {"origen", "id", "texto", "vinculo"})
            self.assertEqual((datos["origen"], datos["id"], datos["texto"]), ("whatsapp", "wamid.1", "qué queda"))
            cola = dict(Records=[dict(body=tarea)] * 2)
            with patch.dict(cfg, kapso_api_key=""):
                with self.assertRaises(ValueError):
                    b.procesar(cola, None)
                avisar.assert_not_called()
            b.procesar(cola, None)
            avisar.assert_called_once()
            cfg["whatsapp_provider"] = "meta"
            with self.assertRaises(ValueError):
                b.procesar(cola, None)


KAPSO = dict(whatsapp_provider="kapso", titular="520000000000", negocio="n",
             kapso_api_key="demo-salida", kapso_webhook_secret="demo-entrada")


def mensaje(conversation=None, **cambios):
    m = {"from": KAPSO["titular"], "id": "wamid.1", "type": "text", "text": {"body": "qué queda"},
         "kapso": {"direction": "inbound"}}
    return dict(phone_number_id="n", message={**m, **cambios}, conversation=conversation or {})


def entrega(datos, **cabeceras):
    raw = json.dumps(datos, ensure_ascii=False).encode()
    firma = hmac.digest(KAPSO["kapso_webhook_secret"].encode(), raw, "sha256").hex()
    h = {"X-Webhook-Event": "whatsapp.message.received", "X-Webhook-Signature": firma, **cabeceras}
    return dict(rawPath="/webhooks/whatsapp", body=base64.b64encode(raw).decode(), isBase64Encoded=True, headers=h)


class Kapso(unittest.TestCase):
    def setUp(self):
        self.cfg = dict(KAPSO, cuenta="c", comercio="x", woo_url="u", wa="demo", verificacion="v", wa_token="m")
        self.enterContext(patch.dict(os.environ, COLA="simulada"))
        self.cola = self.enterContext(patch.object(b.boto3, "client")).return_value.send_message
        self.enterContext(patch.object(b, "config", return_value=self.cfg))

    def estado(self, evento):
        return b.webhook(evento, None)["statusCode"]

    def test_firma_antes_de_leer_evento_o_lote(self):
        e = entrega(mensaje(), **{"X-Webhook-Event": "otro", "X-Webhook-Batch": "true"})
        e["body"] = base64.b64encode(b"{").decode()
        self.assertEqual(self.estado(e), 401)
        self.assertEqual(self.estado(entrega(mensaje(), **{"X-Webhook-Signature": ""})), 401)
        self.assertEqual(self.estado(entrega(mensaje(), **{"X-Webhook-Batch": "true"})), 400)
        self.assertEqual(self.estado(entrega(dict(batch=True, data=[mensaje()]))), 400)
        self.assertEqual(self.estado(entrega([mensaje()])), 400)
        self.assertEqual(self.estado(entrega(mensaje(), **{"X-Webhook-Payload-Version": "v1"})), 400)
        self.cola.assert_not_called()

    def test_solo_texto_privado_de_la_titular_en_el_negocio_correcto(self):
        for datos in (dict(mensaje(), phone_number_id="otra"), dict(mensaje(), phone_number_id=None),
                      mensaje(group_id=None), mensaje(kapso={"direction": "outbound"}),
                      mensaje(kapso={"direction": "inbound", "passive": True}), mensaje(kapso={}),
                      mensaje(type="image"), mensaje(id=""), mensaje(id=1), mensaje(text={"body": ""}),
                      mensaje(text={"body": "x"*2001}), mensaje(**{"from": "520000000001"}),
                      mensaje(**{"from": "0000000000"}), mensaje(**{"from": "52a0000000000"})):
            self.assertEqual(self.estado(entrega(datos)), 200)
        self.assertEqual(self.estado(entrega(mensaje(), **{"X-Webhook-Event": "whatsapp.message.sent"})), 200)
        self.cola.assert_not_called()
        self.assertEqual(self.estado(entrega(mensaje(text={"body": "x"*2000}))), 200)
        self.cola.assert_called_once()

    def test_sin_fallback_a_meta(self):
        q = {"hub.mode": "subscribe", "hub.challenge": "1", "hub.verify_token": "v"}
        self.assertEqual(self.estado(dict(routeKey="GET /webhooks/whatsapp", queryStringParameters=q)), 403)
        for campo in KAPSO:
            with patch.dict(self.cfg, {campo: ""}):
                self.assertEqual(self.estado(entrega(mensaje())), 400)
        self.cola.assert_not_called()
