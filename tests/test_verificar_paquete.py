import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = 'scripts/verificar-paquete.py'
SHA = 'a' * 40


def correr(*args):
    return subprocess.run([sys.executable, SCRIPT, *args], capture_output=True, text=True)


class VerificarPaquete(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.sitio = Path(self.tmp.name) / 'sitio'
        (self.sitio / 'publica').mkdir(parents=True)
        (self.sitio / 'index.html').write_text('Plaza')
        (self.sitio / 'publica' / 'menu.mjs').write_text('export {}')
        (self.sitio / 'revision.txt').write_text(SHA)

    def tearDown(self):
        self.tmp.cleanup()

    def sellar(self):
        r = correr('sellar', str(self.sitio))
        self.assertEqual(r.returncode, 0, r.stderr)

    def test_sella_y_verifica_el_mismo_paquete(self):
        self.sellar()
        manifiesto = (self.sitio / 'paquete.sha256').read_text().splitlines()
        self.assertEqual([l.split('  ')[1] for l in manifiesto],
                         ['index.html', 'publica/menu.mjs', 'revision.txt'])
        r = correr('verificar', str(self.sitio), SHA)
        self.assertEqual(r.returncode, 0, r.stderr)

    def test_rechaza_otra_revision(self):
        self.sellar()
        r = correr('verificar', str(self.sitio), 'b' * 40)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('revisión', r.stderr)

    def test_rechaza_archivo_cambiado(self):
        self.sellar()
        (self.sitio / 'publica' / 'menu.mjs').write_text('export const x = 1')
        r = correr('verificar', str(self.sitio), SHA)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('publica/menu.mjs', r.stderr)

    def test_rechaza_archivo_agregado_o_faltante(self):
        self.sellar()
        (self.sitio / 'extra.js').write_text('')
        self.assertIn('extra.js', correr('verificar', str(self.sitio), SHA).stderr)
        (self.sitio / 'extra.js').unlink()
        (self.sitio / 'index.html').unlink()
        r = correr('verificar', str(self.sitio), SHA)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('index.html', r.stderr)

    def test_no_sella_sin_index_ni_revision(self):
        (self.sitio / 'index.html').unlink()
        r = correr('sellar', str(self.sitio))
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('index.html', r.stderr)
        self.assertFalse((self.sitio / 'paquete.sha256').exists())
        (self.sitio / 'index.html').write_text('Plaza')
        (self.sitio / 'revision.txt').unlink()
        self.assertNotEqual(correr('sellar', str(self.sitio)).returncode, 0)

    def test_no_verifica_sin_manifiesto(self):
        r = correr('verificar', str(self.sitio), SHA)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn('paquete.sha256', r.stderr)


class Flujo(unittest.TestCase):
    def test_pr_verifica_el_paquete_sin_publicarlo(self):
        flujo = Path('.github/workflows/test.yml').read_text()
        pruebas, despliegue = flujo.split('\n  plaza:')
        self.assertIn('verificar-paquete.py sellar', pruebas)
        self.assertIn('download-artifact@', pruebas)
        self.assertNotIn('id-token: write', pruebas)
        self.assertIn('verificar-paquete.py verificar', pruebas)
        self.assertLess(despliegue.index('verificar-paquete.py verificar'), despliegue.index('configure-aws-credentials'))


if __name__ == '__main__':
    unittest.main()
