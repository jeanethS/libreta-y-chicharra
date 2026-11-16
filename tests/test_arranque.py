import unittest
from unittest.mock import patch


class ArranqueTests(unittest.TestCase):
    def test_mantenimiento_inicia_y_se_detiene_junto_al_servidor(self):
        from chicharra import server
        with patch.object(server, "servir") as servir, patch.object(server, "Thread", create=True) as hilo:
            server.main()
        hilo.assert_called_once()
        hilo.return_value.start.assert_called_once()
        servir.return_value.server_close.assert_called_once()
