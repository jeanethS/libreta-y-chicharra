import unittest

from chicharra.apartados import Solicitud, proponer


class ApartadosTest(unittest.TestCase):
    def setUp(self):
        self.precios = {("F1", "1"): 5000, ("F1", "2"): 4500, ("F2", "1"): 8000}

    def test_bolsita_entre_fotos_y_fila(self):
        pedidos = [
            Solicitud("F1", "1", "Laura", 3),
            Solicitud("F1", "1", "Ana", 1),
            Solicitud("F1", "2", "Sofía", 2),
            Solicitud("F2", "1", "Ana", 1),
            Solicitud("F1", "1", "Laura", 4),
        ]
        resultado = proponer(self.precios, pedidos + pedidos)
        self.assertEqual(resultado["bolsitas"], {
            "Ana": {"piezas": [("F1", "1"), ("F2", "1")], "centavos": 13000},
            "Sofía": {"piezas": [("F1", "2")], "centavos": 4500},
        })
        self.assertEqual(resultado["fila"], {("F1", "1"): ["Laura"]})
        self.assertEqual(resultado["revision"], {})

    def test_empate_aislado(self):
        pedidos = [
            Solicitud("F1", "1", "Ana", 1),
            Solicitud("F1", "1", "Laura", 1),
            Solicitud("F1", "2", "Sofía", 2),
        ]
        resultado = proponer(self.precios, pedidos)
        self.assertEqual(resultado["revision"], {("F1", "1"): ["Ana", "Laura"]})
        self.assertEqual(list(resultado["bolsitas"]), ["Sofía"])

    def test_aclaracion_conserva_turno(self):
        pedidos = [
            Solicitud("F1", "1", "Laura", 2),
            Solicitud("F1", None, "Ana", 1, aclaracion="1"),
        ]
        resultado = proponer(self.precios, pedidos)
        self.assertEqual(resultado["bolsitas"]["Ana"]["centavos"], 5000)
        self.assertEqual(resultado["fila"], {("F1", "1"): ["Laura"]})

    def test_sin_orden_verificable_no_gana_por_llegar_antes(self):
        pedidos = [Solicitud("F1", "2", "Ana", None), Solicitud("F1", "2", "Sol", 2)]
        resultado = proponer(self.precios, pedidos)
        self.assertEqual(resultado["bolsitas"], {})
        self.assertIn(("F1", "2"), resultado["revision"])

    def test_rechaza_datos_ambiguos_o_invalidos(self):
        for pedido in [
            Solicitud("F1", "9", "Ana", 1),
            Solicitud("F1", None, "Ana", 1),
            Solicitud("F1", "1", "Ana", 1, aclaracion="2"),
            Solicitud("F1", "1", " ", 1),
            Solicitud("F1", "1", "Ana", True),
        ]:
            with self.subTest(pedido=pedido), self.assertRaises(ValueError):
                proponer(self.precios, [pedido])

    def test_solo_centavos_enteros_positivos(self):
        for precio in (0, -1, 1.5, True):
            with self.subTest(precio=precio), self.assertRaises(ValueError):
                proponer({("F1", "1"): precio}, [Solicitud("F1", "1", "Ana", 1)])


class LoteTest(unittest.TestCase):
    def test_parsear_conserva_precio_y_prioridad(self):
        from chicharra import apartados

        self.assertTrue(hasattr(apartados, "parsear"))
        precios, solicitudes = apartados.parsear("apartados\nF1 verde $1,50: Eva > Ana")
        self.assertEqual(precios, {("F1", "verde"): 150})
        self.assertEqual(solicitudes, [Solicitud("F1", "verde", "Eva", 1),
                                       Solicitud("F1", "verde", "Ana", 2)])
        for texto in ("", "otro\nF1 A $1: Ana", "apartados\nF1 A $2: Ana\ncobra 10"):
            with self.assertRaises(ValueError):
                apartados.parsear(texto)
