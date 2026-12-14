// Ejecutar en /publica/ sin filtros, con movimiento normal y reducido.
export async function probarMovimiento() {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
  const enlace = '.piezas a[href="#/p/aurora/F1"]'
  const foto = selector => document.querySelector(selector + ' .foto')
  const fallas = []
  async function pasar(origen, accion, destino) {
    const antes = foto(origen).getBoundingClientRect()
    const cambio = new Promise(resolve => window.addEventListener('hashchange', resolve, { once: true }))
    document.querySelector(accion).click()
    await cambio
    const pieza = foto(destino)
    const movimientos = pieza.getAnimations()
    if (reducido && document.getAnimations().length) fallas.push('Hay movimiento en modo reducido')
    if (!reducido) {
      if (!movimientos.length) fallas.push('La foto cambia de lugar sin transición')
      for (const animacion of movimientos) {
        animacion.pause()
        animacion.currentTime = 0
      }
      const inicio = pieza.getBoundingClientRect()
      if (['left', 'top', 'width', 'height'].some(k => Math.abs(inicio[k] - antes[k]) > 1))
        fallas.push('La foto no parte del lugar que ocupaba')
      for (const animacion of movimientos) animacion.finish()
    }
  }
  await document.fonts.ready
  await pasar(enlace, enlace, 'article')
  await pasar('article', '#volver', enlace)
  if (document.activeElement !== document.querySelector(enlace)) fallas.push('Se perdió el foco')
  if (fallas.length) throw Error(fallas.join('\n'))
}
