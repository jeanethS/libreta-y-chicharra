// Inclinar el teléfono mueve "Girar" e "Inclinar" del mapa. Es opcional: los sliders siguen mandando.
// Las lecturas del sensor solo se usan para mover los sliders; no se guardan ni se envían.
const ESPERA_MS = 2000
const SIN_SENSOR = 'No pudimos usar el sensor de movimiento. Usa los controles de abajo.'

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

  const poner = (rango, valor) => {
    const v = Math.round(Math.min(+rango.max, Math.max(+rango.min, valor)))
    if (String(v) === rango.value) return
    rango.value = String(v)
    rango.dispatchEvent(new win.Event('input', { bubbles: true }))
  }
  const leer = e => {
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return
    leyo = true
    poner(giro, e.gamma)
    poner(inclinacion, e.beta)
  }
  const parar = mensaje => {
    if (activo) win.removeEventListener('deviceorientation', leer)
    win.clearTimeout(espera)
    activo = false
    boton.textContent = 'Mover con el teléfono'
    boton.setAttribute('aria-pressed', 'false')
    estado.textContent = mensaje || ''
  }
  const iniciar = async () => {
    const Sensor = win.DeviceOrientationEvent
    if (!Sensor) return parar(SIN_SENSOR)
    if (typeof Sensor.requestPermission === 'function') {
      try {
        if (await Sensor.requestPermission() !== 'granted') return parar('Sin permiso de movimiento. Usa los controles de abajo.')
      } catch { return parar(SIN_SENSOR) }
    }
    if (dialog.open === false || doc.hidden) return
    leyo = false
    activo = true
    win.addEventListener('deviceorientation', leer)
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
