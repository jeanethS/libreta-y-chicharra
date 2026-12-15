import test from 'node:test'
import assert from 'node:assert/strict'
import { conciliar, solicitar } from './cambios.mjs'

test('otro celular cambió el punto: los campos intactos toman Sur y no hay choque', () => {
  const base = {nombre:'Luna',punto:'Norte',geo:''}
  const r = conciliar(base, {nombre:'Luna',punto:'Sur',geo:''}, {nombre:'Sol',punto:'Norte',geo:''})
  assert.deepEqual(r.valores, {nombre:'Sol',punto:'Sur',geo:''})
  assert.deepEqual(r.choques, [])
})

test('si los dos cambiaron el mismo campo, se pide revisión y se conserva lo escrito', () => {
  const r = conciliar({nombre:'Luna',punto:'Norte'}, {nombre:'Luna',punto:'Sur'}, {nombre:'Luna',punto:'Centro'})
  assert.deepEqual(r.valores, {nombre:'Luna',punto:'Centro'})
  assert.deepEqual(r.choques, ['punto'])
})

test('mismo cambio que el servidor no es choque', () => {
  const r = conciliar({punto:'Norte'}, {punto:'Sur'}, {punto:'Sur'})
  assert.deepEqual(r.choques, [])
})

test('repetir la misma acción reutiliza su identificador; otra acción estrena uno', () => {
  let n = 0
  const nuevo = () => 'id-'+(++n)
  const cambio = {accion:'pieza',puesto:'p',version:2,nombre:'Collar'}
  const a = solicitar(cambio, null, nuevo)
  assert.equal(a.cuerpo.solicitud, 'id-1')
  assert.equal(solicitar({...cambio}, a.pendiente, nuevo).cuerpo.solicitud, 'id-1')
  assert.deepEqual(solicitar({...cambio,version:3}, a.pendiente, nuevo).cuerpo, a.cuerpo)
  assert.equal(solicitar({...cambio,nombre:'Anillo'}, a.pendiente, nuevo).cuerpo.solicitud, 'id-2')
  assert.equal(cambio.solicitud, undefined)
})
