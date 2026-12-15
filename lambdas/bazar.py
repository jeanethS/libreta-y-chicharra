import base64
import hmac
import json
import os
import re
import time
from decimal import Decimal

import boto3
from botocore.exceptions import BotoCoreError, ClientError

from chicharra import firma, whatsapp
from chicharra.pey import centavos


def tabla():
    return boto3.resource("dynamodb").Table(os.environ["TABLA"])


def filas(t, pk):
    consulta = dict(KeyConditionExpression="pk = :p", ExpressionAttributeValues={":p": pk},
                    ConsistentRead=True)
    while True:
        pagina = t.query(**consulta)
        yield from pagina["Items"]
        if "LastEvaluatedKey" not in pagina:
            break
        consulta["ExclusiveStartKey"] = pagina["LastEvaluatedKey"]


def catalogo(event, context):
    piezas = []
    for p in filas(tabla(), "pieza"):
        if p.get("estado") not in ("disponible", "apartada", "vendida", "revision"):
            continue
        precio = p.get("precio_centavos")
        if not isinstance(precio, Decimal) or precio <= 0 or precio != int(precio) or not isinstance(p.get("nombre"), str):
            continue
        pieza = dict(id=p["sk"], nombre=p["nombre"], precio_centavos=int(precio), estado=p["estado"])
        if isinstance(p.get("imagen_url"), str) and re.fullmatch(r"https://[a-zA-Z0-9.-]+/[A-Za-z0-9_./%-]+", p.get("imagen_url", "")):
            pieza["imagen_url"] = p["imagen_url"]
        piezas.append(pieza)
    return dict(statusCode=200, headers={"Cache-Control": "no-store", "Content-Type": "application/json"},
                body=json.dumps({"piezas": piezas}))


def nuevo(item):
    return {"Put": dict(TableName=os.environ["TABLA"], Item=item, ConditionExpression="attribute_not_exists(pk)")}


def aplicar(t, acciones):
    try:
        t.meta.client.transact_write_items(TransactItems=acciones)
    except t.meta.client.exceptions.TransactionCanceledException as exc:
        if any(r["Code"] == "ConditionalCheckFailed" for r in exc.response.get("CancellationReasons", [])):
            return False
        raise
    return True


def apartar(op, context):
    t = tabla()
    pieza, bolsa, mensaje = op["id"], op["bolsa"], op["mensaje"]
    if not all(isinstance(x, str) and 0 < len(x) <= 200 for x in (pieza, bolsa, mensaje)) or type(op["version"]) is not int:
        raise ValueError("Apartado inválido")
    clave = dict(pk="operacion", sk=mensaje)
    huella = dict(**clave, pieza=pieza, bolsa=bolsa, version=op["version"])
    cambio = dict(TableName=t.name, Key=dict(pk="pieza", sk=pieza),
                  ConditionExpression="estado = :libre AND #v = :v",
                  UpdateExpression="SET estado = :estado, bolsa = :b ADD #v :uno",
                  ExpressionAttributeNames={"#v": "version"},
                  ExpressionAttributeValues={":libre": "disponible", ":v": op["version"],
                                             ":estado": "apartada", ":b": bolsa, ":uno": 1})
    if aplicar(t, [{"Update": cambio}, nuevo(dict(pk="bolsa#"+bolsa, sk=pieza)), nuevo(huella)]):
        return "apartada"
    previa = t.get_item(Key=clave, ConsistentRead=True).get("Item")
    return "repetida" if previa == huella else "conflicto"


def proveedor(cfg):
    canal = cfg.get("whatsapp_provider", "meta")
    if canal not in ("meta", "kapso"):
        raise ValueError("Proveedor de WhatsApp desconocido")
    return canal


def validar_canal_whatsapp(cfg):
    canal = proveedor(cfg)
    if canal == "kapso":
        for campo in ("kapso_webhook_secret", "kapso_api_key", "negocio", "titular"):
            valor = cfg.get(campo)
            if not isinstance(valor, str) or not valor.strip():
                raise ValueError("Configuración de Kapso incompleta")
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", cfg["negocio"]):
            raise ValueError("Identificador de negocio inválido")
    return canal


def _titular_kapso(remitente, titular):
    if not isinstance(remitente, str):
        return False
    if remitente == titular:
        return True
    # Solo el antiguo prefijo móvil mexicano es intercambiable con el actual.
    origen = re.fullmatch(r"[+]?521?([0-9]{10})", remitente)
    destino = re.fullmatch(r"[+]?521?([0-9]{10})", titular)
    return bool(origen and destino and origen[1] == destino[1])


def _eventos_kapso(body, h, cfg):
    if not whatsapp.firma_kapso_valida(cfg["kapso_webhook_secret"], body, h.get("x-webhook-signature", "")):
        raise firma.FirmaInvalida()
    datos = json.loads(body)
    if (not isinstance(datos, dict) or datos.get("batch") or "data" in datos
            or h.get("x-webhook-batch", "false").lower() != "false"
            or h.get("x-webhook-payload-version", "v2") != "v2"):
        raise ValueError("Se requiere Kapso v2 sin agrupación")
    if h.get("x-webhook-event") != "whatsapp.message.received":
        return
    entrada = whatsapp.extraer_kapso(datos)
    if (entrada["tipo"] != "text" or entrada["grupo"] or entrada["phone_number_id"] != cfg["negocio"]
            or not _titular_kapso(entrada["de"], cfg["titular"])):
        return
    mid, texto = entrada["id"], entrada["texto"]
    if (isinstance(mid, str) and mid.strip() and len(mid.encode()) <= 1024
            and isinstance(texto, str) and texto.strip() and len(texto) <= 2000):
        yield dict(origen="whatsapp", id=mid, texto=texto)


def eventos(origen, body, h, cfg):
    if origen == "pey":
        if not 1 <= len(h.get("webhook-id", "")) <= 200 or not re.fullmatch("[0-9]{1,11}", h.get("webhook-timestamp", "")):
            raise firma.FirmaInvalida()
        firma.verificar(cfg["pey"], body, h)
        p = json.loads(body, parse_float=Decimal)
        if p["type"] in ("codi.qr.payment_received", "codi.pn.payment_received"):
            pago = {k: p[k] for k in ("type", "transactionId", "codiQrId", "bankAccountId") if k in p}
            if not p["transactionId"] or not all(isinstance(v, str) for v in pago.values()):
                raise ValueError()
            yield dict(origen="pey", firmado=int(h["webhook-timestamp"]), id=h["webhook-id"], centavos=centavos(p["amount"]), **pago)
        return
    if validar_canal_whatsapp(cfg) == "kapso":
        yield from _eventos_kapso(body, h, cfg)
        return
    if not whatsapp.firma_valida(cfg["wa"], body, h.get("x-hub-signature-256", "")):
        raise firma.FirmaInvalida()
    for entrada in json.loads(body)["entry"]:
        for cambio in entrada["changes"]:
            v = cambio["value"]
            if not cfg["negocio"] or v.get("metadata", {}).get("phone_number_id") != cfg["negocio"]:
                continue
            for m in v.get("messages", []):
                if not cfg["titular"] or m.get("from") != cfg["titular"] or "group_id" in m:
                    continue
                if (m["type"] == "text" and isinstance(m["id"], str) and m["id"]
                        and isinstance(m["text"]["body"], str) and 0 < len(m["text"]["body"]) <= 2000):
                    yield dict(origen="whatsapp", id=m["id"], texto=m["text"]["body"])


def config():
    return json.loads(boto3.client("secretsmanager").get_secret_value(
            SecretId=os.environ["SECRETO"])["SecretString"])


def webhook(event, context):
    try:
        cfg = config()
        if event.get("routeKey") == "GET /webhooks/whatsapp":
            if proveedor(cfg) != "meta":
                return {"statusCode": 403}
            q = event.get("queryStringParameters") or {}
            if (q.get("hub.mode") == "subscribe" and cfg.get("verificacion")
                    and hmac.compare_digest(cfg["verificacion"], q.get("hub.verify_token", ""))
                    and re.fullmatch("[0-9]{1,64}", q.get("hub.challenge", ""))):
                return {"statusCode": 200, "body": q["hub.challenge"], "headers": {"Content-Type": "text/plain"}}
            return {"statusCode": 403}
        body = event["body"].encode()
        if event.get("isBase64Encoded"):
            body = base64.b64decode(body, validate=True)
        if len(body) > 65536:
            return {"statusCode": 413}
        h = {k.lower(): v for k, v in event["headers"].items()}
        from lambdas.flujo import identidad
        for tarea in eventos(event["rawPath"].split("/")[-1], body, h, cfg):
            tarea["vinculo"] = identidad(cfg)
            boto3.client("sqs").send_message(QueueUrl=os.environ["COLA"], MessageGroupId="tienda", MessageBody=json.dumps(tarea))
        return {"statusCode": 200}
    except firma.FirmaInvalida:
        return {"statusCode": 401}
    except (KeyError, ValueError, TypeError, AttributeError, RecursionError):
        return {"statusCode": 400}
    except (BotoCoreError, ClientError):
        return {"statusCode": 503}


def procesar(event, context):
    from lambdas.flujo import Flujo, identidad, leer, limite
    cfg = config()
    t = tabla()
    for record in event["Records"]:
        item = json.loads(record["body"])
        if item.pop("vinculo", None) != identidad(cfg):
            raise ValueError("Revisar configuración de tienda")
        origen = item.pop("origen")
        clave = dict(pk=origen, sk=item.pop("id"))
        ahora = int(time.time())
        if origen == "pey":
            pk, sk = "transaccion", item["transactionId"]
            aplicar(t, [nuevo(dict(**clave, expira=ahora+2592000)),
                        nuevo(dict(identidad=identidad(cfg), pk="transaccion", sk=item["transactionId"], estado="pendiente",
                                   webhook=clave["sk"], expira=ahora+2592000, **item))])
        else:
            validar_canal_whatsapp(cfg)
            pk, sk = "entrada", clave["sk"]
            aplicar(t, [nuevo(dict(**clave, expira=ahora+2592000)),
                        limite("wa"+str(ahora//60), ahora+120, 10),
                        nuevo(dict(identidad=identidad(cfg), pk="entrada", sk=clave["sk"], estado="pendiente", expira=ahora+86400, **item))])
        fila = leer(t, pk, sk)
        if (fila and fila["expira"] > ahora and fila.get("webhook", clave["sk"]) == clave["sk"]
                and fila.get("identidad") == identidad(cfg)):
            Flujo(t, cfg, fila).ejecutar()
