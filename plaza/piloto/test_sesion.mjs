import test from 'node:test'
import assert from 'node:assert/strict'
import { validar, desafio } from './sesion.mjs'

test('la respuesta corresponde al navegador y a su intento de acceso', async () => {
  const transaccion = {state:'uno',nonce:'dos',instante:Date.now()}
  const jwt='x.'+btoa(JSON.stringify({nonce:'dos',exp:Date.now()/1000+60}))+'.x'
  assert.ok(validar(transaccion,'uno',jwt))
  assert.throws(()=>validar(transaccion,'otro',jwt))
  assert.throws(()=>validar({...transaccion,nonce:'otro'},'uno',jwt))
  assert.throws(()=>validar({...transaccion,instante:1},'uno',jwt))
  assert.equal(await desafio('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
})

import { retorno } from './sesion.mjs'
test('la sesión regresa al origen del piloto sin aceptar dominios ajenos',()=>{
  const aws='https://plaza.d1f5xx56p4e02g.amplifyapp.com'
  assert.equal(retorno(aws),aws+'/')
  assert.equal(retorno(aws+'.example.org'),'https://bazar-chicharra.vercel.app/')
})
