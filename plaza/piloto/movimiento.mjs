// Inclinar el teléfono mueve "Girar" e "Inclinar" del mapa. Es opcional: los sliders siguen mandando.
// Las lecturas del sensor solo se usan para mover los sliders; no se guardan ni se envían.
// Con giroscopio, Girar mezcla la orientación y la tasa del evento. 0.98 sigue al giro y 0.02 corrige deriva.
const ESPERA_MS = 2000
const SIN_SENSOR = 'No pudimos usar el sensor de movimiento. Usa los controles de abajo.'
const SIN_PERMISO = 'Sin permiso de movimiento. Usa los controles de abajo.'

export function fusionarGiro(orientacion, tasa, dt, previo) {
  if (![orientacion, tasa, dt, previo].every(Number.isFinite) || dt <= 0) return orientacion
  return (previo + tasa * dt) * 0.98 + orientacion * 0.02
}

export function instalarMovimiento(dialog) {
  const controles = dialog.querySelector('.controles')
  const doc = dialog.ownerDocument
  const win = doc.defaultView
  if (!controles || !win) return
  const [giro, inclinacion] = controles.querySelectorAll('input[type="range"]')
  const boton = doc.createElement('button')
  const estado = doc.createElement('p')
  boton.type = 'button'
  boton.textContent = 'Mover con el teléfono'
  boton.setAttribute('aria-pressed', 'false')
  estado.setAttribute('role', 'status')
  controles.insertBefore(boton, controles.querySelector('.ajustes'))
  controles.insertBefore(estado, controles.querySelector('.ajustes'))

  let activo = false, pidiendo = false, leyo = false, espera
  let ancla = null, estimado = null, conTasa = false

  const poner = (rango, valor) => {
    const v = Math.round(Math.min(+rango.max, Math.max(+rango.min, valor)))
    if (String(v) === rango.value) return
    rango.value = String(v)
    rango.dispatchEvent(new win.Event('input', { bubbles: true }))
  }
  const leer = e => {
    if (!Number.isFinite(e.gamma) || !Number.isFinite(e.beta)) return
    leyo = true
    ancla = e.gamma
    if (!conTasa) {
      estimado = e.gamma
      poner(giro, e.gamma)
    }
    poner(inclinacion, e.beta)
  }
  const leerMovimiento = e => {
    const tasa = e.rotationRate && e.rotationRate.gamma
    const dt = typeof e.interval === 'number' ? e.interval / 1000 : 0
    if (!Number.isFinite(tasa)) return
    if (ancla == null || !(dt > 0) || dt > 0.5) return
    estimado = fusionarGiro(ancla, tasa, dt, estimado ?? ancla)
    conTasa = true
    poner(giro, estimado)
  }
  const parar = mensaje => {
    if (activo) {
      win.removeEventListener('deviceorientation', leer)
      win.removeEventListener('devicemotion', leerMovimiento)
    }
    win.clearTimeout(espera)
    activo = false
    ancla = estimado = null
    conTasa = false
    boton.textContent = 'Mover con el teléfono'
    boton.setAttribute('aria-pressed', 'false')
    estado.textContent = mensaje || ''
  }
  const pedir = async Evt => {
    if (typeof Evt?.requestPermission !== 'function') return 'granted'
    try { return await Evt.requestPermission() } catch { return 'error' }
  }
  const iniciar = async () => {
    const Ori = win.DeviceOrientationEvent
    if (!Ori) return parar(SIN_SENSOR)
    const Mov = win.DeviceMotionEvent
    const [rOri, rMov] = await Promise.all([pedir(Ori), Mov ? pedir(Mov) : Promise.resolve('omit')])
    if (rOri === 'error' || rMov === 'error') return parar(SIN_SENSOR)
    if (rOri !== 'granted' || (Mov && rMov !== 'granted')) return parar(SIN_PERMISO)
    if (dialog.open === false || doc.hidden) return
    leyo = false
    ancla = estimado = null
    conTasa = false
    activo = true
    win.addEventListener('deviceorientation', leer)
    if (Mov) win.addEventListener('devicemotion', leerMovimiento)
    espera = win.setTimeout(() => { if (!leyo) parar(SIN_SENSOR) }, ESPERA_MS)
    boton.textContent = 'Dejar de mover con el teléfono'
    boton.setAttribute('aria-pressed', 'true')
    estado.textContent = 'Inclina el teléfono para mover el mapa. El movimiento no sale de tu dispositivo.'
  }

  boton.addEventListener('click', async () => {
    if (activo) return parar()
    if (pidiendo) return
    pidiendo = true
    try { await iniciar() } finally { pidiendo = false }
  })
  dialog.addEventListener('close', () => parar())
  win.addEventListener('pagehide', () => parar())
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) parar() })
}

if (typeof document !== 'undefined') {
  const mapa = document.querySelector('#mapa')
  if (mapa) instalarMovimiento(mapa)
}
