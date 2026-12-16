import test from 'node:test'
import assert from 'node:assert/strict'
import { fusionarGiro, instalarMovimiento } from './movimiento.mjs'

test('fusiona orientación y tasa del giroscopio', () => {
  assert.ok(Math.abs(fusionarGiro(0, 100, 0.1, 0) - 9.8) < 1e-9)
  assert.equal(fusionarGiro(10, NaN, 0.1, 10), 10)
})

class Nodo {
  constructor(tag) { this.tagName = tag; this.hijos = []; this.attrs = {}; this.oyentes = {}; this.textContent = ''; this.type = '' }
  setAttribute(k, v) { this.attrs[k] = String(v) }
  addEventListener(t, f) { (this.oyentes[t] ??= []).push(f) }
  removeEventListener(t, f) { this.oyentes[t] = (this.oyentes[t] || []).filter(x => x !== f) }
  dispatchEvent(e) { for (const f of this.oyentes[e.type] || []) f(e); return true }
  insertBefore(n, ref) { const i = ref ? this.hijos.indexOf(ref) : -1; i < 0 ? this.hijos.push(n) : this.hijos.splice(i, 0, n) }
  querySelector() { return this.ajustes || null }
  oyentesDe(t) { return (this.oyentes[t] || []).length }
}
class Rango extends Nodo {
  constructor(min, max, value) {
    super('input'); this.min = String(min); this.max = String(max); this.value = String(value)
  }
}
function montar(permisoMovimiento) {
  const ventana = new Nodo('window'), doc = new Nodo('document')
  let permisos = 0
  const pedir = async () => { permisos++; return 'granted' }
  ventana.Event = class { constructor(type) { this.type = type } }
  ventana.setTimeout = () => 0
  ventana.clearTimeout = () => {}
  ventana.DeviceOrientationEvent = { requestPermission: pedir }
  ventana.DeviceMotionEvent = { requestPermission: permisoMovimiento || pedir }
  ventana.geolocation = { getCurrentPosition() { throw new Error('gps') } }
  ventana.localStorage = { setItem() { throw new Error('store') } }
  doc.defaultView = ventana
  doc.hidden = false
  doc.createElement = t => new Nodo(t)
  const dialog = new Nodo('dialog'), controles = new Nodo('div')
  const giro = new Rango(-65, 65, 0), inclinacion = new Rango(8, 82, 32), inicio = new Rango(0, 100, 50)
  controles.ajustes = new Nodo('div')
  dialog.ownerDocument = doc
  dialog.querySelector = () => controles
  controles.querySelectorAll = () => [giro, inclinacion, inicio]
  instalarMovimiento(dialog)
  const [boton, estado] = controles.hijos
  return {
    ventana, doc, dialog, boton, estado, giro, permisos: () => permisos,
    activar: async () => { boton.dispatchEvent({ type: 'click' }); await new Promise(r => setImmediate(r)) },
  }
}

test('el permiso del giroscopio solo llega al tocar', async () => {
  const m = montar()
  assert.equal(m.permisos(), 0)
  assert.equal(m.ventana.oyentesDe('devicemotion'), 0)
  await m.activar()
  assert.equal(m.permisos(), 2)
  m.ventana.dispatchEvent({ type: 'deviceorientation', gamma: 0, beta: 40 })
  m.ventana.dispatchEvent({ type: 'devicemotion', interval: 100, rotationRate: { gamma: 100 } })
  assert.equal(m.giro.value, '10')
  assert.equal(m.boton.attrs['aria-pressed'], 'true')
})

test('si niegan el giroscopio no escucha y avisa en español', async () => {
  const m = montar(async () => 'denied')
  await m.activar()
  assert.equal(m.ventana.oyentesDe('deviceorientation'), 0)
  assert.equal(m.ventana.oyentesDe('devicemotion'), 0)
  assert.equal(m.boton.attrs['aria-pressed'], 'false')
  assert.match(m.estado.textContent, /permiso/)
  assert.equal(m.giro.value, '0')
})

test('al cerrar u ocultar quita orientación y giroscopio', async () => {
  const m = montar()
  await m.activar()
  m.dialog.dispatchEvent({ type: 'close' })
  assert.equal(m.ventana.oyentesDe('deviceorientation'), 0)
  assert.equal(m.ventana.oyentesDe('devicemotion'), 0)
  await m.activar()
  m.doc.hidden = true
  m.doc.dispatchEvent({ type: 'visibilitychange' })
  assert.equal(m.ventana.oyentesDe('devicemotion'), 0)
  m.doc.hidden = false
  await m.activar()
  m.ventana.dispatchEvent({ type: 'pagehide' })
  assert.equal(m.ventana.oyentesDe('devicemotion'), 0)
})
