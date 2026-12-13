import test from 'node:test'
import assert from 'node:assert/strict'
import { resolver, filtrar, estado, canal } from './catalogo.mjs'

test('fichas_distintas', () => {
  assert.equal(resolver('#/p/aurora/F1').pieza.nombre, 'Cuarzo morado')
  assert.equal(resolver('#/p/sol/F1').pieza.nombre, 'Anillo de sol')
  assert.equal(resolver('#/p/sol/F3'), null)
  assert.equal(resolver('#/p/sol/F1/extra'), null)
  assert.equal(resolver('#/p/sol').puesto.nombre, 'Casa Sol')
})

test('enlace_vendido', () => {
  const { pieza, puesto } = resolver('#/p/aurora/F2')
  assert.equal(estado(pieza, true), 'Vendida')
  assert.ok(puesto.piezas.some(p => estado(p, true) === 'Disponible'))
})

test('canal_por_fecha', () => {
  const { pieza } = resolver('#/p/aurora/F1')
  assert.equal(canal(pieza, new Date('2026-12-14T05:59:59Z')), 'Comentario en la foto')
  assert.equal(canal(pieza, new Date('2026-12-14T06:00:00Z')), 'Mensaje privado')
})

test('filtros por pieza, puesto y disponibilidad sin red', () => {
  assert.equal(filtrar('  ANILLO ', false, true)[0].id, 'sol')
  assert.equal(filtrar('aurora', true, true)[0].piezas.length, 1)
  assert.equal(filtrar('joya ausente', false, true).length, 0)
  assert.equal(filtrar('', true, false).length, 0)
  assert.equal(estado(resolver('#/p/sol/F1').pieza, false), 'Por confirmar')
})

test('recorrido local de la plaza', async () => {
  const {readFile} = await import('node:fs/promises')
  const html = await readFile(new URL('index.html', import.meta.url), 'utf8')
  for (const ruta of ['fila', 'tarjetas', 'entregas', 'red'])
    assert.ok(html.includes('href="../' + ruta + '/"'), ruta)
})
