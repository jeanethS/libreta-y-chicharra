import http.client
import json
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from chicharra.ensayo_kapso import servidor
from tests.test_kapso import (
    API_KEY, DUENO, PHONE_ID, WEBHOOK_SECRETO, evento, evento_audio, evento_imagen,
    firma_kapso, textos,
)

RUTA = "/webhooks/whatsapp"


INICIO = "Quiero probar Chicharra"
VISITA = "525500000002"
OTRA = "525500000003"


class BaseEnsayo(unittest.TestCase):
    def setUp(self):
        self.datos = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.dict(os.environ, {
            "WHATSAPP_PROVIDER": "kapso", "KAPSO_API_KEY": API_KEY,
            "KAPSO_PHONE_NUMBER_ID": PHONE_ID, "KAPSO_WEBHOOK_SECRET": WEBHOOK_SECRETO,
            "OWNER_WHATSAPP": DUENO, "HOST": "0.0.0.0", "PORT": "0",
            "REGISTRO_PATH": str(self.datos / "normal.sqlite"),
            "LIMITES_PATH": str(self.datos / "limites-normal.sqlite"),
            "COBROS_ACTIVOS": "1", "PEY_API_KEY": "inutil", "OPENROUTER_API_KEY": "inutil",
        }, clear=True))
        self.salida = self.enterContext(patch("chicharra.server.urllib.request.urlopen"))
        self.pey = self.enterContext(patch("chicharra.server.Pey"))

    def iniciar(self):
        httpd = self.enterContext(servidor(self.datos / "ensayo"))
        self.assertEqual(httpd.server_address[0], "127.0.0.1")
        self.direccion = httpd.server_address
        hilo = threading.Thread(target=httpd.serve_forever, args=(0.02,))
        hilo.start()
        self.addCleanup(hilo.join)
        self.addCleanup(httpd.shutdown)

    def pedir(self, ruta=RUTA, cuerpo=None, metodo="POST"):
        cliente = http.client.HTTPConnection(*self.direccion, timeout=3)
        headers = {}
        if cuerpo:
            headers["X-Webhook-Signature"] = firma_kapso(cuerpo)
            headers["X-Webhook-Event"] = "whatsapp.message.received"
        try:
            cliente.request(metodo, ruta, cuerpo, headers)
            respuesta = cliente.getresponse()
            respuesta.read()
            return respuesta.status
        finally:
            cliente.close()


class EnsayoKapso(BaseEnsayo):
    def test_sin_optar_por_visitas_sigue_privado(self):
        self.iniciar()
        self.assertEqual(self.pedir(cuerpo=evento(INICIO, de=VISITA)), 403)
        self.salida.assert_not_called()

    def test_falla_cerrado_si_falta_configuracion(self):
        for variable in ("WHATSAPP_PROVIDER", "KAPSO_API_KEY", "KAPSO_PHONE_NUMBER_ID",
                         "KAPSO_WEBHOOK_SECRET", "OWNER_WHATSAPP"):
            with self.subTest(variable=variable), patch.dict(os.environ, {variable: ""}):
                with self.assertRaises(ValueError):
                    with servidor(self.datos):
                        pass

    def test_solo_acepta_el_webhook_firmado_del_dueno(self):
        self.iniciar()
        for ruta in ("/health", RUTA):
            self.assertEqual(self.pedir(ruta, metodo="GET"), 404)
        for ruta in ("/webhooks/pey", "/mensaje", "/etiquetas", RUTA + "/"):
            self.assertEqual(self.pedir(ruta), 404)
        self.assertEqual(self.pedir(), 401)
        self.assertEqual(self.pedir(cuerpo=evento("ayuda", de="desconocido")), 403)
        self.assertEqual(self.pedir(cuerpo=evento("ayuda", phone_id="otro")), 200)
        self.salida.assert_not_called()

    def test_ayuda_una_vez_y_cobros_siempre_apagados(self):
        self.iniciar()
        for _ in range(2):
            self.assertEqual(self.pedir(cuerpo=evento("ayuda")), 200)
        self.assertEqual(self.pedir(cuerpo=evento("cobra 0.01", mid="qr")), 200)
        self.assertEqual(self.pedir(cuerpo=evento(f"cobra 0.01 al {DUENO}", mid="push")), 200)
        self.pey.assert_not_called()
        peticiones = [llamada.args[0] for llamada in self.salida.call_args_list]
        self.assertEqual(len(peticiones), 3)
        for peticion in peticiones:
            self.assertTrue(peticion.full_url.startswith("https://api.kapso.ai/"))
        ayuda, qr, push = textos(peticiones)
        self.assertIn("apartados", ayuda)
        for texto in (ayuda, qr, push):
            self.assertIn("sin cobros", texto)
        self.assertIn("pausa", qr)
        self.assertIn("pausa", push)
        self.assertFalse((self.datos / "normal.sqlite").exists())
        self.assertFalse((self.datos / "limites-normal.sqlite").exists())

    def test_sin_modelos_voz_y_foto_sugieren_solo_comandos_del_ensayo(self):
        self.iniciar()
        for cuerpo in (evento_audio("voz"), evento_imagen("foto")):
            self.assertEqual(self.pedir(cuerpo=cuerpo), 200)
        peticiones = [llamada.args[0] for llamada in self.salida.call_args_list]
        self.assertEqual(len(peticiones), 2)
        for texto in textos(peticiones):
            self.assertIn("apartados", texto)
            self.assertNotIn("cobra ", texto)


class VisitasQR(BaseEnsayo):
    def setUp(self):
        super().setUp()
        os.environ["ENSAYO_VISITAS_QR"] = "1"

    def enviar(self, texto, mid, de=VISITA):
        return self.pedir(cuerpo=evento(texto, de=de, mid=mid))

    def respuestas(self):
        return [json.loads(c.args[0].data) for c in self.salida.call_args_list]

    def test_dos_visitas_no_comparten_piezas_ni_acceden_al_agente(self):
        self.iniciar()
        with patch("chicharra.server.atender") as agente:
            self.assertEqual(self.enviar("1", "antes"), 403)
            for comando, mid, de in [
                (INICIO, "inicio", VISITA), (INICIO, "inicio", VISITA),
                (INICIO, "otra", OTRA), ("1", "comida", VISITA), ("2", "joya", OTRA),
                ("pasar", "fila", OTRA), ("simular", "prueba", VISITA),
                ("simular", "otra-prueba", OTRA), ("resumen", "fin", VISITA),
                ("resumen", "otro-fin", OTRA),
            ]:
                self.assertEqual(self.enviar(comando, mid, de), 200)
            for intento in ("corte", "cobra 0.01", "confirmar 123456", "apartados"):
                self.assertEqual(self.enviar(intento, intento), 403)
            agente.assert_not_called()
            self.pey.assert_not_called()
        respuestas = self.respuestas()
        self.assertEqual(len(respuestas), 9)
        self.assertTrue(all(r["text"]["body"].startswith("Ensayo sin cobros.") for r in respuestas))
        self.assertEqual([r["to"] for r in respuestas[-2:]], [VISITA, OTRA])
        for respuesta, nombre, monto in zip(respuestas[-2:], ["Ana", "Luz"], ["$35", "$80"]):
            self.assertIn(nombre, respuesta["text"]["body"])
            self.assertIn(monto, respuesta["text"]["body"])

    def test_entrada_requiere_firma_destino_tipo_id_y_chat_individual(self):
        self.iniciar()
        cuerpo = evento(INICIO, de=VISITA)
        self.assertEqual(self.pedir(cuerpo=evento(INICIO, de=VISITA, phone_id="otro")), 200)
        grupo = json.loads(cuerpo)
        grupo["message"]["group_id"] = "grupo"
        self.assertEqual(self.pedir(cuerpo=json.dumps(grupo).encode()), 200)
        foto = json.loads(evento_imagen("foto", de=VISITA))
        foto["message"]["image"]["caption"] = INICIO
        self.assertEqual(self.pedir(cuerpo=json.dumps(foto).encode()), 403)
        with patch(__name__+".firma_kapso", return_value="invalida"):
            self.assertEqual(self.pedir(cuerpo=cuerpo), 401)
        for texto, mid, de in [(INICIO, "", VISITA), ("hola", "m", VISITA), (INICIO, "x", "nadie")]:
            self.assertEqual(self.enviar(texto, mid, de), 403)
        self.salida.assert_not_called()

    def test_caduca_y_salir_descarta_la_prueba(self):
        self.iniciar()
        with patch("chicharra.ensayo_kapso.monotonic", return_value=30) as reloj:
            self.assertEqual(self.enviar(INICIO, "uno"), 200)
            self.assertEqual(self.enviar("salir", "dos"), 200)
            self.assertEqual(self.enviar("2", "tres"), 403)
            self.assertEqual(self.enviar(INICIO, "cuatro"), 200)
            reloj.return_value += 601
            self.assertEqual(self.enviar("1", "cinco"), 403)
        self.assertEqual(len(self.respuestas()), 3)

    def test_cupo_por_numero_incluso_si_cambia_el_prefijo(self):
        self.iniciar()
        for i in range(18):
            self.assertEqual(self.enviar(INICIO, f"m{i}", "521"+VISITA[2:] if i%2 else VISITA), 200)
        self.assertEqual(len(self.respuestas()), 12)
        self.assertEqual(self.enviar(INICIO, "siguiente", OTRA), 200)
        self.assertEqual(len(self.respuestas()), 13)

    def test_salida_cierra_aun_sin_cupo_para_responder(self):
        self.iniciar()
        for i in range(12):
            self.enviar(INICIO, f"inicio-{i}")
        self.assertEqual(self.enviar("salir", "alto"), 200)
        self.assertEqual(self.enviar("1", "despues"), 403)
        self.assertEqual(len(self.respuestas()), 12)

    def test_repetir_corte_si_falla_el_envio_no_duplica_venta(self):
        self.iniciar()
        for mid, comando in enumerate((INICIO, "1", "simular")):
            self.enviar(comando, str(mid))
        self.salida.side_effect = TimeoutError()
        self.enviar("resumen", "perdido")
        self.salida.side_effect = None
        self.assertEqual(self.enviar("resumen", "otra-vez"), 200)
        self.assertEqual(self.respuestas()[-1], self.respuestas()[-2])

    def test_dos_copias_simultaneas_del_mismo_evento_responden_una_vez(self):
        from concurrent.futures import ThreadPoolExecutor
        self.iniciar()
        with ThreadPoolExecutor(2) as pool:
            estados = list(pool.map(lambda _: self.enviar(INICIO, "compartido"), range(2)))
        self.assertEqual(estados, [200, 200])
        self.assertEqual(len(self.respuestas()), 1)
