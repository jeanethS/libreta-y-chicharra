import unittest
from dataclasses import replace

from lambdas.puestos import SesionVerificada, autorizar


class PuestosTest(unittest.TestCase):
    def setUp(self):
        self.sesion = SesionVerificada("ana", "luna", "dueña", 100)
        self.permisos = {
            ("ana", "luna", "dueña"): set(),
            ("bea", "sol", "dueña"): set(),
            ("ana", "sol", "compradora"): {"b1"},
            ("ana", "sol", "recolectora"): {"b2"},
        }

    def resolver(self, puesto, rol="dueña"):
        return autorizar(self.sesion, self.permisos, puesto, rol, ahora=99)

    def test_rechaza_otro_puesto(self):
        with self.assertRaises(PermissionError):
            self.resolver("sol")
        self.sesion = replace(self.sesion, puesto="sol")
        with self.assertRaises(PermissionError):
            self.resolver("sol")

    def test_fifo_por_puesto(self):
        luna = self.resolver("luna")
        self.sesion = SesionVerificada("bea", "sol", "dueña", 100)
        sol = self.resolver("sol")
        self.assertEqual(luna.grupo_fifo, "PUESTO#luna")
        self.assertNotEqual(luna.grupo_fifo, sol.grupo_fifo)
        self.assertEqual(luna.pieza("F1"), {"pk": "PUESTO#luna#PIEZAS", "sk": "PIEZA#F1"})
        self.assertNotEqual(luna.pieza("F1"), sol.pieza("F1"))
        self.assertNotEqual(luna.bolsa("b1"), sol.bolsa("b1"))

    def test_cambio_de_perfil(self):
        for perfil, propia, ajena in (("compradora", "b1", "b2"), ("recolectora", "b2", "b1")):
            self.sesion = replace(self.sesion, puesto="sol", perfil=perfil)
            with self.assertRaises(PermissionError):
                self.resolver("sol")
            contexto = self.resolver("sol", perfil)
            self.assertEqual(contexto.bolsa(propia), {"pk": "PUESTO#sol#PRIVADO", "sk": "BOLSA#" + propia})
            with self.assertRaises(PermissionError):
                contexto.bolsa(ajena)
            with self.assertRaises(PermissionError):
                contexto.pieza("F1")

    def test_sesion_ausente_vencida_o_revocada(self):
        for sesion in (None, {"perfil": "dueña"}, replace(self.sesion, expira=99)):
            with self.assertRaises(PermissionError):
                autorizar(sesion, self.permisos, "luna", "dueña", ahora=99)
        self.permisos.clear()
        with self.assertRaises(PermissionError):
            self.resolver("luna")

    def test_claves_sin_separadores_inyectados(self):
        with self.assertRaises(ValueError):
            self.resolver("luna").bolsa("b1#CITA")
        with self.assertRaises(ValueError):
            self.resolver("luna").pieza("")
