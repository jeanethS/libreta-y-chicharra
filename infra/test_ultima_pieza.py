import unittest

from moto import mock_aws

from infra import test_flujo
from lambdas.flujo import leer


class UltimaPieza(unittest.TestCase):
    @mock_aws
    def test_dos_pagos_por_la_misma_pieza(self):
        caso = test_flujo.Flujo()
        self.addCleanup(caso.doCleanups)
        caso.setUp()
        autorizar = caso.cerrar()
        pieza = leer(caso.t, "bolsa", caso.ref)["piezas"][0]["id"]
        self.assertEqual(leer(caso.t, "agenda", caso.ref)["alias"], "Ana")
        self.assertEqual(leer(caso.t, "pieza", pieza)["fila"], ["Laura"])
        caso.Pey.return_value.qr.assert_not_called()
        caso.mandar(autorizar)
        entregar = "entregar " + caso.ref
        self.assertIn("pendiente", caso.mandar(entregar))
        self.assertEqual(leer(caso.t, "pieza", pieza)["estado"], "apartada")

        self.assertIn("Pagada la bolsa", caso.mandar("", transactionId="A", centavos=1))
        self.assertEqual(leer(caso.t, "pieza", pieza)["estado"], "vendida")
        avisos = caso.avisar.call_count
        caso.mandar("", transactionId="A", centavos=1)
        self.assertEqual(caso.avisar.call_count, avisos)
        self.assertIn("Revisar en pey", caso.mandar("", transactionId="B", centavos=1))
        caso.Pey.return_value.qr.assert_called_once()
        caso.Woo.return_value.pagado.assert_called_once()

        self.assertIn("con un sello", caso.mandar(entregar))
        self.assertEqual(caso.mandar(entregar), "Ya entregada.")
        bolsa = leer(caso.t, "bolsa", caso.ref)
        self.assertEqual((bolsa["estado"], bolsa["sello"], bolsa["transaccion"]),
                         ("entregada", 1, "A"))
