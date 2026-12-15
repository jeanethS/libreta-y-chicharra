export function probarUltima() {
  const $ = selector => document.querySelector(selector)
  const tocar = selector => {
    const boton = $(selector)
    if (!boton || boton.disabled || boton.hidden) throw Error('Acción no disponible: ' + selector)
    boton.click()
  }
  function comprobar(ventas, entregas, revision, mensaje) {
    const actual = ['ventas', 'entregas', 'revision'].map(id => Number($('#' + id).textContent))
    if (actual.join() !== [ventas, entregas, revision].join() || !$('#mensaje').textContent.includes(mensaje))
      throw Error('Estado inesperado: ' + actual + ' / ' + $('#mensaje').textContent)
  }
  tocar('#avanzar')
  tocar('#intentar')
  comprobar(0, 0, 0, 'pendiente')
  tocar('#avanzar')
  comprobar(1, 0, 0, 'confirmó')
  tocar('#repetir')
  tocar('#repetir')
  comprobar(1, 0, 0, 'mismo pago')
  tocar('#otro')
  tocar('#otro')
  comprobar(1, 0, 1, 'revisar')
  tocar('#avanzar')
  comprobar(1, 1, 1, 'sello')
  tocar('#repetir')
  comprobar(1, 1, 1, 'mismo pago')
  tocar('#reiniciar')
  comprobar(0, 0, 0, 'Ana')
}
