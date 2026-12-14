import test from 'node:test'
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import { productos, buscar, total } from './escaparate.mjs'

test('cada pieza de la tienda tiene foto propia y precio en pesos', async () => {
  assert.equal(productos.length, 12)
  assert.equal(new Set(productos.map(p => p.foto)).size, productos.length)
  for (const pieza of productos) {
    assert.ok(Number.isInteger(pieza.precio) && pieza.precio > 0)
    await access(new URL(pieza.foto, import.meta.url))
  }
})
test('se puede buscar por puesto, detalle y categoría, con o sin acentos', () => {
  assert.deepEqual(buscar('Todo', 'kpop').map(p => p.nombre), ['Set de photocards'])
  assert.equal(buscar('Ropa', 'mezclilla', 'Casa Sol').length, 0)
  assert.equal(buscar('Todo', 'lampara')[0].precio, 320)
  assert.equal(buscar('Todo', '64 gb').length, 1)
})
test('la bolsa suma una sola vez cada pieza', () => {
  const bolsa = new Set([productos[0], productos[1]])
  bolsa.add(productos[0])
  assert.equal(total(bolsa), 2485)
})
