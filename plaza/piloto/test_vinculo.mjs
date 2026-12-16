import test from 'node:test'
import assert from 'node:assert/strict'
import { instalarVinculos, validar } from './vinculo.mjs'

class El {
  constructor(tag) { this.tag = tag; this.hijos = []; this.oyentes = {}; this.dataset = {}; this.style = {}; this.value = '' }
  append(...n) { this.hijos.push(...n) }
  replaceChildren(...n) { this.hijos = n }
  remove() { this.removido = true }
  addEventListener(t, f) { (this.oyentes[t] ??= []).push(f) }
  removeEventListener(t, f) { this.oyentes[t] = (this.oyentes[t] || []).filter(g => g !== f) }
  emit(t, e = {}) { (this.oyentes[t] || []).forEach(f => f(e)) }
  getBoundingClientRect() { return { left: 0, top: 0, width: 200, height: 100 } }
  buscar(rol) { return this.dataset.rol === rol ? this : this.hijos.map(h => h.buscar?.(rol)).find(Boolean) }
}

function montar(punto = { x: 1, y: 2, z: 3 }) {
  const doc = { createElement: t => new El(t) }
  const contenedor = new El('div'); contenedor.ownerDocument = doc
  const canvas = new El('canvas')
  const hijos = []
  const modelo = {
    geometry: { computeBoundingSphere() { this.boundingSphere = { radius: 10 } } },
    add: o => hijos.push(o), remove: o => hijos.splice(hijos.indexOf(o), 1),
    worldToLocal: v => v,
  }
  const THREE = {
    Raycaster: class { setFromCamera(p) { this.p = p } intersectObject() { return punto ? [{ point: { clone: () => punto } }] : [] } },
    SphereGeometry: class {}, Mesh: class { constructor(g, m) { this.material = m; this.position = { copy: p => Object.assign(this, { pos: p }) } } },
    MeshBasicMaterial: class { constructor() { this.color = { set: c => { this.hex = c } } } },
  }
  const limpiar = instalarVinculos({ canvas, camara: {}, modelo, contenedor, THREE })
  const tocar = (x = 100, y = 50) => { canvas.emit('pointerdown', { clientX: x, clientY: y }); canvas.emit('pointerup', { clientX: x, clientY: y }) }
  return { contenedor, canvas, hijos, limpiar, tocar, rol: r => contenedor.buscar(r) }
}

test('validar acepta solo puesto y pieza del catálogo', () => {
  const punto = [0, 1, 2]
  assert.equal(validar({ puesto: 'aurora', pieza: 'F1', punto }), null)
  assert.equal(validar({ puesto: 'sol', pieza: 'F2', punto }), null)
  assert.match(validar({ puesto: 'aurora', pieza: 'F3', punto }), /catálogo/)
  assert.match(validar({ puesto: 'nada', pieza: 'F1', punto }), /catálogo/)
  assert.match(validar({ puesto: 'aurora', pieza: 'F1', punto: [0, NaN, 1] }), /punto/)
  assert.match(validar({ puesto: 'aurora', pieza: 'F1/../x', punto }), /catálogo/)
})

test('sin modo activo el toque no marca; con modo marca y mantiene el pin en el modelo', () => {
  const m = montar()
  m.tocar()
  assert.equal(m.hijos.length, 0)
  m.rol('modo').emit('click')
  m.canvas.emit('pointerdown', { clientX: 0, clientY: 0 })
  m.canvas.emit('pointerup', { clientX: 90, clientY: 90 })
  assert.equal(m.hijos.length, 0, 'arrastre de cámara no cuenta')
  m.tocar()
  assert.equal(m.hijos.length, 1)
})

test('vincula, rechaza F3 y exporta JSON sin guardar', () => {
  const m = montar()
  m.rol('modo').emit('click'); m.tocar()
  m.rol('pieza').value = 'F3'
  m.rol('vincular').emit('click')
  assert.match(m.rol('mensaje').textContent, /catálogo/)
  m.rol('exportar').emit('click')
  assert.deepEqual(JSON.parse(m.rol('json').value).anotaciones, [])
  m.rol('pieza').value = 'F1'
  m.rol('vincular').emit('click')
  m.rol('exportar').emit('click')
  const sal = JSON.parse(m.rol('json').value)
  assert.equal(sal.demo, true)
  assert.deepEqual(sal.anotaciones, [{ puesto: 'aurora', pieza: 'F1', punto: [1, 2, 3] }])
  assert.equal(m.hijos.length, 1)
})

test('vincular sin punto avisa, y limpiar quita pins, panel y oyentes', () => {
  const m = montar()
  m.rol('vincular').emit('click')
  assert.match(m.rol('mensaje').textContent, /punto/)
  m.rol('modo').emit('click'); m.tocar()
  m.limpiar()
  assert.equal(m.hijos.length, 0)
  assert.equal(m.canvas.oyentes.pointerup.length, 0)
  assert.ok(m.contenedor.hijos[0].removido)
})
