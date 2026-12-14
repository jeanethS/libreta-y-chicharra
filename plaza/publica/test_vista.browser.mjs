// Desde la consola de /publica/ en el servidor local:
// await (await import('./test_vista.browser.mjs')).probarVistas()
export async function probarVistas() {
  const marco = document.createElement('iframe')
  marco.style.cssText = 'position:fixed;inset:0;border:0;opacity:0;pointer-events:none'
  document.body.append(marco)
  const fallas = []
  try {
    for (const [ancho, alto, ruta, selector] of [
      [320, 568, '', '.piezas a'], [1280, 800, '', '.piezas a'],
      [430, 932, '#/p/aurora/F1', 'article button'],
    ]) {
      marco.width = ancho
      marco.height = alto
      await new Promise(resolve => {
        marco.onload = resolve
        marco.src = './?ancho=' + ancho + ruta
      })
      const doc = marco.contentDocument
      await doc.fonts.ready
      const nav = doc.querySelector('#herramientas').getBoundingClientRect()
      const limite = nav.top > alto / 2 ? nav.top : alto
      const objetivo = doc.querySelector(selector).getBoundingClientRect()
      if (objetivo.bottom > limite || !objetivo.height)
        fallas.push(`${ancho}: ${selector} termina en ${Math.ceil(objetivo.bottom)}, límite ${limite}`)
      if (ancho === 320) await probarRegreso(doc)
      if (doc.documentElement.scrollWidth > ancho) fallas.push(`${ancho}: desborde horizontal`)
    }
  } finally {
    marco.remove()
  }
  if (fallas.length) throw Error(fallas.join('\n'))
}

async function probarRegreso(doc) {
  const vista = doc.defaultView
  async function abrir(enlace) {
    const cambio = new Promise(resolve => vista.addEventListener('hashchange', resolve, { once: true }))
    enlace.click()
    await cambio
  }
  const pieza = doc.querySelector('.puestos section:last-child .piezas a')
  pieza.scrollIntoView({ block: 'center' })
  const y = vista.scrollY
  if (!y) throw Error('La segunda sección debe requerir desplazamiento')
  await abrir(pieza)
  await abrir(doc.querySelector('#volver'))
  if (vista.scrollY !== y || doc.activeElement.hash !== pieza.hash)
    throw Error(`El regreso perdió la pieza o su posición: ${y} → ${vista.scrollY}`)
}
