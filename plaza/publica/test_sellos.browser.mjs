// Ejecutar en estudio.html con y sin movimiento reducido.
export async function probarSellos() {
  const bloque = document.querySelector('.feature')
  const nombre = () => bloque.querySelector('.actual h2').textContent
  const inicial = nombre()
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
  const avanzar = paso => bloque.querySelector(`[data-step="${paso}"]`).click()
  avanzar(1)
  if (nombre() === inicial) throw Error('No cambió la pieza')
  if (!!bloque.querySelector(':scope > canvas') === reducido) throw Error('Movimiento incorrecto')
  avanzar(-1)
  if (nombre() !== inicial) throw Error('No volvió a la pieza inicial')
  await new Promise(resolve => setTimeout(resolve, 1200))
  if (bloque.querySelector(':scope > canvas, .antes')) throw Error('Quedaron capas del cambio anterior')
}

export async function probarPausa() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const cuadro = window.requestAnimationFrame
  const bloque = document.querySelector('.feature')
  try {
    window.requestAnimationFrame = () => 0
    bloque.querySelector('[data-step="1"]').click()
    await new Promise(resolve => setTimeout(resolve, 1200))
    if (bloque.querySelector(':scope > canvas, .antes') || bloque.querySelector('.actual .copy').style.opacity)
      throw Error('La pieza queda oculta si se pausa la animación')
  } finally {
    window.requestAnimationFrame = cuadro
  }
}
