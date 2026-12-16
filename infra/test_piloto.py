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

    def test_referencia_privada_entre_dispositivos(self):
        self.crear()
        args = dict(puesto=self.p, version=2)
        self.llamar("ana", "guardar_referencia", 403, **args)
        self.llamar("sol", "guardar_referencia", solicitud="ref1", referencia={"F1":99}, **args)
        for usuaria in ("", "ana"):
            self.assertNotIn("referencia", self.llamar(usuaria)["puestos"][0])
        self.llamar("ana", "pedir", pieza="F1", **args)
        self.llamar("sol", "guardar_referencia", solicitud="ref1", referencia={"F1":99}, **args)
        tienda = self.llamar("sol")["puestos"][0]
        self.assertEqual(tienda["referencia"], {"F1":1})
        self.assertEqual(tienda["piezas"][0]["disponibles"], 0)
        self.llamar("sol", "borrar_referencia", 409, **args)
        args["version"] = tienda["version"]
        self.llamar("ana", "borrar_referencia", 403, **args)
        self.llamar("sol", "borrar_referencia", **args)
        self.assertNotIn("referencia", self.llamar("sol")["puestos"][0])

    def test_separacion(self):
        self.crear()
        self.llamar("ana","puesto",403,nombre="Luna",punto="Otro",version=0)
        self.llamar("ana","pieza",403,puesto=self.p,nombre="Falso",precio=1,cantidad=1,version=2)
        self.llamar("sol","pieza",409,puesto=self.p,nombre="Falso",precio=1,cantidad=1,version=1)
        self.llamar("sol","pieza",400,puesto=self.p,nombre="Falso",precio=True,cantidad=1,version=2)

    def test_dos_vendedoras_con_piezas_del_mismo_folio(self):
        self.crear()
        os.environ["VENDEDORAS"] += "," + hashlib.sha256(b"luz@example.org").hexdigest()
        vista = self.llamar("luz", "puesto", nombre="Sol", punto="Chabacano", version=0)
        otro, = [p["id"] for p in vista["puestos"] if p["propio"]]
        self.assertNotEqual(otro, self.p)
        self.llamar("luz", "pieza", puesto=otro, nombre="Anillo", precio=1000, cantidad=1, version=1)
        for puesto in (self.p, otro):
            self.llamar("ana", "pedir", puesto=puesto, pieza="F1", version=2)
        for titular, ajena, puesto in (("sol", "luz", self.p), ("luz", "sol", otro)):
            pedido, = self.llamar(titular)["pedidos"]
            self.assertEqual(pedido["puesto"], puesto)
            datos = dict(puesto=puesto, pedido=pedido["id"], version=3)
            self.llamar(ajena, "confirmar", 403, **datos)
            self.llamar(titular, "confirmar", **datos)
        pedidos = self.llamar("ana")["pedidos"]
        self.assertEqual({a["puesto"] for a in pedidos if a["estado"] == "confirmado"}, {self.p, otro})
        self.assertEqual(self.llamar()["pedidos"], [])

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

    FOTO = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"

    def lote(self, codigo=200, items=None, **datos):
        datos = dict(dict(foto=self.FOTO, items=[self.nueva()] if items is None else items), **datos)
        return self.op("sol","lote",codigo,**datos)

    def nueva(self, **kw):
        return dict(dict(nombre="Rebozo",categoria="otra",precio=9000,cantidad=2,marca=[10,20]), **kw)

    def test_lote(self):
        self.crear()
        self.v = 2
        self.op("ana","pedir",pieza="F1")
        self.llamar("ana","lote",403,puesto=self.p,version=3,foto=self.FOTO,items=[self.nueva()])
        self.llamar("sol","lote",409,puesto=self.p,version=2,foto=self.FOTO,items=[self.nueva()])
        self.lote(items=[self.nueva(), self.nueva(nombre="Collar",categoria="collar",marca=[0,10000])])
        puesto = self.llamar("sol")["puestos"][0]
        self.assertEqual([(x["id"],x["disponibles"]) for x in puesto["piezas"]],[("F1",0),("F2",2),("F3",2)])
        self.assertEqual(puesto["marcas"],{"F2":[10,20],"F3":[0,10000]})
        self.assertEqual(puesto["revision"],self.v)
        self.assertEqual(self.llamar("sol")["pedidos"][0]["estado"],"solicitado")
        self.lote(items=[self.nueva(marca=[5,5])])
        self.assertEqual(self.llamar()["puestos"][0]["marcas"],{"F4":[5,5]})

    def test_lote_invalido_no_guarda_nada(self):
        self.crear()
        self.v = 2
        malos = [dict(items=[]), dict(foto=None), dict(foto="invalida"), dict(items=[self.nueva()]*21),
                 dict(items=[self.nueva(), self.nueva(marca=[0,10001])]), dict(items=[self.nueva(), self.nueva(precio=True)]),
                 dict(items=[self.nueva(), dict(self.nueva(), extra=1)]), dict(items=[self.nueva(), "x"]),
                 dict(items=[self.nueva(categoria="otro")]), dict(items=[self.nueva(cantidad=0)]),
                 dict(items=[self.nueva(marca=[1])])]
        for mal in malos:
            self.lote(400,**mal)
        self.op("sol","lote",400,items=[self.nueva()])
        puesto = self.llamar()["puestos"][0]
        self.assertEqual((len(puesto["piezas"]),puesto["version"],"marcas" in puesto),(1,2,False))
        for n in (20,20,10):
            self.lote(409 if n == 10 else 200,items=[self.nueva()]*n)
        self.assertEqual(len(self.llamar()["puestos"][0]["piezas"]),41)

    def test_descripcion_opcional(self):
        self.crear()
        self.v = 2
        self.lote(items=[self.nueva(descripcion="  Plata 925 <b>hecha</b> a mano "), self.nueva()])
        self.op("sol","pieza",nombre="Anillo",precio=100,cantidad=1,descripcion="x"*120)
        piezas = self.llamar()["puestos"][0]["piezas"]
        self.assertEqual([x.get("descripcion") for x in piezas],
                         [None,"Plata 925 <b>hecha</b> a mano",None,"x"*120])
        self.assertNotIn("descripcion",piezas[0])
        self.assertNotIn("descripcion",piezas[2])
        for mal in ("x"*121,"","  ",7,None,"a\nb"):
            self.lote(400,items=[self.nueva(descripcion=mal)])
            self.op("sol","pieza",400,nombre="Anillo",precio=100,cantidad=1,descripcion=mal)
        self.assertEqual(len(self.llamar()["puestos"][0]["piezas"]),4)

    def test_eta_privada_y_retiro(self):
        self.programa()
        pedido = self.llamar("ana")["pedidos"][0]["id"]
        self.op("ana","en_camino",409,pedido=pedido,eta=10)
        self.confirmar()
        for valor in (0,121,True,1.5,"5",None):
            self.op("ana","en_camino",400,pedido=pedido,eta=valor)
        self.op("ana","cerca",400,pedido=pedido,eta=1)
        for otro in ("sol","luz"):
            self.op(otro,"en_camino",403,pedido=pedido,eta=1)
            self.op(otro,"retirar_aviso",403,pedido=pedido)
        self.op("ana","en_camino",pedido=pedido,eta=120)
        self.assertEqual(self.llamar("sol")["pedidos"][0]["eta"],120)
        self.assertFalse(self.llamar("luz")["pedidos"])
        self.assertFalse(self.llamar()["pedidos"])
        self.op("ana","retirar_aviso",pedido=pedido)
        fila = self.llamar("sol")["pedidos"][0]
        self.assertFalse({"eta","aviso","vence"} & fila.keys())
        self.assertEqual(fila["estado"],"confirmado")
        self.op("ana","en_camino",pedido=pedido,eta=1)
        self.op("sol","entregar",pedido=pedido,validada=True)
        self.assertNotIn("eta",self.llamar("ana")["pedidos"][0])
        self.op("ana","retirar_aviso",409,pedido=pedido)

    def test_eta_caduca_o_se_reemplaza(self):
        self.crear()
        self.v = 2
        pedido = self.op("ana","pedir",pieza="F1")["pedidos"][0]["id"]
        self.op("sol","confirmar",pedido=pedido)
        with patch("lambdas.plaza.time.time",return_value=1000000000) as reloj:
            self.op("ana","en_camino",pedido=pedido,eta=1)
            self.assertEqual(self.llamar("sol")["pedidos"][0]["eta"],1)
            reloj.return_value += 90
            self.assertNotIn("eta",self.llamar("sol")["pedidos"][0])
        for accion in ("en_camino","llegue","cerca","liberar"):
            self.op("ana","en_camino",pedido=pedido,eta=15)
            self.op("ana",accion,pedido=pedido)
            self.assertNotIn("eta",self.llamar("sol")["pedidos"][0])

    def test_cerca(self):
        self.crear()
        self.llamar("ana","pedir",puesto=self.p,pieza="F1",version=2)
        args=dict(puesto=self.p,pedido=self.llamar("sol")["pedidos"][0]["id"])
        self.llamar("sol","confirmar",**args,version=3)
        self.llamar("ana","cerca",**args,version=4)
        self.assertEqual(self.llamar("sol")["pedidos"][0]["aviso"],"cerca")
        self.llamar("sol","puesto",nombre="Luna",punto="Otro",version=5)
        self.assertNotIn("aviso",self.llamar("sol")["pedidos"][0])

    def programa(self):
        self.crear()
        self.v = 2
        self.op("sol","programa",cupo=3)
        self.op("sol","pieza",nombre="Collar",precio=8000,cantidad=9,categoria="collar")
        self.op("sol","pieza",nombre="Aretes",precio=5000,cantidad=4,categoria="aretes")
        self.op("ana","pedir",pieza="F2")
        self.op("ana","tarjeta")

    def op(self, usuario, accion, codigo=200, **datos):
        r = self.llamar(usuario,accion,codigo,puesto=self.p,version=self.v,**datos)
        if codigo == 200:
            self.v += 1
        return r

    def confirmar(self):
        a = next(a for a in self.llamar("sol")["pedidos"] if a["estado"]=="solicitado")
        self.op("sol","confirmar",pedido=a["id"],oferta=a["oferta"])
        return a["id"]

    def test_conjunto_privado(self):
        self.programa()
        self.op("ana","programa",403,cupo=2)
        self.op("ana","pedir",pieza="F3")
        for quien in ("","luz","sol"):
            self.assertNotIn("tarjeta",self.llamar(quien)["puestos"][0])
        self.assertEqual(self.llamar("ana")["pedidos"][0]["oferta"]["total"],11000)
        self.op("sol","confirmar",409,pedido=self.llamar("ana")["pedidos"][0]["id"],oferta={})
        folio=self.confirmar()
        self.op("ana","entregar",403,pedido=folio,validada=True)
        self.op("sol","entregar",400,pedido=folio)
        self.op("sol","entregar",pedido=folio,validada=True)
        self.op("sol","entregar",409,pedido=folio,validada=True)
        self.assertEqual(self.llamar("ana")["puestos"][0]["tarjeta"]["sellos"],1)

    def test_cupon_y_liberacion(self):
        self.programa()
        for _ in range(5):
            self.op("sol","entregar",pedido=self.confirmar(),validada=True)
            self.op("ana","pedir",pieza="F2")
        f=self.confirmar()
        t=self.llamar("ana")["puestos"][0]["tarjeta"]
        self.assertEqual((t["sellos"],t["libres"],t["reservados"]),(5,0,1))
        self.op("ana","pedir",pieza="F3")
        self.assertEqual(self.llamar("ana")["pedidos"][-1]["oferta"]["descuento"],0)
        self.op("ana","liberar",pedido=f)
        self.assertEqual(self.llamar("ana")["pedidos"][-1]["oferta"]["descuento"],1500)
        self.op("sol","entregar",pedido=self.confirmar(),validada=True)
        self.assertEqual(self.llamar("ana")["puestos"][0]["tarjeta"]["libres"],0)

    def test_fin_de_horario(self):
        self.programa()
        self.op("sol","pieza",nombre="Anillo",precio=3599,cantidad=1,categoria="anillo")
        self.op("ana","pedir",pieza="F4")
        with patch("lambdas.plaza.hora_cdmx",return_value=16):
            a=self.llamar("sol")["pedidos"][0]
            self.assertEqual(a["oferta"]["descuento"],359)
        with patch("lambdas.plaza.hora_cdmx",return_value=17):
            self.op("sol","confirmar",409,pedido=a["id"],oferta=a["oferta"])

    def test_cupo_y_cancelacion_de_bolsa(self):
        self.programa()
        self.op("ana","pedir",pieza="F3")
        f=self.confirmar()
        self.assertEqual(self.llamar()["puestos"][0]["restantes"],2)
        self.op("luz","liberar",403,pedido=f)
        self.op("ana","liberar",pedido=f)
        self.op("ana","liberar",409,pedido=f)
        publico=self.llamar()["puestos"][0]
        self.assertEqual(publico["restantes"],3)
        self.assertEqual([x["disponibles"] for x in publico["piezas"]],[1,9,4])
        self.assertEqual(self.llamar("ana")["puestos"][0]["tarjeta"]["sellos"],0)

    def test_otra_compradora_no_se_combina(self):
        self.programa()
        self.op("luz","pedir",pieza="F3")
        self.op("sol","entregar",pedido=self.confirmar(),validada=True)
        self.assertEqual(self.llamar("luz")["pedidos"][0]["estado"],"solicitado")
        self.assertNotIn("tarjeta",self.llamar("luz")["puestos"][0])
        self.assertEqual(self.llamar("ana")["pedidos"][0]["oferta"]["total"],8000)

    def test_acuse_si_falla_la_vista_y_reintento_sin_duplicar(self):
        self.crear()
        pieza = dict(puesto=self.p,nombre="Collar",precio=100,cantidad=1,version=2,solicitud="s-1")
        with patch("lambdas.plaza.consultar",side_effect=RuntimeError("caida")):
            self.assertEqual(self.llamar("sol","pieza",**pieza)["acuse"],{"puesto":self.p,"version":3})
        self.assertEqual(self.llamar("sol","pieza",**pieza)["acuse"],{"puesto":self.p,"version":3})
        self.llamar("ana","pieza",409,**pieza)
        self.llamar("sol","pieza",409,**dict(pieza,solicitud="s-2"))
        self.assertEqual([x["nombre"] for x in self.llamar()["puestos"][0]["piezas"]],["Aretes","Collar"])
        self.assertEqual(self.llamar("sol","pieza",**dict(pieza,version=3,solicitud="s-2"))["acuse"]["version"],4)
        self.llamar("sol","pieza",400,**dict(pieza,version=4,solicitud=""))

    def test_historial_no_agota_apartados(self):
        self.crear()
        self.v = 2
        for _ in range(201):
            vista = self.op("ana","pedir",pieza="F1")
            self.op("ana","liberar",pedido=next(a["id"] for a in vista["pedidos"] if a["estado"]=="solicitado"))
        with patch("lambdas.plaza.ACTIVOS",1):
            self.op("ana","pedir",pieza="F1")
            self.op("sol","pieza",nombre="Anillo",precio=100,cantidad=1)
            r = self.op("luz","pedir",409,pieza="F2")
        self.assertEqual(r["error"],"capacidad")
        self.op("luz","pedir",pieza="F2")

    def test_archivo(self):
        self.programa()
        for _ in range(5):
            self.op('sol','entregar',pedido=self.confirmar(),validada=True)
            self.op('ana','pedir',pieza='F2')
        for _ in range(42):
            v=self.op('luz','pedir',pieza='F1')
            self.op('luz','liberar',pedido=next(a['id'] for a in v['pedidos'] if a['estado']=='solicitado'))
        t=boto3.resource('dynamodb').Table('plaza')
        p=t.get_item(Key={'pk':'P','sk':self.p})['Item']
        self.assertLess(len(p['pedidos']),40)
        self.assertTrue(any(x['pk']!='P' for x in t.scan()['Items']))
        vista=self.llamar('ana')
        self.assertEqual(vista['puestos'][0]['tarjeta']['sellos'],5)
        self.assertEqual(vista['pedidos'][-1]['oferta']['descuento'],1500)
        self.assertNotIn("tarjeta", self.llamar("luz")["puestos"][0])

    def test_recibo_vinculado_y_lectura_por_puesto(self):
        self.crear()
        args=dict(puesto=self.p,version=2,nombre="Dije",precio=500,cantidad=1,solicitud="x1")
        self.llamar("sol","pieza",**args)
        self.llamar("sol","pieza",409,**dict(args,nombre="Otro"))
        self.llamar("sol","pieza",version=3,puesto=self.p,nombre="Anillo",precio=99,cantidad=2)
        self.assertEqual(self.llamar("sol","pieza",**args)["acuse"]["version"],3)
        evento={"requestContext":{"http":{"method":"GET"}},"queryStringParameters":{"puesto":self.p}}
        self.assertEqual(json.loads(plaza.handler(evento,None)["body"])["puestos"][0]["id"],self.p)
        evento["queryStringParameters"]["puesto"]="otro"
        self.assertEqual(json.loads(plaza.handler(evento,None)["body"])["puestos"],[])

    def test_aviso_vencido_se_borra_al_escribir(self):
        self.crear()
        self.v = 2
        pedido = self.op("ana","pedir",pieza="F1")["pedidos"][0]["id"]
        self.op("sol","confirmar",pedido=pedido)
        with patch("lambdas.plaza.time.time",return_value=1000000000) as reloj:
            self.op("ana","en_camino",pedido=pedido,eta=5)
            reloj.return_value += 90
            self.op("sol","pieza",nombre="Anillo",precio=100,cantidad=1)
        guardado = boto3.resource("dynamodb").Table("plaza").get_item(Key=dict(pk="P",sk=self.p))["Item"]
        self.assertFalse({"aviso","vence","eta"} & guardado["pedidos"][0].keys())

    def test_otra_pestana_no_revierte_el_punto(self):
        self.crear()
        self.v = 2
        pedido = self.op("ana","pedir",pieza="F1")["pedidos"][0]["id"]
        self.op("sol","confirmar",pedido=pedido)
        self.op("sol","puesto",nombre="Luna",punto="Sur")
        self.op("ana","cerca",pedido=pedido)
        self.llamar("sol","puesto",409,puesto=self.p,nombre="Sol",punto="Norte",version=self.v-2)
        self.assertEqual(self.llamar()["puestos"][0]["punto"],"Sur")
        self.assertEqual(self.llamar("sol")["pedidos"][0]["aviso"],"cerca")

    def test_lote_con_nombres_escapados_y_foto_maxima(self):
        self.crear()
        self.v = 2
        items = [self.nueva(nombre="Á"*60, marca=[i, i]) for i in range(20)]
        with patch("lambdas.plaza.validar_foto"):
            self.lote(items=items, foto="A"*160000)

    def test_aviso_no_bloquea_otra_pieza(self):
        self.crear()
        self.v = 2
        self.op("sol","pieza",nombre="Anillo",precio=100,cantidad=1)
        pedido = self.op("ana","pedir",pieza="F1")["pedidos"][0]["id"]
        self.op("sol","confirmar",pedido=pedido)
        v = self.v
        self.op("ana","cerca",pedido=pedido)
        self.llamar("luz","pedir",puesto=self.p,pieza="F2",version=v)
        self.llamar("eva","pedir",409,puesto=self.p,pieza="F2",version=v)
        self.assertEqual(self.llamar("sol")["pedidos"][0]["aviso"],"cerca")
        self.llamar("sol","puesto",409,nombre="Otro",punto="Viejo",version=v)

    def test_limites_sin_perder_existencias(self):
        self.crear()
        self.v = 2
        with patch.object(plaza,"POR_PERSONA",0):
            self.op("ana","pedir",409,pieza="F1")
        self.op("ana","pedir",pieza="F1")
        self.op("sol","programa",cupo=1)
        with patch.object(plaza,"SOCIAS",0):
            self.op("ana","tarjeta",409)
        self.op("ana","tarjeta")

    def test_reintento_si_interfiere_un_aviso(self):
        self.crear()
        tabla = boto3.resource("dynamodb").Table("plaza")
        original = plaza.guardar
        def avisar(t, puesto, condicion):
            if puesto["version"] == 3:
                t.update_item(Key=dict(pk="P",sk=self.p),
                              UpdateExpression="SET #v=:n, inventario=:i",
                              ExpressionAttributeNames={"#v":"version"},
                              ExpressionAttributeValues={":n":3,":i":2})
            original(t, puesto, condicion)
        with patch.object(plaza,"guardar",avisar):
            vista = self.llamar("ana","pedir",puesto=self.p,pieza="F1",version=2)
        self.assertEqual(vista["acuse"]["version"],4)
        self.assertEqual(len(vista["pedidos"]),1)

    def test_transaccion_ocupada(self):
        self.crear()
        cliente = boto3.resource("dynamodb").meta.client
        fallo = cliente.exceptions.TransactionCanceledException(
            {"CancellationReasons":[{"Code":"TransactionConflict"}]}, "TransactWriteItems")
        with patch.object(plaza, "guardar",side_effect=fallo):
            self.llamar("ana","pedir",503,puesto=self.p,pieza="F1",version=2)

    def test_lectura_privada_purga_eta_vencida(self):
        self.crear()
        self.v = 2
        pedido = self.op("ana","pedir",pieza="F1")["pedidos"][0]["id"]
        self.op("sol","confirmar",pedido=pedido)
        with patch("lambdas.plaza.time.time",return_value=1000000000) as reloj:
            self.op("ana","en_camino",pedido=pedido,eta=5)
            reloj.return_value += 90
            self.assertNotIn("eta",self.llamar("sol")["pedidos"][0])
        tabla = boto3.resource("dynamodb").Table("plaza")
        fila = tabla.get_item(Key=dict(pk="P",sk=self.p))["Item"]
        self.assertNotIn("eta",fila["pedidos"][0])
        self.assertEqual(fila["version"],self.v)
