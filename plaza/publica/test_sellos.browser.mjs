// Ejecutar en estudio.html con y sin movimiento reducido.
export async function probarSellos() {
  const bloque = document.querySelector('.feature')
  const nombre = () => bloque.querySelector('.actual h2').textContent
  const inicial = nombre()
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
  const avanzar = paso => bloque.querySelector(`[data-step="${paso}"]`).click()
  avanzar(1)
  if (nombre() === inicial) throw Error('No cambió la pieza')
  if (!!bloque.querySelector('canvas') === reducido) throw Error('Movimiento incorrecto')
  avanzar(-1)
  if (nombre() !== inicial) throw Error('No volvió a la pieza inicial')
  await new Promise(resolve => setTimeout(resolve, 1200))
  if (bloque.querySelector('canvas, .antes')) throw Error('Quedaron capas del cambio anterior')
}
