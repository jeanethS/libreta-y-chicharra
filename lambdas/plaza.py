"""Piloto de Plaza. Una escritura condicional por versión y puesto."""
import base64
import hashlib
import json
import logging
import os
import secrets
import time
from decimal import Decimal
from datetime import datetime
from zoneinfo import ZoneInfo

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError


AVISOS = ("cerca","en_camino","llegue","retirar_aviso")
REFERENCIAS = ("guardar_referencia", "borrar_referencia")
ACTIVOS = 200
POR_PERSONA = 20
SOCIAS = 500
LOTE_HISTORIAL = 40


def guardar(tabla, puesto, condicion):
    cerrados = [a for a in puesto["pedidos"] if a["estado"] in ("liberado", "entregado")]
    if len(cerrados) < LOTE_HISTORIAL:
        tabla.put_item(Item=puesto, **condicion)
        return
    # Una bolsa se cierra completa. Se archivan sus folios juntos con el cambio de versión.
    recientes = {a.get("bolsa", a["id"]) for a in cerrados[-10:]}
    cerrados = [a for a in cerrados if a.get("bolsa", a["id"]) not in recientes]
    if not cerrados:
        tabla.put_item(Item=puesto, **condicion)
        return
    ids = {a["id"] for a in cerrados}
    puesto["pedidos"] = [a for a in puesto["pedidos"] if a["id"] not in ids]
    for a in cerrados:
        if a["estado"] != "entregado":
            continue
        regla = a.get("oferta", {}).get("regla")
        if regla in ("conjunto", "horario"):
            puesto["promosUsadas"] = puesto.get("promosUsadas", 0) + 1
        if a.get("socia"):
            resumen = puesto.setdefault("saldos", {}).setdefault(a["persona"], {"sellos":0, "canjes":0})
            resumen["sellos"] += 1
            resumen["canjes"] += int(regla == "cupon")
    archivo = dict(pk="H#"+puesto["sk"], sk=str(puesto["version"]).zfill(20), pedidos=cerrados)
    cliente = tabla.meta.client
    try:
        cliente.transact_write_items(TransactItems=[
            {"Put": dict(TableName=tabla.name, Item=puesto, **condicion)},
            {"Put": dict(TableName=tabla.name, Item=archivo, ConditionExpression="attribute_not_exists(pk)")},
        ])
    except cliente.exceptions.TransactionCanceledException as exc:
        if any(r.get("Code") == "ConditionalCheckFailed" for r in exc.response.get("CancellationReasons", [])):
            raise ValueError(409, "conflicto") from exc
        raise


def exigir(condicion, codigo=400, error="revisar"):
    if not condicion:
        raise ValueError(codigo, error)


def texto(valor, limite):
    exigir(isinstance(valor, str) and 0 < len(valor.strip()) <= limite and valor.isprintable())
    return valor.strip()


def identidad(event):
    claims = event["requestContext"].get("authorizer", {}).get("jwt", {}).get("claims", {})
    exigir(claims.get("token_use") == "id" and str(claims.get("email_verified")).lower() == "true", 403)
    persona = texto(claims.get("sub"), 128)
    correo = texto(claims.get("email"), 254).lower()
    return persona, hashlib.sha256(correo.encode()).hexdigest() in os.environ["VENDEDORAS"].split(",")


def hora_cdmx():
    return datetime.now(ZoneInfo("America/Mexico_City")).hour


def tarjeta(p, persona):
    identificador = p.get("socias", {}).get(persona)
    if not identificador:
        return None
    movimientos = []
    reservados = usados = 0
    for a in p["pedidos"]:
        if a["persona"] != persona or not a.get("socia"):
            continue
        cupon = a["oferta"]["regla"] == "cupon"
        if a["estado"] == "entregado":
            usados += int(cupon)
            movimientos.append(dict(folio=a["id"], fecha=a["fecha"], canje=cupon))
        elif a["estado"] == "confirmado" and cupon:
            reservados += 1
    saldo = p.get("saldos", {}).get(persona, {})
    sellos = len(movimientos) + saldo.get("sellos", 0)
    usados += saldo.get("canjes", 0)
    return dict(id=identificador, sellos=sellos, movimientos=movimientos,
                libres=sellos//5-usados-reservados, reservados=reservados)


def restantes(p):
    return p["cupo"] - p.get("promosUsadas", 0) - sum(1 for a in p["pedidos"] if a["estado"] in ("confirmado","entregado")
                           and a.get("oferta",{}).get("regla") in ("conjunto","horario"))


def cotizar(p, persona):
    bolsa = [a for a in p["pedidos"] if a["persona"] == persona and a["estado"] == "solicitado"]
    ids = {a["pieza"] for a in bolsa}
    piezas = [x for x in p["piezas"] if x["id"] in ids]
    subtotal = sum(int(x["precio"]) for x in piezas)
    opciones = [(0,"normal")]
    if restantes(p) > 0:
        if {"collar","aretes"} <= {x.get("categoria") for x in piezas}:
            opciones.append((min(subtotal,2000),"conjunto"))
        if hora_cdmx() == 16:
            anillos = sum(int(x["precio"]) for x in piezas if x.get("categoria") == "anillo")
            opciones.append((anillos//10,"horario"))
    t = tarjeta(p, persona)
    if t and t["libres"]:
        opciones.append((min(subtotal,1500),"cupon"))
    descuento, regla = max(opciones,key=lambda o:o[0])
    return dict(bolsa=bolsa[0]["id"], subtotal=subtotal, regla=regla,
                descuento=descuento, total=subtotal-descuento)


def borrar_aviso(pedido):
    for campo in ("aviso","vence","eta"):
        pedido.pop(campo,None)


def cerrar_bolsa(p, a, d, titular):
    accion = d["accion"]
    if accion == "confirmar":
        exigir(titular,403)
        exigir(a["estado"] == "solicitado",409)
        oferta = cotizar(p,a["persona"])
        exigir(d.get("oferta") == oferta and oferta["bolsa"] == a["id"],409)
        a["oferta"] = oferta
        a["socia"] = a["persona"] in p.get("socias",{})
        for item in p["pedidos"]:
            if item["persona"] == a["persona"] and item["estado"] == "solicitado":
                item.update(estado="confirmado",bolsa=a["id"])
        return
    exigir(a["estado"] == "confirmado" and a["bolsa"] == a["id"],409)
    if accion == "entregar":
        exigir(titular,403)
        exigir(d.get("validada") is True)
        a["fecha"] = int(time.time())
    for item in p["pedidos"]:
        if item.get("bolsa") == a["id"]:
            borrar_aviso(item)
            item["estado"] = "entregado" if accion == "entregar" else "liberado"
            if accion == "liberar":
                next(x for x in p["piezas"] if x["id"] == item["pieza"])["disponibles"] += 1


def purgar_avisos(tabla, p, vencidos):
    # El índice solo sigue siendo válido si nadie ha cambiado la bolsa desde la consulta.
    for inicio in range(0, len(vencidos), 20):
        campos = [f"pedidos[{i}].{campo}" for i in vencidos[inicio:inicio+20]
                  for campo in ("aviso", "vence", "eta")]
        try:
            tabla.update_item(Key=dict(pk=p["pk"],sk=p["sk"]),
                              UpdateExpression="REMOVE " + ", ".join(campos),
                              ConditionExpression="#v = :v",
                              ExpressionAttributeNames={"#v":"version"},
                              ExpressionAttributeValues={":v":p["version"]})
        except tabla.meta.client.exceptions.ConditionalCheckFailedException:
            return
        except ClientError:
            logging.warning("Purga de avisos pendiente")
            return


def consultar(tabla, persona, vende, puesto=None):
    salida = dict(puestos=[], pedidos=[], vende=vende)
    opciones = dict(KeyConditionExpression=Key("pk").eq("P"), ConsistentRead=True)
    if puesto:
        opciones["KeyConditionExpression"] &= Key("sk").eq(texto(puesto,24))
    while True:
        lote = tabla.query(**opciones)
        for p in lote["Items"]:
            titular = p["titular"] == persona and vende
            datos = dict(id=p["sk"], nombre=p["nombre"], punto=p["punto"],
                         version=p["version"], piezas=p["piezas"], propio=titular)
            for campo in ("geo","marcas","revision"):
                if campo in p:
                    datos[campo] = p[campo]
            if "cupo" in p:
                datos.update(cupo=p["cupo"],restantes=restantes(p))
                if persona and persona in p.get("socias",{}):
                    datos["tarjeta"] = tarjeta(p,persona)
            if titular and "referencia" in p:
                datos["referencia"] = p["referencia"]
            salida["puestos"].append(datos)
            ofertas = {}
            if persona:
                vencidos = []
                for i, a in enumerate(p["pedidos"]):
                    if titular or a["persona"] == persona:
                        if "vence" in a and a["vence"] <= time.time():
                            vencidos.append(i)
                            borrar_aviso(a)
                        fila = {k:v for k,v in a.items() if k not in ("persona","socia")}
                        if "cupo" in p and a["estado"] == "solicitado":
                            cliente = a["persona"]
                            if cliente not in ofertas:
                                ofertas[cliente] = cotizar(p,cliente)
                            fila.update(oferta=ofertas[cliente],bolsa=ofertas[cliente]["bolsa"])
                        salida["pedidos"].append(fila)
                purgar_avisos(tabla, p, vencidos)
        if "LastEvaluatedKey" not in lote:
            break
        opciones["ExclusiveStartKey"] = lote["LastEvaluatedKey"]
    return salida


def par(valores, limites):
    exigir(isinstance(valores, list) and len(valores) == 2)
    for valor, (menor, mayor) in zip(valores, limites):
        exigir(type(valor) is int and menor <= valor <= mayor)


def validar_foto(foto):
    exigir(isinstance(foto, str) and 0 < len(foto) <= 160000)
    b = base64.b64decode(foto, validate=True)
    # Solo WebP con un bloque VP8 sin EXIF, XMP ni animación.
    exigir(len(b) >= 30 and b[:4] == b"RIFF" and b[8:16] == b"WEBPVP8 ")
    exigir(int.from_bytes(b[4:8],"little") == len(b)-8 and b[23:26] == bytes.fromhex("9d012a"))
    n = int.from_bytes(b[16:20],"little")
    exigir(n + n % 2 == len(b)-20)
    for i in (26,28):
        exigir(0 < int.from_bytes(b[i:i+2],"little") <= 1600)


def guardar_foto(p, d):
    foto = d.get("foto")
    if foto is None and "foto" in d:
        for k in ("foto","marcas","revision"):
            p.pop(k, None)
        return
    validar_foto(foto)
    marcas = d.get("marcas")
    exigir(isinstance(marcas,dict) and marcas and marcas.keys() <= {x["id"] for x in p["piezas"]})
    for xy in marcas.values():
        par(xy, [(0,10000)]*2)
    p.update(foto=foto, marcas=marcas, revision=p["version"]+1)


def pieza_nueva(id, d):
    categoria = d.get("categoria","otra")
    exigir(categoria in ("otra","collar","anillo","aretes"))
    precio, cantidad = d.get("precio"),d.get("cantidad")
    exigir(type(precio) is int and 0 < precio <= 99999999)
    exigir(type(cantidad) is int and 1 <= cantidad <= 100)
    pieza = dict(id=id, nombre=texto(d.get("nombre"),60), precio=precio, disponibles=cantidad, categoria=categoria)
    if "descripcion" in d:
        pieza["descripcion"] = texto(d["descripcion"],120)
    return pieza


def guardar_lote(p, d):
    items = d.get("items")
    exigir(isinstance(items, list) and 1 <= len(items) <= 20)
    exigir(len(p["piezas"]) + len(items) <= 50, 409)
    validar_foto(d.get("foto"))
    piezas, marcas = list(p["piezas"]), {}
    for it in items:
        exigir(isinstance(it, dict) and it.keys() - {"descripcion"} == {"nombre","categoria","precio","cantidad","marca"})
        piezas.append(pieza_nueva("F"+str(len(piezas)+1), it))
        par(it["marca"], [(0,10000)]*2)
        marcas[piezas[-1]["id"]] = it["marca"]
    p.update(piezas=piezas, foto=d["foto"], marcas=marcas, revision=p["version"]+1)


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
                borrar_aviso(pedido)
        p["geo"] = geo
        p.update(nombre=texto(d.get("nombre"),48), punto=texto(d.get("punto"),90))
        return
    exigir(p.get("titular"), 404)
    titular = vende and p["titular"] == persona
    if accion in REFERENCIAS:
        exigir(titular, 403)
        if accion == "guardar_referencia":
            exigir(p["piezas"], 409)
            p["referencia"] = {x["id"]: x["disponibles"] for x in p["piezas"]}
        else:
            p.pop("referencia", None)
        return
    if accion == "programa":
        exigir(titular,403)
        cupo = d.get("cupo")
        exigir(type(cupo) is int and 0 <= cupo <= 200)
        exigir(cupo >= p.get("cupo",0),409)
        p["cupo"] = cupo
        return
    if accion == "tarjeta":
        exigir(not titular and "cupo" in p and any(a["persona"] == persona for a in p["pedidos"]),403)
        socias = p.setdefault("socias",{})
        exigir(persona in socias or len(socias) < SOCIAS,409,"tarjetas")
        socias.setdefault(persona,secrets.token_hex(10))
        return
    if accion == "foto":
        exigir(titular,403)
        guardar_foto(p,d)
        return
    if accion == "lote":
        exigir(titular,403)
        guardar_lote(p,d)
        return
    if accion == "pieza":
        exigir(titular,403)
        exigir(len(p["piezas"]) < 50, 409)
        p["piezas"].append(pieza_nueva("F"+str(len(p["piezas"])+1), d))
        return
    if accion == "pedir":
        exigir(p["titular"] != persona,403)
        pieza = next((x for x in p["piezas"] if x["id"] == d.get("pieza")),None)
        exigir(pieza,404)
        exigir(pieza["disponibles"] > 0,409)
        activos = sum(1 for a in p["pedidos"] if a["estado"] in ("solicitado","confirmado"))
        exigir(activos < ACTIVOS,409,"capacidad")
        pendientes = sum(a["persona"] == persona and a["estado"] == "solicitado" for a in p["pedidos"])
        exigir(pendientes < POR_PERSONA,409,"pendientes")
        exigir(not any(a["persona"] == persona and a["pieza"] == pieza["id"]
                       and a["estado"] in ("solicitado","confirmado") for a in p["pedidos"]),409)
        pieza["disponibles"] -= 1
        p["pedidos"].append(dict(id=secrets.token_hex(8), persona=persona, puesto=p["sk"],
                                 pieza=pieza["id"], estado="solicitado"))
        return
    exigir(accion in ("confirmar","liberar","entregar") or accion in AVISOS)
    a = next((a for a in p["pedidos"] if a["id"] == d.get("pedido")),None)
    exigir(a and (titular or a["persona"] == persona),403)
    if accion in AVISOS:
        exigir(a["persona"] == persona,403)
        exigir(a["estado"] == "confirmado",409)
        if "eta" in d:
            exigir(accion == "en_camino" and type(d["eta"]) is int and 1 <= d["eta"] <= 120)
        borrar_aviso(a)
        if accion != "retirar_aviso":
            a.update(aviso=accion, vence=int(time.time())+90)
            if "eta" in d:
                a["eta"] = d["eta"]
        return
    if ("cupo" in p and accion == "confirmar") or a.get("bolsa"):
        return cerrar_bolsa(p,a,d,titular)
    if accion == "liberar":
        exigir(a["estado"] in ("solicitado","confirmado"),409)
        next(x for x in p["piezas"] if x["id"] == a["pieza"])["disponibles"] += 1
        a["estado"] = "liberado"
    else:
        exigir(titular,403)
        exigir(a["estado"] == ("solicitado" if accion=="confirmar" else "confirmado"),409)
        a["estado"] = "confirmado" if accion=="confirmar" else "entregado"
    borrar_aviso(a)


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
            return respuesta(200,consultar(tabla,None,False,q.get("puesto")))
        persona, vende = identidad(event)
        body = event.get("body") or ""
        exigir(len(body) <= 180000 and not event.get("isBase64Encoded"))
        d = json.loads(body)
        exigir(isinstance(d,dict) and isinstance(d.get("accion"),str))
        if d["accion"] == "ver":
            return respuesta(200,consultar(tabla,persona,vende))
        sid = hashlib.sha256(persona.encode()).hexdigest()[:24] if d["accion"] == "puesto" else texto(d.get("puesto"),24)
        clave = dict(pk="P",sk=sid)
        for intento in range(2):
            p = tabla.get_item(Key=clave,ConsistentRead=True).get("Item")
            if not p:
                exigir(d["accion"] == "puesto",404)
                p = dict(**clave,titular=persona,version=0,piezas=[],pedidos=[])
            # Un reintento de la misma solicitud recibe el acuse de la escritura que ya quedó guardada.
            marca = None
            if "solicitud" in d:
                marca = hashlib.sha256((persona+"|"+texto(d["solicitud"],64)).encode()).hexdigest()[:24]
                huella = hashlib.sha256(json.dumps(d,sort_keys=True).encode()).hexdigest()
                for recibo in p.get("recibos", []):
                    if recibo["marca"] == marca:
                        exigir(recibo["huella"] == huella,409,"conflicto")
                        return respuesta(200,{"acuse":dict(puesto=sid,version=recibo["version"])})
            # La versión física protege cada escritura. Los avisos no cambian la oferta.
            anterior = p["version"]
            base = p.get("inventario", anterior)
            version = d.get("version")
            exigir(type(version) is int and base <= version <= anterior,409)
            sin_cambio_de_oferta = d["accion"] in AVISOS + REFERENCIAS
            if sin_cambio_de_oferta:
                exigir(version == anterior,409)
            for a in p["pedidos"]:
                if "vence" in a and a["vence"] <= time.time():
                    borrar_aviso(a)
            operar(p,persona,vende,d)
            p["version"] += 1
            p["inventario"] = base if sin_cambio_de_oferta else p["version"]
            if marca:
                recibo = dict(marca=marca,huella=huella,version=p["version"])
                p["recibos"] = p.get("recibos", [])[-19:] + [recibo]
            condicion = {"ConditionExpression":"attribute_not_exists(pk)"} if p["version"]==1 else {
                "ConditionExpression":"#v = :v","ExpressionAttributeNames":{"#v":"version"},
                "ExpressionAttributeValues":{":v":anterior}}
            try:
                guardar(tabla, p, condicion)
                break
            except tabla.meta.client.exceptions.ConditionalCheckFailedException:
                if intento:
                    return respuesta(409,{"error":"conflicto"})
    except (tabla.meta.client.exceptions.TransactionCanceledException,
            tabla.meta.client.exceptions.TransactionInProgressException):
        return respuesta(503,{"error":"ocupado"})
    except (ValueError, RecursionError) as err:
        codigo = err.args[0] if err.args and err.args[0] in (403,404,409) else 400
        return respuesta(codigo,{"error":err.args[1] if len(err.args) > 1 and codigo != 400 else "revisar"})
    # Lo guardado ya es definitivo: si falla la vista, el acuse basta y la vista se pide aparte.
    acuse = dict(puesto=sid,version=int(p["version"]))
    try:
        return respuesta(200,dict(consultar(tabla,persona,vende),acuse=acuse))
    except Exception:
        logging.warning("Guardado sin vista")
        return respuesta(200,{"acuse":acuse})
