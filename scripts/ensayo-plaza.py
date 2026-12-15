"""Puente por stdin del navegador local a una tabla efímera."""
import json
import sys
from unittest.mock import patch
from infra.test_piloto import Piloto
from moto import mock_aws
from lambdas import plaza

with patch("botocore.httpsession.URLLib3Session.send", side_effect=AssertionError("Red externa bloqueada")), mock_aws():
    caso = Piloto()
    try:
        caso.setUp()
        caso.crear()
        for linea in sys.stdin:
            persona, datos = json.loads(linea)
            claims = dict(sub=persona, email=persona+"@example.org", email_verified="true", token_use="id")
            evento = {"requestContext":{"http":{"method":"POST"},
                                        "authorizer":{"jwt":{"claims":claims}}},
                      "body":json.dumps(datos)}
            r = plaza.handler(evento, None)
            print(json.dumps([r["statusCode"], json.loads(r["body"])]), flush=True)
    finally:
        caso.doCleanups()
