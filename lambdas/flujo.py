import base64
import hashlib
import json
import os
import secrets
import time
from urllib.request import Request

from chicharra import apartados, whatsapp
from chicharra.pey import Pey, pesos, tope_centavos
from chicharra.png import a_rgb
from chicharra.woo import Woo
from lambdas.bazar import aplicar, nuevo


def avisar(cfg, texto, imagen=None):
    def post(ruta, datos, tipo="application/json"):
        url = f"https://graph.facebook.com/v23.0/{cfg['negocio']}/{ruta}"
        req = Request(url, datos, {"Authorization": "Bearer "+cfg["wa_token"], "Content-Type": tipo})
        with whatsapp._abrir(req, 8) as r:
            return json.load(r)
    mensaje = whatsapp.cuerpo_texto(cfg["titular"], texto)
    if imagen:
        media = post("media", *whatsapp.multipart_imagen(imagen))
        mensaje = whatsapp.cuerpo_imagen(cfg["titular"], media["id"], texto)
    post("messages", json.dumps(mensaje).encode())


def limite(periodo, ventana, maximo):
    return {"Update": dict(TableName=os.environ["TABLA"], Key=dict(pk="limite", sk=periodo),
        UpdateExpression="SET expira = :fin ADD cantidad :uno",
        ConditionExpression="attribute_not_exists(cantidad) OR cantidad < :max",
        ExpressionAttributeValues={":fin": ventana, ":uno": 1, ":max": maximo})}


def guardar(item, anterior):
    return {"Put": dict(TableName=os.environ["TABLA"], Item=item,
        ConditionExpression="estado = :previo", ExpressionAttributeValues={":previo": anterior})}


def leer(t, pk, sk):
    return t.get_item(Key=dict(pk=pk, sk=sk), ConsistentRead=True).get("Item", {})


def identidad(c):
    return hashlib.sha256(json.dumps([c["titular"], c["negocio"], c["cuenta"], c["comercio"],
                                      c["woo_url"]]).encode()).hexdigest()


def clave(foto, nombre):
    return foto+"-"+hashlib.sha256(nombre.encode()).hexdigest()[:16]


class Flujo:
    def __init__(self, tabla, cfg, evento):
        self.t, self.c, self.e = tabla, cfg, evento
        self.ahora = int(time.time())

    def responder(self, texto, cambios=(), **datos):
        salida = dict(self.e, estado="avisar", respuesta=texto, **datos)
        if not aplicar(self.t, [guardar(salida, self.e["estado"]), *cambios]):
            if cambios:
                self.responder("Conflicto o límite alcanzado. Revisa la venta.")
            return
        self.e = salida

    def woo(self):
        return Woo(self.c["woo_url"], self.c["woo_usuario"], self.c["woo_clave"])

    def ejecutar(self):
        if self.e["estado"] == "pendiente":
            if self.e["pk"] == "entrada":
                self.comando(self.e["texto"].strip())
            else:
                self.pago()
        if self.e["estado"] == "emitiendo":
            self.responder("Emisión incierta. Revisar en pey sin reintentar.")
        if self.e["estado"] == "sincronizar":
            b = self.e["bolsa"]
            piezas = [dict(p, precio_centavos=int(p["precio_centavos"])) for p in b["piezas"]]
            pedido = self.woo().pagado(b["sk"], piezas, self.e["sk"])
            if pedido["pedido_id"] != b["pedido"] or pedido["estado"] != "pagado":
                raise ValueError("Revisar correlación Woo")
            self.responder(f"Pagada la bolsa {b['sk']} por ${pesos(b['total'])} MXN.")
        if self.e["estado"] == "avisar":
            imagen = self.e.get("imagen")
            avisar(self.c, self.e["respuesta"], bytes(imagen) if imagen else None)
            self.t.update_item(Key={k:self.e[k] for k in ("pk","sk")},
                UpdateExpression="SET estado = :fin REMOVE imagen, respuesta, texto, bolsa",
                ExpressionAttributeValues={":fin":"lista"})

    def comando(self, texto):
        accion, _, arg = texto.partition(" ")
        if texto.splitlines()[:1] in (["catálogo"], ["catalogo"], ["apartados"]):
            return self.preparar(texto)
        if accion == "cerrar":
            return self.cerrar(arg)
        if accion in ("publicar", "confirmar", "autorizar") and arg.isdigit() and len(arg) == 8:
            d = leer(self.t, "codigo", arg)
            if (d.get("estado") == accion and d["vence"] > self.ahora
                    and d["identidad"] == identidad(self.c)):
                usado = guardar(dict(d, estado="usado"), accion)
                if accion == "autorizar":
                    return self.emitir(d, usado)
                return self.responder(d["resultado"], [usado, *d["acciones"]])
        self.responder("Comando o código inválido. Usa catálogo, apartados o cerrar BOLSA.")

    def proponer(self, accion, resumen, cambios=(), **datos):
        codigo = str(10000000+secrets.randbelow(90000000))
        d = dict(pk="codigo", sk=codigo, estado=accion, identidad=identidad(self.c),
                 vence=self.ahora+120, expira=self.ahora+86400, **datos)
        self.responder(f"{resumen}\nVence en 2 minutos.\n{accion} {codigo}", [*cambios, nuevo(d)])

    def preparar(self, texto):
        lineas = texto.splitlines()
        publicar = lineas[0] != "apartados"
        if not 2 <= len(lineas) <= 21:
            return self.responder("Envía de 1 a 20 piezas.")
        lote = "apartados\n"+"\n".join(x+": venta" for x in lineas[1:]) if publicar else texto
        try:
            precios, solicitudes = apartados.parsear(lote)
            plan = apartados.proponer(precios, solicitudes)
        except ValueError:
            return self.responder("Revisa foto, pieza, precio y orden.")
        if publicar:
            piezas = [nuevo(dict(pk="pieza", sk=clave(f,n), nombre=n, precio_centavos=v,
                                 version=1, estado="disponible")) for (f,n),v in precios.items()]
            return self.proponer("publicar", texto, acciones=piezas, resultado="Publicado.")
        acciones, resumen = [], []
        for alias, cuenta in plan["bolsitas"].items():
            ref = secrets.token_hex(6)
            piezas = []
            for f,n in cuenta["piezas"]:
                p = leer(self.t, "pieza", clave(f,n))
                if p.get("estado") != "disponible" or p["precio_centavos"] != precios[f,n]:
                    return self.responder(f"Revisa disponibilidad y precio de {f} {n}.")
                piezas.append(dict(id=p["sk"], nombre=n, precio_centavos=precios[f,n]))
                cambio = guardar(dict(p, estado="apartada", bolsa=ref, version=p["version"]+1,
                                      fila=plan["fila"].get((f,n), [])), "disponible")
                cambio["Put"].update(ConditionExpression="estado = :previo AND #v = :v",
                                     ExpressionAttributeNames={"#v":"version"})
                cambio["Put"]["ExpressionAttributeValues"][":v"] = p["version"]
                acciones.append(cambio)
            acciones.append(nuevo(dict(pk="bolsa", sk=ref, estado="abierta", piezas=piezas,
                                       total=cuenta["centavos"], identidad=identidad(self.c))))
            resumen.append(f"{alias}\ncerrar {ref}")
        for f,n in plan["revision"]:
            p = leer(self.t, "pieza", clave(f,n))
            if p.get("estado") != "disponible":
                return self.responder("Revisa disponibilidad.")
            acciones.append(guardar(dict(p, estado="revision"), "disponible"))
        self.proponer("confirmar", apartados.vista_previa(texto), acciones=acciones,
                      resultado="Lote confirmado.\n"+"\n".join(resumen))

    def cerrar(self, ref):
        b = leer(self.t, "bolsa", ref) if ref else {}
        if b.get("estado") not in ("abierta","cerrada") or b["identidad"] != identidad(self.c):
            return self.responder("Bolsa no disponible.")
        piezas = [dict(p, precio_centavos=int(p["precio_centavos"])) for p in b["piezas"]]
        pedido = self.woo().pedido(ref, piezas)
        if pedido["estado"] != "pendiente" or pedido["pedido_id"] != b.get("pedido", pedido["pedido_id"]):
            return self.responder("Revisar pedido en Woo.")
        version = secrets.token_hex(8)
        cambio = guardar(dict(b, estado="cerrada", pedido=pedido["pedido_id"], revision=version), b["estado"])
        if not self.permitido(b):
            return self.responder("Pedido guardado. QR bloqueado por tope o configuración.", [cambio])
        nombres = ", ".join(p["nombre"] for p in piezas)
        self.proponer("autorizar", f"{self.c['comercio']} · {ref} · {nombres} · ${pesos(b['total'])} MXN. "
                      "Pago real sin devolución.", [cambio], bolsa=ref, revision=version)

    def permitido(self, b):
        return (self.c.get("habilitar_qr") is True and self.c.get("cuenta") and self.c.get("pey_key")
                and b["total"] == tope_centavos(self.c.get("PEY_MAX_AMOUNT")) == 1)

    def emitir(self, d, usado):
        b = leer(self.t, "bolsa", d["bolsa"])
        if (b.get("estado") != "cerrada" or b["revision"] != d["revision"] or not self.permitido(b)):
            return self.responder("Autorización inválida.")
        previa = guardar(dict(b, estado="incierta"), "cerrada")
        previa["Put"]["ConditionExpression"] += " AND revision = :r"
        previa["Put"]["ExpressionAttributeValues"][":r"] = d["revision"]
        e = dict(self.e, estado="emitiendo")
        if not aplicar(self.t, [usado, previa, guardar(e, "pendiente"),
                limite("qr"+str(self.ahora//60), self.ahora+120, 3),
                limite("dia"+str(self.ahora//86400), self.ahora+172800, 20)]):
            return self.responder("Autorización usada o límite alcanzado.")
        self.e = e
        try:
            qr = Pey(self.c["pey_key"], bank_account_id=self.c["cuenta"]).qr(
                amount=pesos(b["total"]), concept="Bazar "+b["sk"], expiration=600)
            if not isinstance(qr.get("id"), str) or not qr["id"]:
                return
        except Exception:
            return
        imagen = None
        if qr.get("qrImage"):
            try:
                imagen = a_rgb(base64.b64decode(qr["qrImage"].split(",")[-1]))
            except Exception:
                pass
        msg = "QR de "+b["sk"] if imagen else qr.get("qrString") or "QR creado sin imagen, revisa pey."
        self.responder(msg, [nuevo(dict(pk="qr", sk=qr["id"], bolsa=b["sk"])),
            guardar(dict(b, estado="emitida", qr=qr["id"], vence=self.ahora+600), "incierta")],
            **({"imagen":imagen} if imagen else {}))

    def pago(self):
        e = self.e
        qr = leer(self.t, "qr", e["codiQrId"]) if e.get("codiQrId") else {}
        b = leer(self.t, "bolsa", qr["bolsa"]) if qr else {}
        if (e["type"] != "codi.qr.payment_received" or b.get("estado") != "emitida"
                or b["qr"] != e["codiQrId"] or e["centavos"] != b["total"]
                or b["identidad"] != identidad(self.c) or not b["vence"]-600 <= e["firmado"] < b["vence"]
                or e.get("bankAccountId", self.c["cuenta"]) != self.c["cuenta"]):
            return self.responder("Pago sin conciliar. Revisar en pey.")
        sync = dict(e, estado="sincronizar", bolsa=b)
        cambios = [guardar(sync,"pendiente"), guardar(dict(b, estado="pagada", transaccion=e["sk"]), "emitida")]
        for p in b["piezas"]:
            pieza = leer(self.t,"pieza",p["id"])
            if pieza.get("bolsa") != b["sk"]:
                return self.responder("Revisar apartado.")
            cambios.append(guardar(dict(pieza, estado="vendida"), "apartada"))
        if aplicar(self.t, cambios):
            self.e = sync
        else:
            self.responder("Pago sin conciliar. Revisar apartado y transacción en pey.")
