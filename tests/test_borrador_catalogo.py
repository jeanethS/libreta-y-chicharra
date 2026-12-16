import contextlib
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
import wave
from unittest.mock import MagicMock, patch

from scripts import borrador_catalogo as b

DICTADO = 'Tengo tres pares, a treinta y cinco pesos el par'
BORRADOR = {'nombre': 'Aretes de corona', 'cantidad': 3, 'precio_mxn': 35}


def wav(canales=1, ancho=2, hz=16000, segundos=1):
    salida = io.BytesIO()
    with wave.open(salida, 'wb') as f:
        f.setparams((canales, ancho, hz, 0, 'NONE', 'not compressed'))
        f.writeframes(b'\0' * (canales * ancho * hz * segundos))
    return salida.getvalue()


class BorradorCatalogoTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.foto = Path(self.temp.name) / 'ejemplo.jpg'
        self.foto.write_bytes(b'\xff\xd8\xff\xe0ejemplo\xff\xd9')
        self.audio = Path(self.temp.name) / 'ejemplo.wav'
        self.audio.write_bytes(wav())
        self.args = ['--foto', str(self.foto), '--audio', str(self.audio), '--dictado', DICTADO]

    def ejecutar(self, contenido=None, enviar=True, error=None, llave='clave-ficticia', raw=None):
        respuesta = MagicMock(status=200)
        respuesta.read.return_value = json.dumps({'choices': [{'finish_reason': 'stop',
            'message': {'content': contenido or json.dumps(BORRADOR)}}]}).encode()
        if raw is not None:
            respuesta.read.return_value = raw
        opener = MagicMock()
        opener.open.return_value.__enter__.return_value = respuesta
        opener.open.side_effect = error
        salida = io.StringIO()
        with patch.dict(os.environ, {'OPENROUTER_API_KEY': llave}, clear=True), \
                patch.object(b.urllib.request, 'build_opener', return_value=opener), \
                contextlib.redirect_stdout(salida), contextlib.redirect_stderr(salida):
            codigo = b.main(self.args + (['--enviar-ejemplo'] if enviar else []))
        return codigo, salida.getvalue(), opener

    def test_seco_no_consulta_y_envio_es_fijo(self):
        codigo, texto, opener = self.ejecutar(enviar=False)
        self.assertEqual(codigo, 0)
        opener.open.assert_not_called()
        codigo, texto, opener = self.ejecutar()
        self.assertEqual(codigo, 0)
        self.assertIn('Borrador para revisar', texto)
        req = opener.open.call_args.args[0]
        cuerpo = json.loads(req.data)
        self.assertEqual(req.full_url, 'https://openrouter.ai/api/v1/chat/completions')
        self.assertEqual(cuerpo['model'], 'meta/muse-ember-1.1:free')
        self.assertEqual(cuerpo['provider'], {'allow_fallbacks': False,
            'max_price': {'prompt': 0, 'completion': 0}})
        self.assertEqual(cuerpo['max_tokens'], 2048)
        self.assertEqual(cuerpo['reasoning'], {'effort': 'low', 'exclude': True})
        self.assertEqual(cuerpo['response_format'], {'type': 'json_object'})
        self.assertIn('Chicharra', req.get_header('User-agent'))
        self.assertNotIn('clave-ficticia', req.data.decode() + texto)
        self.assertEqual(opener.open.call_args.kwargs['timeout'], 20)
        contenido = cuerpo['messages'][1]['content']
        self.assertNotIn(DICTADO, req.data.decode())
        self.assertEqual([p['type'] for p in contenido], ['image_url', 'input_audio'])
        self.assertTrue(contenido[0]['image_url']['url'].startswith('data:image/jpeg;base64,'))
        self.assertEqual(contenido[1]['input_audio']['format'], 'wav')
        self.assertEqual(b.base64.b64decode(contenido[1]['input_audio']['data']), self.audio.read_bytes())

    def test_wav_valido_e_invalido(self):
        self.audio.write_bytes(wav(hz=22050))
        self.assertEqual(self.ejecutar()[0], 0)
        for audio in [b'no wav', wav()[:-2], wav(segundos=0), wav(segundos=31),
                      wav(canales=2), wav(ancho=1), wav(hz=44100), b'x' * 2097153]:
            with self.subTest(tamano=len(audio)):
                self.audio.write_bytes(audio)
                codigo, _, opener = self.ejecutar()
                self.assertEqual(codigo, 1)
                opener.open.assert_not_called()

    def test_falta_clave_y_respuestas_excesivas_o_incompletas(self):
        codigo, _, opener = self.ejecutar(llave='')
        self.assertEqual(codigo, 1)
        opener.open.assert_not_called()
        for raw in [b'x' * 16385, b'{}', b'{', b'{"choices":[]}']:
            self.assertEqual(self.ejecutar(raw=raw)[0], 1)
        truncada = json.dumps({'choices': [{'finish_reason': 'length',
            'message': {'content': json.dumps(BORRADOR)}}]}).encode()
        self.assertEqual(self.ejecutar(raw=truncada)[0], 1)

    def test_dictado_ambiguo_o_foto_invalida_no_envian(self):
        for dictado in ['Tengo varios pares', 'Tengo 3 pares a 0 pesos el par',
                        'Tengo 51 pares a 35 pesos el par', DICTADO + ' o 40']:
            with self.subTest(dictado=dictado):
                self.args[-1] = dictado
                codigo, _, opener = self.ejecutar()
                self.assertEqual(codigo, 1)
                opener.open.assert_not_called()
        self.args[-1] = DICTADO
        for foto in [b'no es jpg', b'\xff\xd8\xff' + b'x' * (2 * 1024 * 1024)]:
            self.foto.write_bytes(foto)
            self.assertEqual(self.ejecutar()[0], 1)

    def test_rechaza_cifras_inventadas_y_json_no_estricto(self):
        casos = [dict(BORRADOR, cantidad=True), dict(BORRADOR, precio_mxn=36),
                 dict(BORRADOR, cantidad=3.0), dict(BORRADOR, extra='x'),
                 dict(BORRADOR, nombre=''), dict(BORRADOR, nombre='<script>')]
        textos = [json.dumps(c) for c in casos] + ['```json\n{}\n```',
            '{"nombre":"x","cantidad":2,"cantidad":3,"precio_mxn":35}']
        for texto in textos:
            with self.subTest(texto=texto):
                self.assertEqual(self.ejecutar(texto)[0], 1)

    def test_apocopes_en_cantidad_y_precio(self):
        for cantidad, palabra in [(1, 'un'), (21, 'veintiún'), (31, 'treinta y un'), (41, 'cuarenta y un')]:
            with self.subTest(palabra=palabra):
                self.args[-1] = f'Tengo {palabra} pares, a {palabra} pesos el par'
                contenido = json.dumps(dict(BORRADOR, cantidad=cantidad, precio_mxn=cantidad))
                self.assertEqual(self.ejecutar(contenido)[0], 0)

    def test_nombre_solo_describe_aspecto_sin_cifras_ni_precio(self):
        for nombre in ['Aretes a 500 pesos', 'Aretes de plata 925', 'Tres pares de aretes',
                       'Aretes a quinientos', 'Quinientas coronas', 'Aretes a treinta y cinco pesos',
                       'Aretes de corona en oferta', 'Aretes a ５００ MXN']:
            with self.subTest(nombre=nombre):
                codigo, texto, _ = self.ejecutar(json.dumps(dict(BORRADOR, nombre=nombre)))
                self.assertEqual(codigo, 1)
                self.assertNotIn('Borrador para revisar', texto)
        nombre = 'Aretes dorados con forma de corona'
        self.assertEqual(self.ejecutar(json.dumps(dict(BORRADOR, nombre=nombre)))[0], 0)

    def test_fallo_no_filtra_ni_reintenta_y_rechaza_redireccion(self):
        codigo, texto, opener = self.ejecutar(error=TimeoutError('clave-ficticia'))
        self.assertEqual(codigo, 1)
        self.assertNotIn('clave-ficticia', texto)
        self.assertEqual(opener.open.call_count, 1)
        with self.assertRaises(ValueError):
            b.SinRedirecciones().redirect_request(None, None, 302, '', {}, 'https://otro')
