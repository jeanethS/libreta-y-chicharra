import os
import selectors
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path


class ServidorPlazaTest(unittest.TestCase):
    def test_admite_conexiones_simultaneas(self):
        servidor = Path(__file__).resolve().parents[1] / 'scripts' / 'servidor-plaza.py'
        with tempfile.TemporaryDirectory() as sitio:
            proceso = subprocess.Popen(
                [sys.executable, '-u', str(servidor), sitio],
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
            )
            conexiones = []
            selector = selectors.DefaultSelector()
            try:
                linea = proceso.stdout.readline()
                self.assertTrue(linea.startswith('port '), linea or proceso.stderr.read())
                puerto = int(linea.split()[1])
                os.kill(proceso.pid, signal.SIGSTOP)
                for _ in range(32):
                    conexion = socket.socket()
                    conexion.setblocking(False)
                    conexion.connect_ex(('127.0.0.1', puerto))
                    conexiones.append(conexion)
                    selector.register(conexion, selectors.EVENT_WRITE)
                limite = time.monotonic() + 2
                listas = []
                while len(listas) < 32 and time.monotonic() < limite:
                    for clave, _ in selector.select(timeout=max(0, limite - time.monotonic())):
                        selector.unregister(clave.fileobj)
                        listas.append(clave.fileobj)
                self.assertEqual(len(listas), 32, 'la cola no admite 32 conexiones')
                self.assertTrue(all(s.getsockopt(socket.SOL_SOCKET, socket.SO_ERROR) == 0 for s in conexiones))
            finally:
                os.kill(proceso.pid, signal.SIGCONT) if proceso.poll() is None else None
                for conexion in conexiones:
                    conexion.close()
                selector.close()
                proceso.terminate() if proceso.poll() is None else None
                proceso.communicate(timeout=5)
