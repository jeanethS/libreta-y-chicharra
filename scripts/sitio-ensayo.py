"""Sirve el paquete de Plaza en local para las dos sesiones de Chrome."""

import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Sitio(ThreadingHTTPServer):
    # Las dos ventanas piden módulos y fotos a la vez al abrir el catálogo.
    request_queue_size = 64


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=sys.argv[1])
    with Sitio(("127.0.0.1", 0), handler) as sitio:
        print(sitio.server_port, flush=True)
        sitio.serve_forever()
