import {test} from 'node:test'
import assert from 'node:assert/strict'
import {leer, confirmar, liberar, saldo} from './fila.mjs'

test('separa respuestas y ediciones y exige revisar términos dudosos', () => {
  const lote = leer('Sol: Yo pi [editado]\nAutora: lista\nLuz: Mío\nAutora: anotado')
  assert.equal(lote.respuestas.length, 2)
  assert.deepEqual(lote.fila.map(p => p.estado), ['revisar', 'pedido'])
  assert.equal(lote.dudas.length, 1)
  assert.throws(() => confirmar(lote, 0), /revisar/)
  assert.equal(saldo(lote), 3)
})

test('una aclaración conserva el turno y jamás genera dos pedidos', () => {
  const lote = leer('Sol: Yo\nLuz: Yo\nsol: Mío')
  assert.deepEqual(lote.fila.map(p => p.alias), ['Sol', 'Luz'])
  assert.equal(lote.fila[0].estado, 'revisar')
  assert.throws(() => leer('mensaje sin alias'))
  assert.throws(() => leer(''))
})

test('respeta el orden validado, rechaza versiones viejas y conserva saldos por evento', () => {
  const lote = leer('Sol: Yo\nLuz: Yo\nFlor: Mío\nLuna: yo')
  lote.fila.reverse()
  confirmar(lote, 0)
  assert.deepEqual(lote.fila.map(p => p.estado), ['apartado', 'apartado', 'apartado', 'pedido'])
  assert.throws(() => confirmar(lote, 0))
  assert.throws(() => confirmar(lote, 3))
  liberar(lote, 'Luna', 3)
  assert.equal(saldo(lote), 1)
  assert.throws(() => liberar(lote, 'Luna', 4))
  confirmar(lote, 4)
  assert.deepEqual(lote.eventos.map(e => e.saldo), [2,1,0,1,0])
  assert.equal(lote.eventos.at(-1).alias, 'Sol')
  assert.equal(lote.eventos.at(-1).version, 5)
})
