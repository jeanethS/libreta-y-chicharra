import functools
import http.server
import sys

class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 128


handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1])
server = Servidor(('127.0.0.1', 0), handler)
print('port', server.server_address[1], flush=True)
server.serve_forever()
