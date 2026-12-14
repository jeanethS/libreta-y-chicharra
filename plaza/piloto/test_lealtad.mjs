import test from 'node:test'
import assert from 'node:assert/strict'
import { agrupar, tarjeta } from './lealtad.mjs'

test('separa bolsas, conserva folios antiguos y agrupa piezas del mismo pedido',()=>{
  const filas=[{id:'a',bolsa:'a'},{id:'b'},{id:'c',bolsa:'a'}]
  assert.deepEqual(agrupar(filas),[[filas[1]],[filas[0],filas[2]]])
})
test('cinco sellos muestran beneficio y progreso del siguiente bloque',()=>{
  const html=tarjeta({id:'ab',sellos:5,libres:1,reservados:0,movimientos:[]})
  assert.match(html,/1 disponible/)
  assert.match(html,/5 para/)
})
