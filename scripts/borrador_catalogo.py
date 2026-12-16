"""Prueba local y optativa del borrador de catálogo, separada del bot."""

import urllib.request


class SinRedirecciones(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError('Redirección bloqueada')


def main(argv=None):
    return 0
