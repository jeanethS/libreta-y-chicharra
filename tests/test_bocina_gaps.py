import subprocess
import unittest
from pathlib import Path


CHECKS = Path(__file__).with_name("bocina_checks.cjs")


class BocinaBrowserTest(unittest.TestCase):
    def check(self, scenario):
        result = subprocess.run(
            ["node", str(CHECKS), scenario],
            cwd=CHECKS.parents[1],
            capture_output=True,
            text=True,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_wake_lock_se_activa_y_explica_fallas(self):
        self.check("wake-lock")

    def test_caida_avisa_una_vez_y_recupera_sin_perder_pagos(self):
        self.check("outage")

    def test_modo_discreto_oculta_datos_del_pago(self):
        self.check("discreet")


if __name__ == "__main__":
    unittest.main()
