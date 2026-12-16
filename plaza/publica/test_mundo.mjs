import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { filtrar, resolver } from './catalogo.mjs'
import { enlaces, marcado, sesionTardia, vecino } from './mundo.mjs'

test('puestos reales del catalogo', () => {
  const lista = enlaces(filtrar('', false, true))
  assert.deepEqual(lista.map(p => p.href), ['#/p/aurora', '#/p/sol'])
  for (const puesto of lista) assert.equal(resolver(puesto.href).puesto.nombre, puesto.nombre)
  assert.match(marcado(lista), /href="#\/p\/aurora">Aurora/)
  assert.match(marcado([{ id: 'sol', nombre: 'A&B<C', href: '#/p/sol' }]), /A&amp;B&lt;C/)
})

test('cambia entre enlaces existentes', () => {
  const hrefs = ['#/p/aurora', '#/p/sol']
  assert.equal(vecino(hrefs, '#/p/aurora', 1), '#/p/sol')
  assert.equal(vecino(hrefs, '#/p/sol', 1), '#/p/aurora')
  assert.equal(vecino(hrefs, '#/', -1), '#/p/sol')
  assert.equal(vecino([], '#/p/aurora', 1), '')
})

test('no monta three si ya se limpio', () => {
  const sesion = sesionTardia()
  const tarde = { n: 0, limpiar() { this.n += 1 } }
  sesion.limpiar()
  assert.equal(sesion.tomar(tarde), false)
  assert.equal(tarde.n, 1)
  const viva = sesionTardia()
  const vista = { n: 0, limpiar() { this.n += 1 } }
  assert.equal(viva.tomar(vista), true)
  viva.limpiar()
  assert.equal(vista.n, 1)
  viva.limpiar()
  assert.equal(vista.n, 1)
})

test('three perezoso, fallback y sin red', async () => {
  const mundo = await readFile(new URL('./mundo.mjs', import.meta.url), 'utf8')
  const plaza = await readFile(new URL('./plaza.mjs', import.meta.url), 'utf8')
  assert.match(plaza, /montarMundo/)
  assert.match(mundo, /Tianguis en miniatura/)
  assert.match(mundo, /Puesto anterior/)
  assert.match(mundo, /import\('\/piloto\/three\.module\.js'\)/)
  assert.doesNotMatch(mundo, /^import \* as/m)
  assert.doesNotMatch(mundo, /https?:\/\//)
  assert.match(plaza, /prefers-reduced-motion/)
  assert.match(mundo, /dispose/)
})
