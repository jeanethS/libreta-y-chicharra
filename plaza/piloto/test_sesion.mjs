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

import { entrar, sesion } from './sesion.mjs'
test('el alta y el acceso regresan a vender sin aceptar destinos ajenos', async t=>{
  const almacen=new Map()
  const ruta=[]
  const antes={location:globalThis.location,history:globalThis.history,sessionStorage:globalThis.sessionStorage,fetch:globalThis.fetch}
  t.after(()=>Object.assign(globalThis,antes))
  Object.assign(globalThis,{
    location:{pathname:'/',hash:'#vender',assign:()=>{}},
    history:{replaceState:(_,__,url)=>ruta.push(url)},
    sessionStorage:{setItem:(k,v)=>almacen.set(k,v),getItem:k=>almacen.get(k),removeItem:k=>almacen.delete(k)}
  })
  for (const destino of ['/#vender','https://otro.example/#vender','//otro.example/']) {
    await entrar(destino==='/#vender')
    const intento=JSON.parse(almacen.get('intento'))
    assert.equal(intento.retorno,'/#vender')
    almacen.set('intento',JSON.stringify({...intento,retorno:destino}))
    location.search='?code=ejemplo&state='+intento.state
    const jwt='x.'+btoa(JSON.stringify({nonce:intento.nonce,exp:Date.now()/1000+60}))+'.x'
    globalThis.fetch=async()=>Response.json({id_token:jwt})
    await sesion()
    assert.equal(ruta.at(-1),destino==='/#vender'?destino:'/')
  }
})
