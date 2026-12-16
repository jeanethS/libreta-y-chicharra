const esperar = async (condicion, mensaje) => {
  for (let i = 0; i < 100; i++) {
    if (condicion()) return
    await new Promise(r => setTimeout(r, 30))
  }
  throw Error(mensaje)
}
const dialogo = () => document.querySelector('dialog.paseo')

async function abrir(hash) {
  location.hash = hash
  await new Promise(r => setTimeout(r, 50))
  document.querySelector('.recorrer').click()
  const canvas = dialogo().querySelector('canvas')
  if (canvas) await esperar(() => canvas.width === 960, 'No cargó la maqueta')
  return canvas
}

function tocar(canvas, tipo, x) {
  const b = canvas.getBoundingClientRect()
  canvas.dispatchEvent(new PointerEvent(tipo, { bubbles: true, clientX: b.left + b.width * x, clientY: b.top + b.height * .62 }))
}

export async function toqueEnLaMaqueta() {
  const canvas = await abrir('#/p/aurora')
  if (!canvas) return dialogo().close()
  // Si navega antes del click, el diálogo se cierra y ese click cae en la página.
  tocar(canvas, 'pointerup', .7)
  await new Promise(r => setTimeout(r, 80))
  if (location.hash !== '#/p/aurora' || !dialogo()) throw Error('La maqueta navega antes de terminar el toque')
  tocar(canvas, 'click', .7)
  await esperar(() => !dialogo(), 'Elegir un puesto debe cerrar la maqueta')
  if (location.hash !== '#/p/sol') throw Error('No abrió Casa Sol')
}

export async function puestoYaAbierto() {
  const canvas = await abrir('#/p/sol')
  if (!canvas) return dialogo().close()
  tocar(canvas, 'click', .7)
  await esperar(() => !dialogo(), 'Elegir el puesto actual debe cerrar la maqueta')
}

export async function recorrerConBotones() {
  await abrir('#/p/aurora')
  const siguiente = dialogo().querySelector('[data-paso="1"]')
  for (const hash of ['#/p/sol', '#/p/aurora']) {
    siguiente.click()
    await esperar(() => location.hash === hash, 'No cambió de puesto')
    await new Promise(r => setTimeout(r, 50))
    if (!dialogo()) throw Error('Puesto siguiente no debe cerrar la maqueta')
  }
  dialogo().close()
  await esperar(() => !dialogo(), 'No cerró la maqueta')
}

export async function botonSinCortar() {
  for (const ancho of [320, 390, 768, 1024, 1280]) {
    const marco = document.createElement('iframe')
    marco.style.cssText = `position:fixed;inset:0 auto auto 0;width:${ancho}px;height:800px;border:0`
    marco.src = '/publica/'
    document.body.append(marco)
    await new Promise(r => marco.onload = r)
    const d = marco.contentDocument
    await esperar(() => d.querySelector('.recorrer'), 'Falta el botón del recorrido')
    await d.fonts.ready
    const boton = d.querySelector('.recorrer'), rango = d.createRange()
    rango.setStart(boton.firstChild, 0)
    rango.setEnd(boton.firstChild, 'Recorrer'.length)
    const lineas = new Set([...rango.getClientRects()].map(r => Math.round(r.top))).size
    const margen = d.querySelector('#portada').getBoundingClientRect().right
    const desborda = d.documentElement.scrollWidth > ancho || d.querySelector('#filtros').getBoundingClientRect().right > margen + 1
    marco.remove()
    if (lineas !== 1) throw Error('El botón parte una palabra a ' + ancho + ' px')
    if (desborda) throw Error('La portada se desborda a ' + ancho + ' px')
  }
}
