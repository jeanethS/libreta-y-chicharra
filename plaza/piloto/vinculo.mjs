// Vínculo local entre un punto del modelo y una pieza del catálogo. Sin guardado ni pedidos.
import { filtrar, resolver } from '../publica/catalogo.mjs'

const NARANJA = 0xf97316, VERDE = 0x16a34a
const CSS = `.vinculo{min-width:0;padding:10px;background:#fffffff2;color:#1c1917;
border-radius:10px;font:14px system-ui;display:grid;gap:8px}.vinculo button,.vinculo select{min-height:44px;font:inherit;width:100%}
.vinculo textarea{width:100%;min-height:90px;font:12px monospace}.vinculo [data-rol=aviso]{margin:0;font-size:12px;color:#b45309}`

export function validar({ puesto, pieza, punto }) {
  if (typeof puesto !== 'string' || typeof pieza !== 'string' || !resolver(`#/p/${puesto}/${pieza}`)?.pieza)
    return 'Esa pieza no está en el catálogo demo.'
  if (!Array.isArray(punto) || punto.length !== 3 || !punto.every(Number.isFinite)) return 'El punto no es válido.'
  return null
}

export function instalarVinculos({ canvas, camara, modelo, contenedor, THREE, pintar = () => {} }) {
  const doc = contenedor.ownerDocument
  const el = (tag, rol, props = {}, ...hijos) => {
    const e = doc.createElement(tag)
    e.dataset.rol = rol
    Object.assign(e, props)
    e.append(...hijos)
    return e
  }
  const catalogo = filtrar('', false, true)
  const anotaciones = []
  const pins = []
  let activo = false, pendiente = null, inicio = null

  modelo.geometry.computeBoundingSphere()
  const radio = modelo.geometry.boundingSphere.radius * 0.015
  const poner = (punto, color) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(radio, 12, 8), new THREE.MeshBasicMaterial({ color }))
    p.position.copy(punto)
    modelo.add(p)
    pins.push(p)
    return p
  }

  const opcion = (value, textContent) => el('option', 'opcion', { value, textContent })
  const puestoSel = el('select', 'puesto', { ariaLabel: 'Puesto' }, ...catalogo.map(p => opcion(p.id, p.nombre)))
  const piezaSel = el('select', 'pieza', { ariaLabel: 'Pieza' })
  const llenarPiezas = () => {
    const piezas = catalogo.find(p => p.id === puestoSel.value).piezas
    piezaSel.replaceChildren(...piezas.map(p => opcion(p.id, `${p.id} · ${p.nombre}`)))
    piezaSel.value = piezas[0].id
  }
  puestoSel.value = catalogo[0].id
  llenarPiezas()
  puestoSel.addEventListener('change', llenarPiezas)

  const mensaje = el('p', 'mensaje', { textContent: '' })
  mensaje.setAttribute?.('role', 'status')
  const modo = el('button', 'modo', { type: 'button', textContent: 'Elegir punto en el modelo' })
  const vincular = el('button', 'vincular', { type: 'button', textContent: 'Vincular pieza' })
  const exportar = el('button', 'exportar', { type: 'button', textContent: 'Exportar JSON' })
  const json = el('textarea', 'json', { readOnly: true, ariaLabel: 'Anotaciones en JSON' })
  const panel = el('section', 'panel', { className: 'vinculo', ariaLabel: 'Vincular pieza' },
    el('style', 'css', { textContent: CSS }),
    el('p', 'aviso', { textContent: 'DEMO local: catálogo de ejemplo. Sin pedidos y sin guardado; al recargar se pierde.' }),
    modo, puestoSel, piezaSel, vincular, exportar, json, mensaje)
  contenedor.append(panel)

  modo.addEventListener('click', () => {
    activo = !activo
    modo.textContent = activo ? 'Toca el modelo (clic para salir)' : 'Elegir punto en el modelo'
    mensaje.textContent = activo ? 'Toca un punto del modelo.' : ''
  })
  vincular.addEventListener('click', () => {
    if (!pendiente) { mensaje.textContent = 'Primero elige un punto del modelo.'; return }
    const nueva = { puesto: puestoSel.value, pieza: piezaSel.value, punto: pendiente.punto }
    const error = validar(nueva)
    if (error) { mensaje.textContent = error; return }
    anotaciones.push(nueva)
    pendiente.pin.material.color.set(VERDE)
    pintar()
    pendiente = null
    mensaje.textContent = `Vinculada ${nueva.pieza} de ${nueva.puesto}.`
  })
  exportar.addEventListener('click', () => {
    json.value = JSON.stringify({ version: 1, demo: true, anotaciones }, null, 2)
  })

  const raycaster = new THREE.Raycaster()
  const abajo = e => { inicio = [e.clientX, e.clientY] }
  const arriba = e => {
    const desde = inicio
    inicio = null
    if (!activo || !desde || Math.hypot(e.clientX - desde[0], e.clientY - desde[1]) > 6) return
    const r = canvas.getBoundingClientRect()
    raycaster.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camara)
    const hit = raycaster.intersectObject(modelo, false)[0]
    if (!hit) { mensaje.textContent = 'Ahí no hay modelo.'; return }
    const local = modelo.worldToLocal(hit.point.clone())
    if (pendiente) { modelo.remove(pendiente.pin); pendiente.pin.geometry?.dispose?.(); pendiente.pin.material.dispose?.(); pins.splice(pins.indexOf(pendiente.pin), 1) }
    pendiente = { punto: [local.x, local.y, local.z], pin: poner(local, NARANJA) }
    pintar()
    mensaje.textContent = 'Punto marcado. Elige la pieza y vincula.'
  }
  canvas.addEventListener('pointerdown', abajo)
  canvas.addEventListener('pointerup', arriba)

  return () => {
    canvas.removeEventListener('pointerdown', abajo)
    canvas.removeEventListener('pointerup', arriba)
    pins.forEach(p => { modelo.remove(p); p.geometry?.dispose?.(); p.material.dispose?.() })
    panel.remove()
  }
}
