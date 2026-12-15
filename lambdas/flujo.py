import base64
import hashlib
import json
import os
import re
import secrets
from datetime import date
from urllib.parse import urlsplit
import time
from urllib.request import Request

from chicharra import apartados, whatsapp
from chicharra.pey import API_MAX_CENTAVOS, Pey, centavos, pesos, tope_centavos
from chicharra.png import a_rgb
from chicharra.woo import Woo
from lambdas.bazar import aplicar, validar_canal_whatsapp, filas, nuevo, proveedor


def avisar(cfg, texto, imagen=None):
    if validar_canal_whatsapp(cfg) == "kapso":
        base = whatsapp.KAPSO_API
        auth = {"X-API-Key": cfg["kapso_api_key"]}
    else:
        for campo in ("wa_token", "negocio", "titular"):
            if not isinstance(cfg.get(campo), str) or not cfg[campo].strip():
                raise ValueError("Configuración de Meta incompleta")
        base = "https://graph.facebook.com/v23.0"
        auth = {"Authorization": "Bearer "+cfg["wa_token"]}

    def post(ruta, datos, tipo="application/json"):
        url = f"{base}/{cfg['negocio']}/{ruta}"
        req = Request(url, datos, {**auth, "Content-Type": tipo})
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
    campos = [c["titular"], c["negocio"], c["cuenta"], c["comercio"], c["woo_url"]]
    if proveedor(c) == "kapso":
        campos.append("kapso")
    return hashlib.sha256(json.dumps(campos).encode()).hexdigest()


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
            pagada = dict(b, estado="pagada", transaccion=self.e["sk"], woo_pagado=True)
            self.responder(f"Pagada la bolsa {b['sk']} por ${pesos(b['total'])} MXN.",
                           [guardar(pagada, "pagada")])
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
        if texto.startswith("fotos\n"):
            return self.editar(texto, fotos=True)
        if accion == "precio":
            return self.editar(arg)
        if texto in ("qué queda", "que queda", "cierra la venta") or accion == "oculta":
            return self.inventario(texto, arg)
        if accion in ("entrega", "entregas"):
            return self.agenda(accion, arg)
        if accion == "entregar":
            return self.entregar(arg)
        if accion == "cerrar":
            return self.cerrar(arg)
        if accion in ("publicar", "confirmar", "autorizar") and arg.isdigit() and len(arg) == 8:
            d = leer(self.t, "codigo", arg)
            if (d.get("estado") == accion and d["vence"] > self.ahora
                    and d["identidad"] == identidad(self.c)):
                usado = guardar(dict(d, estado="usado"), accion)
                if accion == "autorizar":
                    return self.emitir(d, usado)
                cambios = [usado, *d["acciones"]]
                if accion == "publicar":
                    cambios.append(guardar(dict(pk="tienda", sk="borrador", estado="publicado"), arg))
                return self.responder(d["resultado"], cambios)
        self.responder("Comando o código inválido. Usa catálogo, apartados o cerrar BOLSA.")

    def proponer(self, accion, resumen, cambios=(), **datos):
        codigo = str(10000000+secrets.randbelow(90000000))
        d = dict(pk="codigo", sk=codigo, estado=accion, identidad=identidad(self.c),
                 vence=self.ahora+120, expira=self.ahora+86400, **datos)
        if accion == "publicar":
            cambios = [{"Put": dict(TableName=os.environ["TABLA"],
                                    Item=dict(pk="tienda", sk="borrador", estado=codigo))}]
        self.responder(f"{resumen}\nVence en 2 minutos.\n{accion} {codigo}", [*cambios, nuevo(d)])

    def preparar(self, texto):
        lineas = texto.splitlines()
        publicar = lineas[0] != "apartados"
        if not 2 <= len(lineas) <= 21:
            return self.responder("Envía de 1 a 20 piezas.")
        if publicar:
            return self.catalogo(lineas[1:])
        try:
            precios, solicitudes = apartados.parsear(texto)
            plan = apartados.proponer(precios, solicitudes)
        except ValueError:
            return self.responder("Revisa foto, pieza, precio y orden.")
        acciones, resumen = [], []
        for alias, cuenta in plan["bolsitas"].items():
            ref = secrets.token_hex(6)
            piezas = []
            for f,n in cuenta["piezas"]:
                p = leer(self.t, "pieza", clave(f,n))
                if p.get("estado") != "disponible" or p["precio_centavos"] != precios[f,n]:
                    return self.responder(f"Revisa disponibilidad y precio de {f} {n}.")
                piezas.append(dict(id=p["sk"], nombre=p["nombre"], precio_centavos=precios[f,n]))
                cambio = guardar(dict(p, estado="apartada", bolsa=ref, version=p["version"]+1,
                                      fila=plan["fila"].get((f,n), [])), "disponible")
                cambio["Put"].update(ConditionExpression="estado = :previo AND #v = :v",
                                     ExpressionAttributeNames={"#v":"version"})
                cambio["Put"]["ExpressionAttributeValues"][":v"] = p["version"]
                acciones.append(cambio)
            acciones.append(nuevo(dict(pk="bolsa", sk=ref, estado="abierta", piezas=piezas,
                                       total=cuenta["centavos"], identidad=identidad(self.c))))
            acciones.append(nuevo(dict(pk="agenda", sk=ref, alias=alias, identidad=identidad(self.c),
                                       estado="sin fecha", expira=self.ahora+2592000)))
            resumen.append(f"{alias}\ncerrar {ref}")
        for f,n in plan["revision"]:
            p = leer(self.t, "pieza", clave(f,n))
            if p.get("estado") != "disponible":
                return self.responder("Revisa disponibilidad.")
            acciones.append(guardar(dict(p, estado="revision"), "disponible"))
        self.proponer("confirmar", apartados.vista_previa(texto), acciones=acciones,
                      resultado="Lote confirmado.\n"+"\n".join(resumen))

    def entregar(self, ref):
        b = leer(self.t, "bolsa", ref) if ref else {}
        if b.get("identidad") != identidad(self.c):
            return self.responder("Bolsa no disponible.")
        if b["estado"] == "entregada":
            return self.responder("Ya entregada.")
        if b["estado"] != "pagada" or not b.get("woo_pagado") or not b.get("transaccion"):
            return self.responder("Pago o sincronización pendiente.")
        cambio = guardar(dict(b, estado="entregada", sello=1, entregada_en=self.ahora), "pagada")
        self.responder(f"Bolsa {ref} entregada con un sello.", [cambio])

    def cerrar(self, arg):
        ref, indicado, monto = arg.partition(" descuento ")
        b = leer(self.t, "bolsa", ref) if ref else {}
        if b.get("estado") not in ("abierta", "cotizada", "cerrada") or b["identidad"] != identidad(self.c):
            return self.responder("Bolsa no disponible.")
        try:
            descuento = centavos(monto.removeprefix("$")) if indicado else b.get("descuento", 0)
        except ValueError:
            return self.responder("Revisa el descuento en pesos.")
        if b["estado"] == "abierta":
            if b["total"] - descuento < len(b["piezas"]):
                return self.responder("Deja al menos un centavo por pieza.")
            restante = descuento
            piezas = []
            for p in b["piezas"]:
                rebaja = min(restante, p["precio_centavos"] - 1)
                piezas.append(dict(p, precio_centavos=p["precio_centavos"] - rebaja))
                restante -= rebaja
            b = dict(b, estado="cotizada", subtotal=b["total"], descuento=descuento,
                     total=b["total"] - descuento, piezas=piezas)
            # Woo identifica el pedido por referencia incluso si se pierde su respuesta.
            if not aplicar(self.t, [guardar(b, "abierta")]):
                return self.responder("Ya se cotizó la bolsa. Revisa el cierre.")
        elif descuento != b.get("descuento", 0):
            return self.responder("El descuento ya quedó fijo.")
        piezas = [dict(p, precio_centavos=int(p["precio_centavos"])) for p in b["piezas"]]
        pedido = self.woo().pedido(ref, piezas)
        if pedido["estado"] != "pendiente" or pedido["pedido_id"] != b.get("pedido", pedido["pedido_id"]):
            return self.responder("Revisar pedido en Woo.")
        version = secrets.token_hex(8)
        cambio = guardar(dict(b, estado="cerrada", pedido=pedido["pedido_id"], revision=version), b["estado"])
        resumen = f"Total ${pesos(b['total'])} MXN."
        if descuento:
            resumen = f"Subtotal ${pesos(b['subtotal'])}, descuento ${pesos(descuento)}. "+resumen
        if not self.permitido(b):
            return self.responder(resumen+" Pedido guardado. QR bloqueado por tope o configuración.", [cambio])
        nombres = ", ".join(p["nombre"] for p in piezas)
        self.proponer("autorizar", f"{self.c['comercio']} · {ref} · {nombres} · {resumen} "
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

    def catalogo(self, lineas):
        datos, fotos = [], []
        origen = "https://"+urlsplit(self.c["woo_url"]).hostname
        enlace = self.c.get("catalogo_url") or self.c["woo_url"]
        if not re.fullmatch(re.escape(origen)+r"(?:/[a-zA-Z0-9_./%-]*)?", enlace):
            return self.responder("Revisa el enlace del catálogo en la configuración.")
        for linea in lineas:
            base, _, url = linea.strip().partition(" | ")
            if not url and " https://" in base:
                base, url = base.rsplit(" ", 1)
            if url:
                if (not re.fullmatch(re.escape(origen)+r"/wp-content/uploads/[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp)", url)
                        or ".." in url):
                    return self.responder("Usa una foto pública aprobada de la biblioteca de WordPress.")
            datos.append(base+": venta")
            fotos.append(url)
        try:
            precios, _ = apartados.parsear("apartados\n"+"\n".join(datos))
        except ValueError:
            return self.responder("Revisa el catálogo. Ejemplo: F1 aretes $5")
        piezas, resumen = [], []
        for ((f,n),v), url in zip(precios.items(), fotos, strict=True):
            if v > API_MAX_CENTAVOS:
                return self.responder("Precio fuera del límite de Woo.")
            if not n or len(f) > 12 or len((f+" "+n).encode()) > 200:
                return self.responder("Revisa el número de foto y la pieza.")
            pieza = dict(pk="pieza", sk=clave(f,n), nombre=f+" "+n, precio_centavos=v,
                         version=1, estado="disponible")
            if url:
                pieza["imagen_url"] = url
            piezas.append(nuevo(pieza))
            resumen.append(f"{f} {n} ${pesos(v)}"+(" "+url if url else ""))
        lista = "\n".join(resumen)
        if len(lista)+len(enlace) > 4000:
            return self.responder("Divide el catálogo en lotes más pequeños.")
        self.proponer("publicar", lista, acciones=piezas, lineas=resumen,
                      resultado=f"Publicado.\n{enlace}\n{lista}")

    def editar(self, arg, fotos=False):
        codigo = leer(self.t, "tienda", "borrador").get("estado")
        d = leer(self.t, "codigo", codigo) if codigo else {}
        if (d.get("estado") != "publicar" or d.get("identidad") != identidad(self.c)
                or d["vence"] <= self.ahora or not d.get("lineas")):
            return self.responder("No hay borrador vigente.")
        if fotos:
            urls = {}
            existentes = {linea.split()[0] for linea in d["lineas"]}
            for par in arg.splitlines()[1:]:
                foto, _, url = par.strip().partition(" ")
                foto = foto.upper()
                if foto not in existentes or foto in urls or not url.startswith("https://") or len(url.split()) != 1:
                    return self.responder("Usa una línea por foto del borrador: F1 https://…")
                urls[foto] = url
            lineas = []
            for linea in d["lineas"]:
                foto = linea.split()[0]
                if foto in urls:
                    linea = linea.partition(" https://")[0]+" "+urls[foto]
                lineas.append(linea)
            return self.catalogo(lineas)
        nombre, _, monto = arg.rpartition(" $")
        if not re.fullmatch(r"[0-9]+(?:[.,][0-9]{1,2})?", monto):
            return self.responder("Usa precio F1 aretes $5")
        for i, linea in enumerate(d["lineas"]):
            original, _, resto = linea.partition(" $")
            if original.casefold() == nombre.casefold():
                _, espacio, url = resto.partition(" ")
                d["lineas"][i] = original+" $"+monto+espacio+url
                return self.catalogo(d["lineas"])
        self.responder("Revisa la foto y el nombre de la pieza.")

    def inventario(self, texto, arg):
        disponibles = [p for p in filas(self.t, "pieza") if p.get("estado") == "disponible"]
        if texto.startswith("oculta "):
            disponibles = [p for p in disponibles if p["nombre"].casefold() == arg.casefold()]
            if len(disponibles) != 1:
                return self.responder("No hay una pieza disponible con ese nombre.")
        elif texto != "cierra la venta":
            return self.responder("\n".join(f"{p['nombre']} ${pesos(p['precio_centavos'])}"
                                             for p in disponibles)[:4096] or "No quedan piezas.")
        if len(disponibles) > 98:
            return self.responder("Demasiadas piezas para cerrar de una vez. Oculta algunas primero.")
        cambios = [guardar(dict(p, estado="oculta", version=p["version"]+1), "disponible")
                   for p in disponibles]
        if texto == "cierra la venta":
            cambios.append({"Put": dict(TableName=os.environ["TABLA"],
                                        Item=dict(pk="tienda", sk="borrador", estado="cerrada"))})
        self.responder("Venta cerrada." if texto == "cierra la venta" else "Pieza oculta.", cambios)

    def agenda(self, accion, arg):
        if accion == "entrega":
            ref, _, arg = arg.partition(" ")
        dia, _, punto = arg.partition(" ")
        try:
            dia = date.fromisoformat(dia).isoformat()
        except ValueError:
            return self.responder("Indica fecha AAAA-MM-DD y punto.")
        if accion == "entrega":
            cita = leer(self.t, "agenda", ref) if ref else {}
            if (not re.fullmatch(r"[\w .-]{1,60}", punto) or cita.get("identidad") != identidad(self.c)
                    or cita["expira"] <= self.ahora):
                return self.responder("Revisa bolsa y punto.")
            cambio = guardar(dict(cita, estado=dia, punto=punto), cita["estado"])
            pendiente = {"ConditionCheck": dict(TableName=os.environ["TABLA"], Key=dict(pk="bolsa", sk=ref),
                ConditionExpression="identidad = :id AND estado <> :fin",
                ExpressionAttributeValues={":id": cita["identidad"], ":fin": "entregada"})}
            return self.responder(f"Entrega de {cita['alias']} el {dia} en {punto}.", [pendiente, cambio])
        salida = []
        for cita in filas(self.t, "agenda"):
            if (cita["estado"] != dia or cita["expira"] <= self.ahora or cita["identidad"] != identidad(self.c)
                    or punto and punto.casefold() != cita["punto"].casefold()):
                continue
            b = leer(self.t, "bolsa", cita["sk"])
            if not b:
                continue
            nombres = ", ".join(p["nombre"] for p in b["piezas"])
            salida.append(f"{cita['punto']} · {cita['alias']} · {nombres} · {b['estado']}")
        self.responder("\n".join(salida)[:4096] or "Sin entregas.")
