import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { proyectar } from './grafo.mjs'

const pieza = (id, extra) => ({ id, nombre: 'Cuarzo', precio: 100, ...extra })
const pedido = (id, puesto, estado, extra) => ({ id, puesto, pieza: 'F1', estado, ...extra })

test('solo enlaza el pedido confirmado del mismo tenant', () => {
  const a = pieza('F1', { tenant: 't1' })
  const b = pieza('F1', { tenant: 't2' })
  const pa = { id: 'pa', nombre: 'Sol', tenant: 't1', piezas: [a] }
  const pb = { id: 'pb', nombre: 'Luna', tenant: 't2', piezas: [b] }
  const bien = pedido('c1', 'pa', 'confirmado', { tenant: 't1' })
  const cruce = pedido('c2', 'pa', 'confirmado', { tenant: 't2' })
  const ajeno = pedido('c3', 'pz', 'confirmado', { tenant: 't9' })
  const filas = proyectar({ puestos: [pa, pb], piezas: [a, b], pedidos: [bien, cruce, ajeno] })
  assert.equal(filas.length, 1)
  assert.equal(filas[0].puesto, pa)
  assert.equal(filas[0].pieza, a)
  assert.equal(filas[0].pedido, bien)
})

test('un id de puesto o de pieza que no cuadra no arma fila', () => {
  const a = pieza('F1', { puesto: 'pa' })
  const otra = pieza('F1', { puesto: 'pb' })
  const pa = { id: 'pa', nombre: 'Sol', piezas: [a] }
  const pb = { id: 'pb', nombre: 'Luna', piezas: [otra] }
  const pedidos = [
    pedido('x', 'no-existe', 'confirmado'),
    pedido('y', 'pa', 'confirmado', { pieza: 'F9' }),
    { id: 'z', puesto: 'pa', pieza: 'F1', estado: 'confirmado' },
  ]
  const filas = proyectar({ puestos: [pa, pb], piezas: [a, otra], pedidos })
  assert.equal(filas.length, 1)
  assert.equal(filas[0].pieza, a)
  assert.notEqual(filas[0].pieza, otra)
  assert.equal(filas[0].pedido, pedidos[2])
})

test('en una mezcla de estados queda solo el confirmado, sin copia a disco', () => {
  const a = pieza('F1')
  const pa = { id: 'pa', nombre: 'Sol', piezas: [a] }
  const pedidos = ['solicitado', 'confirmado', 'entregado', 'liberado'].map((estado, i) =>
    pedido('p' + i, 'pa', estado))
  const filas = proyectar({ puestos: [pa], piezas: [a], pedidos })
  assert.equal(filas.length, 1)
  assert.equal(filas[0].pedido, pedidos[1])
  assert.equal(filas[0].puesto, pa)
  const src = readFileSync(new URL('./grafo.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /writeFile|appendFile|localStorage|indexedDB|createWriteStream/)
  assert.equal(proyectar(null).length, 0)
  assert.equal(proyectar({ puestos: pa, pedidos: {} }).length, 0)
})

test('dos bazares pueden reutilizar el mismo id de puesto y pieza', () => {
  const puestos = ['sol','luna'].map(tenant => ({ id:'p', tenant, piezas:[pieza('F1',{tenant})] }))
  const pedidos = ['sol','luna','otro'].map(tenant => pedido(tenant,'p','confirmado',{tenant}))
  const filas = proyectar({puestos, pedidos})
  assert.deepEqual(filas.map(f => [f.pedido.tenant, f.puesto.tenant, f.pieza.tenant]),
    [['sol','sol','sol'], ['luna','luna','luna']])
})
