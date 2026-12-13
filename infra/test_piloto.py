import os
import json
import hashlib
import unittest
from unittest.mock import patch

import boto3
from moto import mock_aws
from lambdas import plaza


@mock_aws
class Piloto(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, TABLA="plaza", AWS_DEFAULT_REGION="us-east-2",
                                    VENDEDORAS=hashlib.sha256(b"sol@example.org").hexdigest()))
        boto3.resource("dynamodb").create_table(TableName="plaza",
            KeySchema=[dict(AttributeName="pk", KeyType="HASH"), dict(AttributeName="sk", KeyType="RANGE")],
            AttributeDefinitions=[dict(AttributeName=k, AttributeType="S") for k in ("pk","sk")],
            BillingMode="PAY_PER_REQUEST")

    def llamar(self, sub="", accion="ver", codigo=200, **params):
        claims = dict(sub=sub, email=sub+"@example.org", email_verified="true", token_use="id")
        event = {"requestContext":{"http":{"method":"POST" if sub else "GET"},
                                  "authorizer":{"jwt":{"claims":claims}}},
                 "body":json.dumps(dict(accion=accion, **params))}
        r = plaza.handler(event,None)
        self.assertEqual(r["statusCode"], codigo,r)
        return json.loads(r["body"])

    def crear(self):
        self.llamar("sol","puesto",nombre="Luna",punto="Mercado",version=0)
        self.p = self.llamar()["puestos"][0]["id"]
        self.llamar("sol","pieza",puesto=self.p,nombre="Aretes",precio=3500,cantidad=1,version=1)

    def test_separacion(self):
        self.crear()
        self.llamar("ana","puesto",403,nombre="Luna",punto="Otro",version=0)
        self.llamar("ana","pieza",403,puesto=self.p,nombre="Falso",precio=1,cantidad=1,version=2)
        self.llamar("sol","pieza",409,puesto=self.p,nombre="Falso",precio=1,cantidad=1,version=1)
        self.llamar("sol","pieza",400,puesto=self.p,nombre="Falso",precio=True,cantidad=1,version=2)

    def test_reservar(self):
        self.crear()
        args=dict(puesto=self.p,pieza="F1",version=2)
        self.llamar("ana","pedir",**args)
        self.llamar("ana","pedir",409,**args)
        self.llamar("luz","pedir",409,**dict(args,version=3))
        self.assertNotIn("ana",json.dumps(self.llamar()))
        self.assertEqual(self.llamar("luz")["pedidos"],[])
        pedido=self.llamar("sol")["pedidos"][0]["id"]
        self.llamar("luz","confirmar",403,puesto=self.p,pedido=pedido,version=3)
        self.llamar("sol","confirmar",puesto=self.p,pedido=pedido,version=3)
        self.assertEqual(self.llamar("ana")["pedidos"][0]["estado"],"confirmado")
        self.llamar("sol","liberar",puesto=self.p,pedido=pedido,version=4)
        self.assertEqual(self.llamar()["puestos"][0]["piezas"][0]["disponibles"],1)

    def test_sin_verificacion_y_aviso_caducado(self):
        r = plaza.handler({"requestContext":{"http":{"method":"POST"}},"body":"{}"},None)
        self.assertEqual(r["statusCode"],403)
        self.crear()
        self.llamar("ana","pedir",puesto=self.p,pieza="F1",version=2)
        args=dict(puesto=self.p,pedido=self.llamar("sol")["pedidos"][0]["id"])
        self.llamar("ana","llegue",409,**args,version=3)
        self.llamar("sol","confirmar",**args,version=3)
        with patch("lambdas.plaza.time.time", return_value=1000000000):
            self.llamar("ana","llegue",**args,version=4)
            self.assertEqual(self.llamar("sol")["pedidos"][0]["aviso"],"llegue")
        self.assertNotIn("aviso",self.llamar("sol")["pedidos"][0])

    def test_foto_y_punto(self):
        self.crear()
        args=dict(puesto=self.p,version=2,marcas={"F1":[100,200]},foto="invalida")
        self.llamar("ana","foto",403,**args)
        self.llamar("sol","foto",400,**args)
        args["foto"]="UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"
        self.llamar("sol","foto",400,**dict(args,marcas={"F2":[0,100]}))
        self.llamar("sol","foto",**args)
        puesto=self.llamar()["puestos"][0]
        self.assertEqual(puesto["marcas"],args["marcas"])
        self.assertNotIn("foto",puesto)
        self.llamar("sol","puesto",nombre="Luna",punto="Metro",version=3,geo=[19000000,-99000000])
        self.assertEqual(self.llamar()["puestos"][0]["geo"],[19000000,-99000000])
        self.llamar("sol","puesto",400,nombre="Luna",punto="Metro",version=4,geo=[90000001,0])

    def test_cerca(self):
        self.crear()
        self.llamar("ana","pedir",puesto=self.p,pieza="F1",version=2)
        args=dict(puesto=self.p,pedido=self.llamar("sol")["pedidos"][0]["id"])
        self.llamar("sol","confirmar",**args,version=3)
        self.llamar("ana","cerca",**args,version=4)
        self.assertEqual(self.llamar("sol")["pedidos"][0]["aviso"],"cerca")
        self.llamar("sol","puesto",nombre="Luna",punto="Otro",version=5)
        self.assertNotIn("aviso",self.llamar("sol")["pedidos"][0])
