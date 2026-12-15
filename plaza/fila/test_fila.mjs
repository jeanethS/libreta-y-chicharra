import {test} from 'node:test'
import assert from 'node:assert/strict'
import {leer, leerCaptura, textoDetectado, confirmar, liberar, saldo} from './fila.mjs'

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

for (const [entrada, esperado] of [
  ['Sol Pérez: Yo', 'Yo'],
  ['Sol Pérez\nMío', 'Mío'],
  ['Sol Pérez\nYo\n1 h · Me gusta · Responder', 'Yo'],
  ['Sol Pérez: mio', 'Mío'],
  ['Sol Pérez: Yo pi', 'Dudoso'],
  ['Sol Pérez: Yo [editado]', 'Editado'],
  ['Sol Pérez\nYo\nEditado', 'Editado'],
  ['Sol Pérez: Yo\nSOL PÉREZ: Mío', 'Repetido'],
  ['Autora: Anotado\nSol Pérez: Mío', 'Mío'],
  ['Respuesta: Yo\nSol Pérez: teléfono privado', 'Dudoso']
]) test('captura sintética de texto ' + entrada, () => {
  const lote = leerCaptura(entrada, 'B4')
  assert.equal(lote.fila.length, 1)
  assert.deepEqual(lote.fila[0], {alias:'Turno 1', texto:esperado, pieza:'B4', linea:entrada.startsWith('Autora') || entrada.startsWith('Respuesta') ? 2 : 1, estado:'revisar'})
  assert.doesNotMatch(JSON.stringify(lote), /Pérez|privado|Anotado/i)
  assert.throws(() => confirmar(lote, 0), /revisar/)
})

test('conserva el orden, excluye respuestas y rechaza datos incompletos', () => {
  const lote = leerCaptura('Sol: Yo\nRespuesta: Yo\nLuz: Mío', 'A1')
  assert.deepEqual(lote.fila.map(p => p.linea), [1,3])
  assert.equal(lote.respuestas.length, 1)
  assert.throws(() => leerCaptura('Respuesta: Yo', 'A1'))
  assert.throws(() => leerCaptura('Sol\nYo\nLuz', 'A1'))
  assert.throws(() => leerCaptura('Sol: Yo', '1234567890'))
})

test('ordena bloques del detector por posición en la foto', () => {
  const bloque = (rawValue, y) => ({rawValue, boundingBox:{y,x:0}})
  assert.equal(textoDetectado([bloque('Yo',40), bloque('Sol',5)]), 'Sol\nYo')
})
