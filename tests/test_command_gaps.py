import os
import re
import tempfile
import unittest
from datetime import date
from unittest.mock import patch

from chicharra import libreta
from chicharra.agente import Agente
from chicharra.registro import abrir, crear_operacion, marcar_operacion
from chicharra.registro import resolver
from chicharra.idioma import monto_dictado


class CommandGapTests(unittest.TestCase):
    def test_monto_dictado_rechaza_combinaciones_ambiguas(self):
        for texto in ("treinta y veinte", "noventa y veintinueve", "cien uno", "ciento"):
            with self.subTest(texto=texto):
                self.assertIsNone(monto_dictado(texto))

    def test_consultas_como_aparecen_en_producto(self):
        for frase, respuesta in (("qué vendí hoy", "Tu corte de hoy"),
                                 ("esta semana", "Total de esta semana"),
                                 ("cuánto llevo del mes", "Este mes llevas")):
            with self.subTest(frase=frase):
                self.assertIn(respuesta, self.agente.responder(frase).texto)

    def test_resolver_creada_sin_id_no_desbloquea_cobros_huerfanos(self):
        op_id = self.incierto()
        self.assertFalse(resolver(self.conn, op_id, "creada"))
        self.assertEqual(self.conn.execute("select estado from operaciones").fetchone()[0], "incierto")
        marcar_operacion(self.conn, op_id, "incierto", transaction_id="")
        self.assertFalse(resolver(self.conn, op_id, "creada"))
        marcar_operacion(self.conn, op_id, "incierto", transaction_id="tx-pey")
        self.assertTrue(resolver(self.conn, op_id, "creada"))

    def setUp(self):
        self.carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(self.carpeta.cleanup)
        self.conn = abrir(os.path.join(self.carpeta.name, "registro.sqlite"))
        self.addCleanup(self.conn.close)
        self.agente = Agente(object(), self.conn, puesto_nombre="Sol", public_url="https://bot.example")

    def codigo(self, resultado):
        encontrado = re.search(r"confirmar ([0-9A-F]{6})", resultado.texto)
        self.assertIsNotNone(encontrado, resultado.texto)
        return encontrado.group(1)

    def incierto(self):
        op = crear_operacion(self.conn, "dueño", "chat", "push", 1, "Venta")
        marcar_operacion(self.conn, op["op_id"], "incierto")
        return op["op_id"]

    def test_frases_de_producto_llegan_al_comando_correcto(self):
        self.assertIn("Revisa el efectivo", self.agente.responder("apunta 50 en efectivo").texto)
        self.assertIn("$180.00", self.agente.responder("apunta ciento ochenta en efectivo").texto)
        for frase in (
            "hazme un cartón de 3 por 100",
            "cartón playeras 100",
            "link de 180",
            "link de ciento ochenta",
            "cobra doscientos cincuenta al 5512345678",
        ):
            with self.subTest(frase=frase):
                self.assertIn("máximo", self.agente.responder(frase).texto.lower())

    def test_numeros_en_nombre_y_telefono_no_se_convierten(self):
        carton = self.agente.responder("cartón Playeras 3 por 100 $0.01")
        self.assertIn("Playeras 3 por 100", carton.texto)
        cobro = self.agente.responder("cobra ciento ochenta al 5512345678")
        self.assertIn("máximo", cobro.texto.lower())
        self.assertNotIn("confirmar", cobro.texto)

    def test_copy_habla_de_cobros_reales_y_conserva_limite_y_no_devolucion(self):
        confirmacion = self.agente.responder("link 0.01").texto.lower()
        limite = self.agente.responder("link 0.02").texto.lower()
        self.assertNotIn("prueba", confirmacion + limite)
        self.assertIn("dinero real", confirmacion)
        self.assertIn("no se devuelven", confirmacion)
        self.assertIn("$0.01", limite)
        self.assertIn("no se devuelven", limite)

    def test_lista_y_resuelve_incierto_solo_despues_del_codigo(self):
        op_id = self.incierto()
        listado = self.agente.responder("inciertos", dueno="dueño", chat="chat").texto
        self.assertIn(op_id, listado)
        self.assertIn("push", listado)

        borrador = self.agente.responder(
            f"resolver {op_id} como fallida", dueno="dueño", chat="chat"
        )
        self.assertEqual(
            self.conn.execute("select estado from operaciones where op_id=?", (op_id,)).fetchone()[0],
            "incierto",
        )
        codigo = self.codigo(borrador)
        self.agente.responder(f"confirmar {codigo}", dueno="otro", chat="chat")
        self.assertEqual(
            self.conn.execute("select estado from operaciones where op_id=?", (op_id,)).fetchone()[0],
            "incierto",
        )
        respuesta = self.agente.responder(f"confirmar {codigo}", dueno="dueño", chat="chat")
        self.assertIn("fallida", respuesta.texto)
        self.assertEqual(
            self.conn.execute("select estado from operaciones where op_id=?", (op_id,)).fetchone()[0],
            "fallida",
        )

    def test_resolver_no_marca_pagado_ni_cambia_una_operacion_que_ya_se_resolvio(self):
        op_id = self.incierto()
        invalido = self.agente.responder(f"resolver {op_id} como pagada")
        self.assertNotIn("confirmar", invalido.texto)
        self.assertEqual(
            self.conn.execute("select estado from operaciones where op_id=?", (op_id,)).fetchone()[0],
            "incierto",
        )

        borrador = self.agente.responder(f"resolver {op_id} como creada")
        codigo = self.codigo(borrador)
        marcar_operacion(self.conn, op_id, "fallida")
        respuesta = self.agente.responder(f"confirmar {codigo}")
        self.assertIn("no cambié nada", respuesta.texto)
        self.assertEqual(
            self.conn.execute("select estado from operaciones where op_id=?", (op_id,)).fetchone()[0],
            "fallida",
        )

    def test_borra_solo_efectivo_con_confirmacion(self):
        libreta.apuntar_efectivo(self.conn, [5000], None)
        esperado = self.conn.execute("select id from efectivo").fetchone()[0]
        with patch.object(libreta, "borrar_ultimo_efectivo", return_value=5000, create=True) as borrar:
            borrador = self.agente.responder("borra el último", dueno="dueño", chat="chat")
            borrar.assert_not_called()
            respuesta = self.agente.responder(
                f"confirmar {self.codigo(borrador)}", dueno="dueño", chat="chat"
            )
        borrar.assert_called_once_with(self.conn, esperado)
        self.assertIn("$50.00", respuesta.texto)
        self.assertIn("efectivo", respuesta.texto.lower())

    def test_borra_el_apunte_confirmado_no_uno_mas_nuevo(self):
        libreta.apuntar_efectivo(self.conn, [5000], None)
        borrador = self.agente.responder("borra el último")
        libreta.apuntar_efectivo(self.conn, [3000], None)
        respuesta = self.agente.responder(f"confirmar {self.codigo(borrador)}")
        self.assertIn("no cambié nada", respuesta.texto)
        self.assertEqual(
            [fila[0] for fila in self.conn.execute("select cents from efectivo order by id")],
            [5000, 3000],
        )

    def test_total_semana_usa_limites_inclusivos(self):
        corte = {"digital": 2000, "efectivo": 3000}
        with (
            patch.object(libreta, "hoy", return_value=date(2026, 11, 18)),
            patch.object(libreta, "corte_periodo", return_value=corte, create=True) as periodo,
        ):
            respuesta = self.agente.responder("total de la semana")
        periodo.assert_called_once_with(self.conn, date(2026, 11, 16), date(2026, 11, 18))
        self.assertIn("$50.00", respuesta.texto)
        self.assertIn("$20.00", respuesta.texto)
        self.assertIn("$30.00", respuesta.texto)

    def test_medidor_y_metricas_usan_el_helper_del_mes(self):
        corte = {"digital": 3000, "efectivo": 7000}
        datos = {"digital": 3000, "efectivo": 7000, "pagos": 4, "incompletos": 2,
                 "codi": 3000, "puestos_activos": 1}
        with (
            patch.object(libreta, "hoy", return_value=date(2026, 11, 18)),
            patch.object(libreta, "corte_periodo", return_value=corte, create=True) as periodo,
            patch.object(libreta, "metricas", return_value=datos, create=True) as metricas,
        ):
            medidor = self.agente.responder("medidor del mes").texto
            reporte = self.agente.responder("métricas").texto
        periodo.assert_called_once_with(self.conn, date(2026, 11, 1), date(2026, 11, 18))
        self.assertEqual(metricas.call_count, 1)
        metricas.assert_called_with(self.conn, date(2026, 11, 18))
        self.assertIn("30.0%", medidor)
        self.assertIn("$30.00", medidor)
        self.assertIn("4 pagos", reporte)
        self.assertIn("2 incompletos", reporte)


if __name__ == "__main__":
    unittest.main()
