"""El bot. WhatsApp y la nota de voz llegan aquí como texto y piden el mismo cobro."""

import base64
import logging
import os
import re
import time
from datetime import timedelta

from chicharra.confirmacion import Confirmaciones
from chicharra.png import a_rgb
from chicharra import apartados, etiquetas, libreta, pedido
from chicharra.pey import PeyError, PeyIncierto, centavos, pesos, telefono_mx, tope_centavos
from chicharra.registro import (aviso, cartones, crear_operacion, listar, marcar_operacion,
                                carton_activo, inciertos, resolver, retirar_carton, tiene_incierto)

log = logging.getLogger("chicharra")

AYUDA = "\n".join((
    "Soy Libreta y Chicharra, el bot de cobros del puesto. Esto entiendo:",
    "- cobra <monto> al <número>: le llega el cobro a su banco",
    "- cobra <monto>: QR de un solo cobro",
    "- qr: QR de un solo cobro del puesto",
    "- link <monto>: link de pago",
    "- cartón <nombre> $<precio>: QR fijo para pegar",
    "- mis cartones / baja cartón <nombre>",
    "- atiende <nombre>: quién está cobrando",
    "- etiquetas: las de persona y las de venta",
    "- etiqueta <nombre> / baja etiqueta <nombre>: etiquetas de venta",
    "- baja persona <nombre>",
    "- cobra 80 #Playeras o link 80 #Playeras: el cobro sale con esa etiqueta de venta",
    "- efectivo 50; 80: apunta efectivo",
    "- corte: lo de hoy",
    "- cuadrar: busca pagos que no avisaron",
    "- apartados: prepara bolsitas y filas sin cobrar",
    "- pedido <qué>: <vecino> <monto>, ...: un link por vecino",
    "- pedido completar: arma los links que faltaron",
    "- entregado <vecino>",
    "- inciertos / resolver <operación> como creada o fallida",
    "- borra el último / total de la semana / medidor del mes / métricas",
    "- guía: cómo se usa",
))

VOZ_SIN_TRANSCRIPCION = (
    "Recibí una nota de voz y todavía no la puedo transcribir. "
    "Escríbeme: cobra 0.01 al 5512345678."
)

TICKET_ILEGIBLE = (
    "Recibí la foto del ticket pero no pude leer el total. "
    "Escríbeme: cobra 0.01 al 5512345678."
)

SIN_REGISTRO = "No hay registro donde guardar la operación, así que no cobro."
INCIERTO = (
    "No sé si el cobro salió: pey no respondió a tiempo. No lo reintento para no cobrar doble. "
    "Revisa con el operador antes de pedirlo otra vez."
)
EN_CURSO = "Hay otro cobro en curso o sin resolver. Espera a que termine antes de pedir otro."
BLOQUEO_INCIERTO = (
    "Tienes un cobro sin resolver: el anterior quedó en duda y pudo haberse creado. "
    "Revísalo con el operador antes de pedir otro, para no cobrar doble."
)
PAUSADOS = (
    "Los cobros están en pausa por ahora. "
    "Los pagos que ya iban en camino se siguen registrando."
)

_COBRA = re.compile(
    r"cobra(?:r|me)?\s+\$?\s*(-?[\d.,]+)\s*(?:pesos?)?\s*(?:a|al)\s*(?:(?:n[uú]mero|cel(?:ular)?|tel[eé]fono)\s*)?([+\d][\d\s-]{8,22})",
    re.IGNORECASE,
)
_COBRA_CANASTA = re.compile(r"^\s*cobra(?:r|me)?\s+\$?\s*(-?[\d.,]+)\s*(?:pesos?)?\s*$", re.IGNORECASE)
_COBRA_DICTADO = re.compile(
    r"cobra(?:r|me)?\s+(.+?)\s+(?:a|al)\s*(?:(?:n[uú]mero|cel(?:ular)?|tel[eé]fono)\s*)?([+\d][\d\s-]{8,22})",
    re.IGNORECASE,
)
_COBRA_CANASTA_DICTADA = re.compile(r"cobra(?:r|me)?\s+(.+)", re.IGNORECASE)
_CONFIRMA = re.compile(r"confirmar\s+([0-9A-F]{6})", re.IGNORECASE)
_LISTA = re.compile(r"qu[eé] se ha cobrado|movimientos|registro", re.IGNORECASE)
_CARTON = re.compile(r"cart[oó]n\s+(.+?)\s+\$\s*(\d+(?:[.,]\d{1,2})?)", re.IGNORECASE)
_CARTON_COTIDIANO = re.compile(r"(?:hazme\s+un\s+)?cart[oó]n(?:\s+de)?\s+(.+)", re.IGNORECASE)
_MIS_CARTONES = re.compile(r"mis\s+cartones", re.IGNORECASE)
_BAJA_CARTON = re.compile(r"baja\s+cart[oó]n\s+(.+)", re.IGNORECASE)
_ATIENDE = re.compile(r"atiende\s+(.+)", re.IGNORECASE)
_EFECTIVO = re.compile(r"efectivo\s+(.+)", re.IGNORECASE)
_APUNTA_EFECTIVO = re.compile(r"apunta\s+(.+?)\s+en\s+efectivo", re.IGNORECASE)
_CORTE = re.compile(r"corte", re.IGNORECASE)
_LINK = re.compile(r"link(?:\s+de)?\s+\$?\s*(.+)", re.IGNORECASE)
_PEDIDO = re.compile(r"pedido(?:\s+(.+))?", re.IGNORECASE)
_ENTREGADO = re.compile(r"entregado\s+(.+)", re.IGNORECASE)
_RESOLVER = re.compile(r"resolver\s+([0-9a-f]{16})\s+(?:como\s+)?(\S+)", re.IGNORECASE)
_GUIA = re.compile(r"gu[ií]a", re.IGNORECASE)
_ETIQUETAS = re.compile(r"etiquetas", re.IGNORECASE)
_ETIQUETA = re.compile(r"etiqueta\s+(.+)", re.IGNORECASE)
_BAJA_ETIQUETA = re.compile(r"baja\s+etiqueta\s+(.+)", re.IGNORECASE)
_BAJA_PERSONA = re.compile(r"baja\s+persona\s+(.+)", re.IGNORECASE)
_GATO = re.compile(r"(.+?)\s+#\s*([^#]+)")  # cobra 80 #Playeras: la etiqueta va al final
SOLO_COBRA_Y_LINK = "La etiqueta con # solo va en cobra y link, por ejemplo: cobra 80 #Playeras"
NO_LINK = "El link de pago no está configurado (falta PUBLIC_URL en HTTPS)."
NO_GUIA = "La guía no está publicada (falta PUBLIC_URL en HTTPS)."
_QR = re.compile(r"\bqr\b", re.IGNORECASE)

AVISO_DINERO = "Este cobro mueve dinero real. Los pagos no se devuelven."
CAMBIO_DESTINO = "Cambió quién recibe el cobro desde que lo pediste. No cobré nada; pídelo de nuevo."
CONCEPTO = "Cobro del puesto"
CANASTA_VENCE = 600  # segundos: la canasta es de un solo cobro, no se queda pegada


class Resultado:
    def __init__(self, texto: str, imagen: bytes | None = None, qr_texto: str | None = None):
        self.texto = texto
        self.imagen = imagen
        self.qr_texto = qr_texto


class Agente:
    def __init__(self, pey, conn, *, max_amount="0.01", reloj=time.monotonic,
                 cobros_activos=True, puesto_nombre=None, puesto_ruta=None, public_url=""):
        self.pey = pey
        self.conn = conn
        self.max_cents = tope_centavos(max_amount)  # None: cobros deshabilitados
        self.cobros_activos = cobros_activos
        self.confirmaciones = Confirmaciones(reloj)
        self.public_url = (public_url or "").rstrip("/")
        self.puesto_nombre = os.environ.get("PUESTO_NOMBRE", "") if puesto_nombre is None else puesto_nombre
        self.puesto_ruta = os.environ.get("PUESTO_RUTA", "") if puesto_ruta is None else puesto_ruta

    def responder(self, texto: str, dueno: str = "local", chat: str = "local") -> Resultado:
        limpio = " ".join((texto or "").split())
        if not limpio:
            return Resultado(AYUDA)
        if apartados.es_lote(texto):
            return Resultado(apartados.vista_previa(texto))
        confirma = _CONFIRMA.fullmatch(limpio)
        if confirma:
            return self._confirmar(confirma.group(1), dueno, chat)
        carton = self._comando_carton(limpio, dueno, chat)
        if carton:
            return carton
        otro = self._comando_libreta(limpio, dueno, chat) or self._comando_etiqueta(limpio)
        if otro:
            return otro
        ped = self._comando_pedido(limpio, dueno, chat)
        if ped:
            return ped
        if _GUIA.fullmatch(limpio):
            return Resultado(self.public_url + "/guia" if self._https() else NO_GUIA)
        gato = _GATO.fullmatch(limpio)
        if gato:
            cuerpo, etiqueta = gato.group(1), gato.group(2).strip()
            link = _LINK.fullmatch(cuerpo)
            if link:
                return self._link(link.group(1), dueno, chat, etiqueta)
            cobro = _COBRA.search(cuerpo)
            if cobro:
                return self.cobrar(cobro.group(2), cobro.group(1), CONCEPTO, dueno=dueno, chat=chat,
                                   etiqueta=etiqueta)
            canasta = _COBRA_CANASTA.fullmatch(cuerpo)
            if canasta:
                return self._qr(dueno, chat, canasta.group(1), "canasta", etiqueta)
            return Resultado(SOLO_COBRA_Y_LINK)
        link = _LINK.fullmatch(limpio)
        if link:
            return self._link(link.group(1), dueno, chat)
        if _LISTA.search(limpio):
            return Resultado(self._lista())
        cobro = _COBRA.search(limpio)
        if cobro:
            return self.cobrar(cobro.group(2), cobro.group(1), CONCEPTO, dueno=dueno, chat=chat)
        cobro = _COBRA_DICTADO.fullmatch(limpio)
        if cobro:
            return self.cobrar(cobro.group(2), cobro.group(1), CONCEPTO, dueno=dueno, chat=chat)
        canasta = _COBRA_CANASTA.search(limpio)
        if canasta:
            return self._qr(dueno, chat, canasta.group(1), "canasta")
        canasta = _COBRA_CANASTA_DICTADA.fullmatch(limpio)
        if canasta and _centavos_monto(canasta.group(1)) is not None:
            return self._qr(dueno, chat, canasta.group(1), "canasta")
        if _QR.search(limpio):
            return self._qr(dueno, chat)
        return Resultado(AYUDA)

    def cobrar(self, telefono, monto, concepto=CONCEPTO, *, dueno="local", chat="local",
               etiqueta=None) -> Resultado:
        """Punto único de entrada del cobro push: valida y deja un borrador por confirmar."""
        if not self.cobros_activos:
            return Resultado(PAUSADOS)
        try:
            cents = _centavos_monto(monto)
            if cents is None:
                raise ValueError
        except ValueError:
            return Resultado("No entendí el monto. Usa pesos con hasta dos decimales, por ejemplo 0.01.")
        tel = telefono_mx(str(telefono))
        if tel is None:
            return Resultado("El celular tiene que ser de 10 dígitos.")
        sin_cobro = self._no_se_puede(cents)
        if sin_cobro:
            return Resultado(sin_cobro)
        if self.pey is None:
            return Resultado(
                f"Entendí: cobrar ${pesos(cents)} al {tel}. Falta PEY_API_KEY, así que no lo envié."
            )
        if self.conn is None:
            return Resultado(SIN_REGISTRO)
        concepto = " ".join(str(concepto or CONCEPTO).split())[:100] or CONCEPTO
        datos = {"tipo": "push", "cents": cents, "telefono": tel, "concepto": concepto, "etiqueta": etiqueta}
        return self._borrador(datos, f"cobrar ${pesos(cents)} MXN al {tel} ({concepto})", dueno, chat)

    def _no_se_puede(self, cents: int) -> str | None:
        if self.max_cents is None:
            return "Los cobros están deshabilitados: PEY_MAX_AMOUNT falta o no es válido (el máximo permitido es $0.01)."
        if cents <= 0 or cents > self.max_cents:
            return (
                f"Ese monto pasa el tope máximo permitido de ${pesos(self.max_cents)}. "
                "Los pagos no se devuelven."
            )
        return None

    def _borrador(self, datos: dict, descripcion: str, dueno, chat) -> Resultado:
        if self.conn is not None and tiene_incierto(self.conn, dueno):
            return Resultado(BLOQUEO_INCIERTO)
        if datos.get("etiqueta"):
            # la etiqueta de venta se crea sola: no mueve dinero, no pide su propia confirmación
            if etiquetas.dada_de_baja(self.conn, "venta", datos["etiqueta"]):
                return Resultado(f"La etiqueta {datos['etiqueta']} está dada de baja. "
                                 f"Para usarla otra vez escribe: etiqueta {datos['etiqueta']}")
            try:
                datos["etiqueta"] = etiquetas.crear(self.conn, "venta", datos["etiqueta"])
            except ValueError as exc:
                return Resultado(str(exc))
            descripcion += f", etiqueta {datos['etiqueta']}"
        datos["destino"] = self._destino()
        if not datos["destino"][1]:
            return Resultado("Verifica la cuenta receptora y configura PUESTO_NOMBRE antes de cobrar.")
        codigo = self.confirmaciones.crear(dueno, chat, datos)
        return Resultado(
            f"Voy a {descripcion}. Recibe: {datos['destino'][1]}. {AVISO_DINERO} "
            f"Para seguir responde: confirmar {codigo}. Vence en 2 minutos."
        )

    def _confirmar(self, codigo: str, dueno, chat) -> Resultado:
        datos = self.confirmaciones.consumir(dueno, chat, codigo)
        if datos is None:
            if not self.cobros_activos:
                return Resultado(PAUSADOS)
            return Resultado("No hay un cobro por confirmar con ese código, o ya venció. Pídelo de nuevo.")
        if datos["tipo"] == "resolver":
            if resolver(self.conn, datos["op_id"], datos["estado"]):
                aclaracion = ", no pagada" if datos["estado"] == "creada" else ""
                return Resultado(f"Operación {datos['op_id']} marcada {datos['estado']}{aclaracion}.")
            return Resultado("La operación ya no está incierta o le falta su id de pey; no cambié nada.")
        if datos["tipo"] == "borrar_efectivo":
            cents = libreta.borrar_ultimo_efectivo(self.conn, datos["efectivo_id"])
            if cents is None:
                return Resultado("El último apunte de efectivo cambió o ya no existe; no cambié nada.")
            return Resultado(f"Borré el último apunte de efectivo: ${pesos(cents)}.")
        if datos["tipo"] == "efectivo":
            total = libreta.apuntar_efectivo(self.conn, datos["cents"], datos["atendio"])
            return Resultado(f"Apuntado. Efectivo de ${pesos(total)} guardado.")
        if not self.cobros_activos:
            return Resultado(PAUSADOS)
        if datos.get("destino") != self._destino():
            return Resultado(CAMBIO_DESTINO)
        sin_cobro = self._no_se_puede(datos["cents"])  # se revalida al consumir
        if sin_cobro or self.conn is None or self.pey is None:
            return Resultado(sin_cobro or SIN_REGISTRO)
        if tiene_incierto(self.conn, dueno):
            return Resultado(BLOQUEO_INCIERTO)
        if datos["tipo"] == "pedido":
            return self._ejecutar_pedido(datos, dueno, chat)
        if datos["tipo"] == "link":
            return self._ejecutar_link(datos, dueno, chat)
        if datos["tipo"] in ("qr", "carton"):
            return self._ejecutar_qr(datos, dueno, chat)
        return self._ejecutar_push(datos, dueno, chat)

    def _destino(self) -> tuple:
        """Cuenta interna y alias público de quien recibe. La cuenta nunca se muestra."""
        return getattr(self.pey, "bank_account_id", None), (self.puesto_nombre or "").strip()

    def _crear(self, datos, dueno, chat):
        cuenta = getattr(self.pey, "bank_account_id", None)
        # El servidor admite un único titular por registro. El teléfono solo vincula el código en memoria.
        if dueno == chat and any(c.isdigit() for c in str(dueno)):
            dueno, chat = "titular", "privado"
        return crear_operacion(self.conn, dueno, chat, datos["tipo"], datos["cents"], datos["concepto"],
                               cuenta, origen=datos.get("origen"), etiqueta=datos.get("etiqueta"))

    def _error_operacion(self, op, exc, accion) -> str:
        if isinstance(exc, PeyIncierto):
            marcar_operacion(self.conn, op["op_id"], "incierto")
            return INCIERTO
        if isinstance(exc, PeyError):
            marcar_operacion(self.conn, op["op_id"], "fallida")
            return f"pey no pudo {accion}: {exc.message}"
        """Algo inesperado entre pey y el registro: la operación no se queda en 'creando'."""
        log.exception("operación %s sin cerrar, queda incierta", op["op_id"])
        marcar_operacion(self.conn, op["op_id"], "incierto")
        return INCIERTO

    def _ejecutar_push(self, datos, dueno, chat) -> Resultado:
        op = self._crear(datos, dueno, chat)
        if op is None:
            return Resultado(EN_CURSO)
        try:
            respuesta = self.pey.push(
                amount=pesos(datos["cents"]),
                phone=datos["telefono"],
                concept=datos["concepto"],
                metadata={"canal": "whatsapp", "puesto": "puesto"},
                num_ref=op["num_ref"],
            )
            pagados = marcar_operacion(self.conn, op["op_id"], "creada",
                                       transaction_id=respuesta.get("transactionId"))
        except Exception as exc:
            error = self._error_operacion(op, exc, "cobrar")
            return Resultado(error)
        folio = respuesta.get("codiId") or respuesta.get("transactionId") or ""
        texto = (
            f"Le mandé el cobro de ${pesos(datos['cents'])} al {datos['telefono']}. "
            f"Le llega una notificación de su banco. Folio {folio}. "
            "Esto no quiere decir que ya pagó: aviso cuando entre el pago."
        )
        for pago in pagados:
            texto += " " + aviso(pago)
        return Resultado(texto)

    def _qr(self, dueno, chat, monto=None, origen=None, etiqueta=None) -> Resultado:
        if not self.cobros_activos:
            return Resultado(PAUSADOS)
        if monto is None:
            cents = self.max_cents or 0
        else:
            try:
                cents = _centavos_monto(monto)
                if cents is None:
                    raise ValueError
            except ValueError:
                return Resultado("No entendí el monto. Usa pesos con hasta dos decimales, por ejemplo 0.01.")
        if self.pey is None:
            return Resultado(
                f"Entendí: QR del puesto por ${pesos(cents)}. "
                "Falta PEY_API_KEY, así que no lo pedí."
            )
        sin_cobro = self._no_se_puede(cents)
        if sin_cobro:
            return Resultado(sin_cobro)
        if self.conn is None:
            return Resultado(SIN_REGISTRO)
        datos = {"tipo": "qr", "cents": cents, "concepto": "Puesto", "etiqueta": etiqueta}
        if origen:
            datos["origen"] = origen
        return self._borrador(datos, f"armar el QR del puesto por ${pesos(cents)} MXN", dueno, chat)

    def _ejecutar_qr(self, datos, dueno, chat) -> Resultado:
        op = self._crear(datos, dueno, chat)
        if op is None:
            return Resultado(EN_CURSO)
        try:
            respuesta = self.pey.qr(
                amount=pesos(datos["cents"]),
                concept=datos["concepto"],
                metadata={"canal": "whatsapp", "puesto": "puesto"},
                num_ref=op["num_ref"],
                expiration=CANASTA_VENCE if datos["tipo"] == "qr" else 0,
            )
            carton = (datos["nombre"], datos["cents"]) if datos["tipo"] == "carton" else None
            pagados = marcar_operacion(self.conn, op["op_id"], "creada", qr_id=respuesta.get("id"),
                                       carton=carton)
        except Exception as exc:
            error = self._error_operacion(op, exc, "armar el QR")
            return Resultado(error)
        if carton:
            texto = (f"Cartón {datos['nombre']} por ${pesos(datos['cents'])}. "
                     "Imprímelo y pégalo en tu cartón. Si no oyes el aviso, escribe «cuadrar» "
                     "y revisa «movimientos» antes de volver a cobrar.")
            for pago in pagados:
                texto += " " + aviso(pago)
            return Resultado(texto, _png(respuesta.get("qrImage")), qr_texto=respuesta.get("qrString"))
        texto = (
            f"QR del puesto por ${pesos(datos['cents'])}. Vale por un cobro y vence en 10 minutos. "
            "Para dejarlo pegado, arma un cartón. Cuando alguien pague, aviso por aquí."
        )
        for pago in pagados:
            texto += " " + aviso(pago)
        return Resultado(texto, _png(respuesta.get("qrImage")), qr_texto=respuesta.get("qrString"))

    def _https(self) -> bool:
        return self.public_url.startswith("https://")

    def _link(self, monto, dueno, chat, etiqueta=None) -> Resultado:
        if not self._https():
            return Resultado(NO_LINK)
        if not self.cobros_activos:
            return Resultado(PAUSADOS)
        try:
            cents = _centavos_monto(monto)
            if cents is None:
                raise ValueError
        except ValueError:
            return Resultado("No entendí el monto. Usa pesos con hasta dos decimales, por ejemplo 0.01.")
        sin_cobro = self._no_se_puede(cents)
        if sin_cobro:
            return Resultado(sin_cobro)
        if self.pey is None:
            return Resultado(f"Entendí: link de pago por ${pesos(cents)}. Falta PEY_API_KEY, así que no lo pedí.")
        if self.conn is None:
            return Resultado(SIN_REGISTRO)
        datos = {"tipo": "link", "cents": cents, "concepto": "Link de pago", "origen": "link",
                 "etiqueta": etiqueta}
        return self._borrador(datos, f"armar un link de pago por ${pesos(cents)} MXN", dueno, chat)

    def _crear_link(self, datos, dueno, chat):
        """Crea la operación y el link en pey. Devuelve (op_id, url, None) o (None, None, texto de error)."""
        if not self._https():
            return None, None, NO_LINK
        op = self._crear(datos, dueno, chat)
        if op is None:
            return None, None, EN_CURSO
        try:
            respuesta = self.pey.link(
                amount=pesos(datos["cents"]),
                referencia=op["num_ref"] or op["op_id"],
                success_url=self.public_url + "/gracias",
                back_url=self.public_url + "/gracias",
            )
            marcar_operacion(self.conn, op["op_id"], "creada", link_id=respuesta.get("id"))
        except Exception as exc:
            error = self._error_operacion(op, exc, "armar el link")
            return None, None, error
        return op["op_id"], respuesta.get("url"), None

    def _ejecutar_link(self, datos, dueno, chat) -> Resultado:
        _, url, error = self._crear_link(datos, dueno, chat)
        if error:
            return Resultado(error)
        return Resultado(
            f"Link de pago por ${pesos(datos['cents'])}. Reenvíaselo al cliente: {url}\n"
            "Se paga una sola vez. Aviso cuando entre el pago."
        )

    def _comando_pedido(self, limpio, dueno, chat) -> Resultado | None:
        m = _ENTREGADO.fullmatch(limpio)
        if m:
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            vecino = m.group(1).strip()
            if pedido.entregar(self.conn, vecino):
                return Resultado(f"Apuntado: le entregaste a {vecino}.")
            return Resultado(f"No encontré a {vecino} en ningún pedido.")
        m = _PEDIDO.fullmatch(limpio)
        if not m:
            return None
        if m.group(1) is None:
            return Resultado(pedido.estado(self.conn) if self.conn is not None else "Todavía no hay registro.")
        if not self._https():
            return Resultado(NO_LINK)
        if not self.cobros_activos:
            return Resultado(PAUSADOS)
        completar = m.group(1).strip().lower() == "completar"
        pendiente = None
        if completar:
            if self.conn is None:
                return Resultado(SIN_REGISTRO)
            pendiente = pedido.con_faltan(self.conn)
            if pendiente is None:
                return Resultado("No hay nada que completar: ningún pedido tiene partes sin link.")
            listo = (pendiente[1], pendiente[2])
        else:
            listo = pedido.parsear(m.group(1))
        if isinstance(listo, str):
            return Resultado(listo)
        descripcion, partes = listo
        for _, cents in partes:
            sin_cobro = self._no_se_puede(cents)
            if sin_cobro:
                return Resultado(sin_cobro)
        if self.pey is None:
            return Resultado("Falta PEY_API_KEY, así que no armé el pedido.")
        if self.conn is None:
            return Resultado(SIN_REGISTRO)
        lista = ", ".join(f"{v} ${pesos(c)}" for v, c in partes)
        total = sum(c for _, c in partes)
        datos = {"tipo": "pedido", "cents": max(c for _, c in partes), "descripcion": descripcion,
                 "partes": [list(p) for p in partes], "pedido_id": pendiente[0] if pendiente else None}
        return self._borrador(
            datos, f"armar {len(partes)} links de pago del pedido {descripcion}: {lista} "
                   f"(total ${pesos(total)} MXN). Es una venta tuya a tus vecinos. No entra al corte de ventas",
            dueno, chat)

    def _ejecutar_pedido(self, datos, dueno, chat) -> Resultado:
        for _, cents in datos["partes"]:
            if self._no_se_puede(cents):  # se revalida todo antes del primer link
                return Resultado(self._no_se_puede(cents))
        pid = datos.get("pedido_id")  # al completar, las partes nuevas van al mismo pedido
        lineas = []
        for i, (vecino, cents) in enumerate(datos["partes"]):
            concepto = f"{datos['descripcion']} · {vecino}"[:100]
            op_id, url, error = self._crear_link(
                {"tipo": "link", "cents": cents, "concepto": concepto, "origen": "pedido"}, dueno, chat)
            if error:
                duda = error == INCIERTO  # el link pudo crearse en pey: no se invita a repetirlo
                if duda:
                    lineas.append(f"{vecino}: en duda, no lo vuelvas a pedir hasta revisarlo. {error}")
                resto = datos["partes"][i + duda:]
                faltan = ", ".join(v for v, _ in resto)
                if resto or pid is not None:
                    pedido.dejar_faltan(self.conn, pid, datos["descripcion"], resto)
                cierre = (f" Faltan: {faltan}. No reintento solo; cuando se resuelva, escribe pedido completar."
                          if faltan else "")
                return Resultado("\n".join(lineas + ([] if duda else [error])) + cierre)
            if pid is None:
                pid = pedido.nuevo(self.conn, datos["descripcion"])
            pedido.agregar_parte(self.conn, pid, vecino, cents, op_id)
            lineas.append(f"{vecino} · ${pesos(cents)} · {url}")
        if pid is not None:
            pedido.dejar_faltan(self.conn, pid, datos["descripcion"], [])
        return Resultado("Pedido listo. Reenvía a cada vecino su link:\n" + "\n".join(lineas))

    def _comando_carton(self, limpio, dueno, chat) -> Resultado | None:
        if _MIS_CARTONES.fullmatch(limpio):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            filas = cartones(self.conn)
            if not filas:
                return Resultado("No tienes cartones activos.")
            return Resultado("Tus cartones:\n" + "\n".join(
                f"- {f['nombre']} ${pesos(f['cents'])}: {f['ventas_hoy']} hoy" for f in filas))
        baja = _BAJA_CARTON.fullmatch(limpio)
        if baja:
            nombre = baja.group(1).strip()
            if self.conn is not None and retirar_carton(self.conn, nombre):
                return Resultado(f"Cartón {nombre} dado de baja. Si alguien aún lo paga, el pago se guarda marcado.")
            return Resultado(f"No encontré un cartón activo que se llame {nombre}.")
        m = _CARTON.fullmatch(limpio)
        if m:
            nombre, monto = m.group(1).strip(), m.group(2)
        else:
            cotidiano = _CARTON_COTIDIANO.fullmatch(limpio)
            if not cotidiano:
                return None
            partes = _partes_carton(cotidiano.group(1).strip())
            if partes is None:
                return Resultado("No entendí el precio del cartón.")
            nombre, monto = partes
        if not self.cobros_activos:
            return Resultado(PAUSADOS)
        cents = _centavos_monto(monto)
        if cents is None:
            return Resultado("No entendí el precio. Usa pesos con hasta dos decimales.")
        sin_cobro = self._no_se_puede(cents)
        if sin_cobro:
            return Resultado(sin_cobro)
        if self.pey is None:
            return Resultado(f"Entendí: cartón {nombre} por ${pesos(cents)}. Falta PEY_API_KEY, así que no lo armé.")
        if self.conn is None:
            return Resultado(SIN_REGISTRO)
        if carton_activo(self.conn, nombre):
            return Resultado(f"Ya tienes un cartón activo que se llama {nombre}. "
                             f"Si lo quieres rehacer, primero escribe: baja cartón {nombre}")
        concepto = " · ".join(p for p in (nombre, self.puesto_nombre, self.puesto_ruta) if p)[:100]
        datos = {"tipo": "carton", "cents": cents, "concepto": concepto, "nombre": nombre}
        return self._borrador(datos, f"armar el cartón {nombre} por ${pesos(cents)} MXN", dueno, chat)

    def _comando_libreta(self, limpio, dueno, chat) -> Resultado | None:
        if limpio.lower() == "inciertos":
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            filas = inciertos(self.conn)
            if not filas:
                return Resultado("No hay operaciones inciertas.")
            return Resultado("Operaciones inciertas. Revísalas en pey antes de resolver:\n" + "\n".join(
                f"- {f['op_id']} · {f['tipo']} · ${pesos(f['amount_cents'])} · {f['created_at']}"
                for f in filas
            ))
        m = _RESOLVER.fullmatch(limpio)
        if m:
            estado = m.group(2).lower()
            if estado not in ("creada", "fallida"):
                return Resultado("Solo puedes resolverla como creada o fallida, nunca como pagada.")
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            op_id = m.group(1).lower()
            if op_id not in {f["op_id"] for f in inciertos(self.conn)}:
                return Resultado("No encontré esa operación entre las inciertas.")
            codigo = self.confirmaciones.crear(
                dueno, chat, {"tipo": "resolver", "op_id": op_id, "estado": estado}
            )
            aclaracion = " (creada no significa pagada)" if estado == "creada" else ""
            return Resultado(
                f"Voy a marcar {op_id} como {estado}{aclaracion}. "
                f"Para seguir responde: confirmar {codigo}."
            )
        if limpio.lower() in ("borra el último", "borra el ultimo"):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            fila = self.conn.execute("select id from efectivo order by id desc limit 1").fetchone()
            if fila is None:
                return Resultado("No hay apuntes de efectivo para borrar.")
            codigo = self.confirmaciones.crear(
                dueno, chat, {"tipo": "borrar_efectivo", "efectivo_id": fila["id"]}
            )
            return Resultado(
                "Solo se borrará el último apunte de efectivo. "
                f"Para seguir responde: confirmar {codigo}."
            )
        m = _ATIENDE.fullmatch(limpio)
        if m:
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            try:
                nombre = libreta.atiende(self.conn, m.group(1))
            except ValueError as exc:
                return Resultado(str(exc).replace("de la etiqueta ", ""))
            return Resultado(f"Atiende {nombre}. Los pagos nuevos se apuntan a su nombre.")
        m = _EFECTIVO.fullmatch(limpio) or _APUNTA_EFECTIVO.fullmatch(limpio)
        if m:
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            cents = [_centavos_monto(x) for x in m.group(1).split(";") if x.strip()]
            if not cents or any(c is None or c <= 0 for c in cents):
                return Resultado("No entendí el efectivo. Escribe por ejemplo: efectivo 50; 80; 35")
            codigo = self.confirmaciones.crear(dueno, chat, {"tipo": "efectivo", "cents": cents,
                                                          "atendio": libreta.atendiendo(self.conn)})
            lineas = "\n".join(f"- ${pesos(c)}" for c in cents)
            return Resultado(f"Revisa el efectivo:\n{lineas}\nTotal ${pesos(sum(cents))}. "
                             f"Aún no está guardado. Para guardarlo responde: confirmar {codigo}.")
        if limpio.lower() == "cuadrar":
            if self.pey is None:
                return Resultado("Falta PEY_API_KEY, no puedo cuadrar contra pey.")
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            fallos: list = []
            sin: list = []
            n = libreta.cuadrar(self.conn, self.pey, fallos, sin)
            partes = ([] if not n and (fallos or sin) else
                      ["Todo cuadra."] if not n else ["Recuperé 1 pago que no había llegado."] if n == 1
                      else [f"Recuperé {n} pagos que no habían llegado."])
            if fallos:
                partes.append(f"Ojo: no pude revisar {len(fallos)} QR, intenta de nuevo.")
            if sin:
                partes.append(f"No pude revisar {len(sin)} cartón{'es' if len(sin) > 1 else ''} "
                              "porque su QR no tiene id.")
            return Resultado(" ".join(partes))
        if limpio.lower() in ("total de la semana", "esta semana"):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            hoy = libreta.hoy()
            desde = hoy - timedelta(days=hoy.weekday())
            c = libreta.corte_periodo(self.conn, desde, hoy)
            return Resultado(
                f"Total de esta semana: ${pesos(c['digital'] + c['efectivo'])}. "
                f"Digital ${pesos(c['digital'])} · efectivo ${pesos(c['efectivo'])}."
            )
        if limpio.lower() in ("medidor del mes", "cuánto llevo del mes", "cuanto llevo del mes"):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            hoy = libreta.hoy()
            c = libreta.corte_periodo(self.conn, hoy.replace(day=1), hoy)
            total = c["digital"] + c["efectivo"]
            porcentaje = c["digital"] * 100 / total if total else 0
            return Resultado(
                f"Este mes llevas ${pesos(c['digital'])} digital de ${pesos(total)} apuntados "
                f"({porcentaje:.1f}%). Solo cuenta lo cobrado con el bot y el efectivo que apuntaste."
            )
        if limpio.lower() in ("métricas", "metricas", "corte breve"):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            hoy = libreta.hoy()
            m = libreta.metricas(self.conn, hoy)
            if limpio.lower() == "corte breve":
                return Resultado(
                    f"CoDi confirmado: ${pesos(m['codi'])}\n"
                    f"Pagos digitales: {m['pagos']}\n"
                    f"Efectivo apuntado: ${pesos(m['efectivo'])}\n"
                    f"Total recibido: ${pesos(m['total'])}"
                )
            total = m["digital"] + m["efectivo"]
            porcentaje = m["codi"] * 100 / total if total else 0
            return Resultado(
                f"Métricas de hoy: {m['pagos']} pagos · ${pesos(m['digital'])} digital · "
                f"${pesos(m['efectivo'])} efectivo · {m['incompletos']} incompletos. "
                f"CoDi: ${pesos(m['codi'])} ({porcentaje:.1f}% de lo registrado). "
                f"Puestos activos en esta instancia: {m['puestos_activos']}."
            )
        if _CORTE.fullmatch(limpio) or limpio.lower() in ("qué vendí hoy", "que vendi hoy"):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            return Resultado(libreta.texto_corte(libreta.corte(self.conn, libreta.hoy())))
        return None

    def _comando_etiqueta(self, limpio) -> Resultado | None:
        if _ETIQUETAS.fullmatch(limpio):
            if self.conn is None:
                return Resultado("Todavía no hay registro.")
            hay = etiquetas.listar(self.conn)
            return Resultado("Personas: " + (", ".join(hay["persona"]) or "ninguna") +
                             "\nVentas: " + (", ".join(hay["venta"]) or "ninguna"))
        crea = _ETIQUETA.fullmatch(limpio)
        baja = _BAJA_ETIQUETA.fullmatch(limpio) or _BAJA_PERSONA.fullmatch(limpio)
        if not crea and not baja:
            return None
        if self.conn is None:
            return Resultado("Todavía no hay registro.")
        if crea:
            try:
                nombre = etiquetas.crear(self.conn, "venta", crea.group(1))
            except ValueError as exc:
                return Resultado(str(exc))
            return Resultado(f"Etiqueta de venta {nombre} lista. Úsala así: cobra 80 #{nombre}")
        clase = "venta" if baja.re is _BAJA_ETIQUETA else "persona"
        nombre = baja.group(1).strip()
        if etiquetas.baja(self.conn, clase, nombre):
            return Resultado(f"Etiqueta {nombre} dada de baja. Las ventas que ya tiene se quedan.")
        return Resultado(f"No encontré una etiqueta de {clase} activa que se llame {nombre}.")

    def _lista(self) -> str:
        if self.conn is None:
            return "Todavía no hay registro."
        filas = listar(self.conn)
        if not filas:
            return "Todavía no entra ningún pago."
        lineas = ["Pagos que ya entraron:"]
        for fila in filas:
            lineas.append(f"- ${fila['amount']} {fila.get('concept') or ''} ({fila['transaction_id']})")
        return "\n".join(lineas)


def atender(entrada: dict, agente: Agente, transcribir=None, leer_imagen=None, *,
            dueno: str = "local", chat: str = "local") -> Resultado | None:
    tipo = entrada.get("tipo")
    if tipo == "audio":
        texto = transcribir(entrada.get("audio_id")) if transcribir else None
        texto = " ".join(texto.split()) if isinstance(texto, str) else None
        if not texto:
            return Resultado(VOZ_SIN_TRANSCRIPCION)
        return agente.responder(texto, dueno=dueno, chat=chat)
    if tipo == "image":
        pie = entrada.get("texto")
        if pie and apartados.es_lote(pie):
            return Resultado(apartados.vista_previa(pie))
        # se dice lo leído y el cobro lo pide la persona por texto: nada va a pey aquí
        try:
            leido = leer_imagen(entrada.get("imagen_id")) if leer_imagen else None
        except Exception:
            leido = None
        if not isinstance(leido, dict) or leido.get("monto") is None:
            return Resultado(TICKET_ILEGIBLE)
        concepto = " ".join(str(leido.get("concepto") or "ticket").split())
        return Resultado(
            f"Leí ${leido['monto']} por {concepto}. "
            f"Para cobrarlo escribe: cobra {leido['monto']} al <teléfono>"
        )
    if tipo == "text":
        return agente.responder(entrada.get("texto") or "", dueno=dueno, chat=chat)
    return None


def _centavos_monto(valor) -> int | None:
    limpio = str(valor or "").strip().lstrip("$").strip()
    try:
        return centavos(limpio)
    except ValueError:
        from chicharra.idioma import monto_dictado

        dictado = monto_dictado(limpio)
        return centavos(dictado) if dictado is not None else None


def _partes_carton(cuerpo: str) -> tuple[str, str] | None:
    palabras = cuerpo.split()
    for i in range(1, len(palabras)):
        monto = " ".join(palabras[i:])
        if _centavos_monto(monto) is None:
            continue
        nombre = " ".join(palabras[:i])
        if re.search(r"(?:^|\s)\d+\s+(?:por|x)\s+.+$", cuerpo, re.IGNORECASE):
            nombre = cuerpo
        return nombre, monto
    return None


def _referencia() -> str:
    return str(int(time.time()))[-7:]


def _png(valor) -> bytes | None:
    """qrImage de pey -> bytes de imagen, o None si no es PNG ni JPEG.

    Acepta base64 suelto o con prefijo data:. Bytes que no son imagen se
    descartan para que el QR salga como texto en vez de una imagen rota."""
    if not isinstance(valor, str) or not valor:
        return None
    if valor.startswith("data:") and "," in valor:
        valor = valor.split(",", 1)[1]
    try:
        datos = base64.b64decode("".join(valor.split()), validate=True)
    except Exception:
        return None
    if datos.startswith(b"\xff\xd8\xff"):
        return datos
    # WhatsApp solo acepta PNG RGB/RGBA de 8 bits; el QR de pey puede venir en 1 bit
    return a_rgb(datos)
