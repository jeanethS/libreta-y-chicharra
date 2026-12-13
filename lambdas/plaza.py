"""Piloto de Plaza. Una escritura condicional por versión y puesto."""
import base64
import hashlib
import json
import os
import secrets
import time
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key


def exigir(condicion, codigo=400):
    if not condicion:
        raise ValueError(codigo)


def texto(valor, limite):
    exigir(isinstance(valor, str) and 0 < len(valor.strip()) <= limite and valor.isprintable())
    return valor.strip()


def identidad(event):
    claims = event["requestContext"].get("authorizer", {}).get("jwt", {}).get("claims", {})
    exigir(claims.get("token_use") == "id" and str(claims.get("email_verified")).lower() == "true", 403)
    persona = texto(claims.get("sub"), 128)
    correo = texto(claims.get("email"), 254).lower()
    return persona, hashlib.sha256(correo.encode()).hexdigest() in os.environ["VENDEDORAS"].split(",")


def consultar(tabla, persona, vende):
    salida = dict(puestos=[], pedidos=[], vende=vende)
    opciones = dict(KeyConditionExpression=Key("pk").eq("P"), ConsistentRead=True)
    while True:
        lote = tabla.query(**opciones)
        for p in lote["Items"]:
            titular = p["titular"] == persona and vende
            datos = dict(id=p["sk"], nombre=p["nombre"], punto=p["punto"],
                         version=p["version"], piezas=p["piezas"], propio=titular)
            for campo in ("geo","marcas","revision"):
                if campo in p:
                    datos[campo] = p[campo]
            salida["puestos"].append(datos)
            if persona:
                for a in p["pedidos"]:
                    if titular or a["persona"] == persona:
                        if a.get("vence", 0) <= time.time():
                            a.pop("aviso", None)
                            a.pop("vence", None)
                        salida["pedidos"].append({k:v for k,v in a.items() if k != "persona"})
        if "LastEvaluatedKey" not in lote:
            break
        opciones["ExclusiveStartKey"] = lote["LastEvaluatedKey"]
    return salida


def par(valores, limites):
    exigir(isinstance(valores, list) and len(valores) == 2)
    for valor, (menor, mayor) in zip(valores, limites):
        exigir(type(valor) is int and menor <= valor <= mayor)


def guardar_foto(p, d):
    foto = d.get("foto")
    if foto is None and "foto" in d:
        for k in ("foto","marcas","revision"):
            p.pop(k, None)
        return
    exigir(isinstance(foto, str) and 0 < len(foto) <= 160000)
    b = base64.b64decode(foto, validate=True)
    # Solo WebP con un bloque VP8 sin EXIF, XMP ni animación.
    exigir(len(b) >= 30 and b[:4] == b"RIFF" and b[8:16] == b"WEBPVP8 ")
    exigir(int.from_bytes(b[4:8],"little") == len(b)-8 and b[23:26] == bytes.fromhex("9d012a"))
    n = int.from_bytes(b[16:20],"little")
    exigir(n + n % 2 == len(b)-20)
    for i in (26,28):
        exigir(0 < int.from_bytes(b[i:i+2],"little") <= 1600)
    marcas = d.get("marcas")
    exigir(isinstance(marcas,dict) and marcas and marcas.keys() <= {x["id"] for x in p["piezas"]})
    for xy in marcas.values():
        par(xy, [(0,10000)]*2)
    p.update(foto=foto, marcas=marcas, revision=p["version"]+1)


def operar(p, persona, vende, d):
    accion = d["accion"]
    version = d.get("version")
    exigir(type(version) is int and version >= 0)
    id_puesto = hashlib.sha256(persona.encode()).hexdigest()[:24]
    if accion == "puesto":
        exigir(vende, 403)
        exigir(p["sk"] == id_puesto, 403)
        geo = d.get("geo")
        if geo is not None:
            par(geo, [(-90000000,90000000),(-180000000,180000000)])
        if p.get("geo") != geo or p.get("punto") != d.get("punto"):
            for pedido in p["pedidos"]:
                pedido.pop("aviso",None)
                pedido.pop("vence",None)
        p["geo"] = geo
        p.update(nombre=texto(d.get("nombre"),48), punto=texto(d.get("punto"),90))
        return
    exigir(p.get("titular"), 404)
    titular = vende and p["titular"] == persona
    if accion == "foto":
        exigir(titular,403)
        guardar_foto(p,d)
        return
    if accion == "pieza":
        exigir(titular,403)
        precio, cantidad = d.get("precio"),d.get("cantidad")
        exigir(type(precio) is int and 0 < precio <= 99999999)
        exigir(type(cantidad) is int and 1 <= cantidad <= 100)
        exigir(len(p["piezas"]) < 50, 409)
        p["piezas"].append(dict(id="F"+str(len(p["piezas"])+1), nombre=texto(d.get("nombre"),60),
                                precio=precio, disponibles=cantidad))
        return
    if accion == "pedir":
        exigir(p["titular"] != persona,403)
        pieza = next((x for x in p["piezas"] if x["id"] == d.get("pieza")),None)
        exigir(pieza,404)
        exigir(pieza["disponibles"] > 0 and len(p["pedidos"]) < 200,409)
        exigir(not any(a["persona"] == persona and a["pieza"] == pieza["id"]
                       and a["estado"] != "liberado" for a in p["pedidos"]),409)
        pieza["disponibles"] -= 1
        p["pedidos"].append(dict(id=secrets.token_hex(8), persona=persona, puesto=p["sk"],
                                 pieza=pieza["id"], estado="solicitado"))
        return
    exigir(accion in ("confirmar","liberar","entregar","cerca","en_camino","llegue"))
    a = next((a for a in p["pedidos"] if a["id"] == d.get("pedido")),None)
    exigir(a and (titular or a["persona"] == persona),403)
    if accion in ("cerca","en_camino","llegue"):
        exigir(a["persona"] == persona,403)
        exigir(a["estado"] == "confirmado",409)
        a.update(aviso=accion, vence=int(time.time())+90)
        return
    if accion == "liberar":
        exigir(a["estado"] in ("solicitado","confirmado"),409)
        next(x for x in p["piezas"] if x["id"] == a["pieza"])["disponibles"] += 1
        a["estado"] = "liberado"
    else:
        exigir(titular,403)
        exigir(a["estado"] == ("solicitado" if accion=="confirmar" else "confirmado"),409)
        a["estado"] = "confirmado" if accion=="confirmar" else "entregado"
    a.pop("aviso",None)
    a.pop("vence",None)


def respuesta(codigo, datos):
    return dict(statusCode=codigo,headers={"Content-Type":"application/json","Cache-Control":"no-store"},
                body=json.dumps(datos,default=lambda x:int(x) if isinstance(x,Decimal) else None))


def handler(event, context):
    tabla = boto3.resource("dynamodb").Table(os.environ["TABLA"])
    try:
        if event["requestContext"]["http"]["method"] == "GET":
            q = event.get("queryStringParameters") or {}
            if "foto" in q:
                clave = dict(pk="P",sk=texto(q["foto"],24))
                p = tabla.get_item(Key=clave,ConsistentRead=True).get("Item",{})
                exigir(p.get("foto") and str(p["revision"]) == q.get("revision"),404)
                return respuesta(200,{"foto":p["foto"]})
            return respuesta(200,consultar(tabla,None,False))
        persona, vende = identidad(event)
        body = event.get("body") or ""
        exigir(len(body) <= 164000 and not event.get("isBase64Encoded"))
        d = json.loads(body)
        exigir(isinstance(d,dict) and isinstance(d.get("accion"),str))
        if d["accion"] != "ver":
            sid = hashlib.sha256(persona.encode()).hexdigest()[:24] if d["accion"] == "puesto" else texto(d.get("puesto"),24)
            clave = dict(pk="P",sk=sid)
            p = tabla.get_item(Key=clave,ConsistentRead=True).get("Item")
            if not p:
                exigir(d["accion"] == "puesto",404)
                p = dict(**clave,titular=persona,version=0,piezas=[],pedidos=[])
            exigir(p["version"] == d.get("version"),409)
            operar(p,persona,vende,d)
            p["version"] += 1
            condicion = {"ConditionExpression":"attribute_not_exists(pk)"} if p["version"]==1 else {
                "ConditionExpression":"#v = :v","ExpressionAttributeNames":{"#v":"version"},
                "ExpressionAttributeValues":{":v":d["version"]}}
            tabla.put_item(Item=p,**condicion)
        return respuesta(200,consultar(tabla,persona,vende))
    except tabla.meta.client.exceptions.ConditionalCheckFailedException:
        return respuesta(409,{"error":"conflicto"})
    except (ValueError, RecursionError) as err:
        codigo = err.args[0] if err.args and err.args[0] in (403,404,409) else 400
        return respuesta(codigo,{"error":"revisar"})
