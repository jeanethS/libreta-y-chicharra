const cuadro = () => new Promise(resolve=>requestAnimationFrame(resolve))

export async function recorrido() {
  const lista = document.querySelector('#lista')
  const caja = document.querySelector('#paseo3d')
  const enlaces = () => [...caja.querySelectorAll('a')]
  if (!caja.hidden) throw Error('La plaza vacía muestra puestos')
  for (const id of ['a','b','c','d']) {
    const puesto = document.createElement('section')
    puesto.className = 'puesto'
    puesto.id = 'p-'+id.repeat(24)
    puesto.innerHTML = '<h2>Casa '+id+'</h2><article>Datos privados</article>'
    lista.append(puesto)
  }
  await cuadro()
  if (caja.hidden || caja.querySelector('canvas')) throw Error('La maqueta debe cargar al abrir')
  caja.querySelector('summary').click()
  await new Promise(resolve=>caja.addEventListener('toggle',resolve,{once:true}))
  if (enlaces().length!==3 || caja.textContent.includes('Datos privados')) throw Error('Fila incorrecta')
  caja.querySelector('[data-siguiente]').click()
  const ultimo = enlaces()[0]
  if (ultimo.textContent!=='Casa d' || ultimo.hash!=='#'+lista.lastChild.id) throw Error('Falta el último puesto')
  ultimo.click()
  await cuadro()
  if (location.hash!==ultimo.hash) throw Error('No abre la ficha')
  lista.replaceChildren()
  await cuadro()
  if (!caja.hidden || caja.querySelector('.tianguis')) throw Error('Quedó un puesto retirado')
}
