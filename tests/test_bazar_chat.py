import json
import unittest
from unittest.mock import patch

from chicharra.agente import Agente, atender
from chicharra.whatsapp import extraer, extraer_kapso
from tests import test_entrada as meta, test_kapso as kapso


LOTE = """Apartados
F1 morado $50: Ana > Laura > Laura
F1 verde $45: Sofía
F2 collar $80,50: Ana
F3 anillo $35: Luz ? Eva"""


class BazarChat(unittest.TestCase):
    def test_agrupa_fotos_y_separa_la_disputa(self):
        respuesta = Agente(None, None).responder(LOTE).texto
        self.assertIn("Ana · $130.50 · F1 morado, F2 collar", respuesta)
        self.assertIn("Sofía · $45.00 · F1 verde", respuesta)
        self.assertIn("En fila · F1 morado: Laura", respuesta)
        self.assertIn("Revisar · F3 anillo: Eva, Luz", respuesta)
        self.assertEqual(respuesta.count("Laura"), 1)
        self.assertNotIn("$35", respuesta)

    def test_no_procesa_lotes_parciales_ni_comandos_incrustados(self):
        for linea in ("F1 Morado $10: Eva", "F2 dos $0: Eva", "F2 dos $10: Eva >",
                      "F2 dos $2: Ana > Eva ? Luz", "cobra 0.01", "confirmar 123456"):
            with self.subTest(linea=linea):
                texto = "apartados\nF1 morado $50: Ana\n" + linea
                respuesta = Agente(None, None).responder(texto).texto
                self.assertIn("línea 3", respuesta)
                self.assertNotIn("$50.00", respuesta)

    def test_pie_de_foto_de_ambos_proveedores_sin_ocr(self):
        datos = json.loads(meta.evento_imagen("m"))
        datos["entry"][0]["changes"][0]["value"]["messages"][0]["image"]["caption"] = LOTE
        proxy = json.loads(kapso.evento_imagen("k"))
        proxy["message"]["image"]["caption"] = LOTE
        for entrada in (extraer(datos), extraer_kapso(proxy)):
            respuesta = atender(entrada, Agente(None, None), leer_imagen=self.fail)
            self.assertIn("$130.50", respuesta.texto)

    def test_otro_pie_de_foto_sigue_siendo_ticket(self):
        entrada = {"tipo": "image", "imagen_id": "m", "texto": "cobra 0.01"}
        respuesta = atender(entrada, Agente(None, None), leer_imagen=lambda _: {"monto": "7"})
        self.assertIn("Leí $7", respuesta.texto)


class BazarWebhook(meta.Base):
    def test_solo_duena_y_una_respuesta_por_lote(self):
        self.levantar(whatsapp_token="tok", whatsapp_phone_number_id="123")
        enviado = meta.evento(LOTE, para="123")
        with patch("urllib.request.urlopen", return_value=meta._Respuesta(b'{}')) as salida:
            self.assertEqual(self.post(meta.evento(LOTE, de="otro", para="123")), 403)
            self.assertEqual(self.post(enviado), 200)
            self.assertEqual(self.post(enviado), 200)
        salida.assert_called_once()
        self.assertIn("$130.50", meta.textos([salida.call_args.args[0]])[0])
        self.assertEqual(self.pey.pushes, 0)


class LimitesBazar(unittest.TestCase):
    def test_descarta_pie_no_textual(self):
        datos = json.loads(kapso.evento_imagen("k"))
        datos["message"]["image"]["caption"] = 123
        self.assertIsNone(extraer_kapso(datos)["texto"])

    def test_no_envia_respuesta_truncada(self):
        lineas = [f"F{i} a $1:A>B" for i in range(140)]
        lote = "apartados\n" + "\n".join(lineas)
        self.assertLessEqual(len(lote), 2000)
        self.assertLessEqual(len(Agente(None, None).responder(lote).texto), 4096)

    def test_avisa_si_no_caben_todas_las_bolsitas(self):
        lote = "apartados\n" + "\n".join(f"F{i} a $1:{i}>B" for i in range(137))
        self.assertLessEqual(len(lote), 2000)
        self.assertIn("más pequeño", Agente(None, None).responder(lote).texto)
