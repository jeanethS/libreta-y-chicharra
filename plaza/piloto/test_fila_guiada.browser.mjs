const exigir = (ok, mensaje) => { if (!ok) throw Error(mensaje) }
const esperar = async condicion => {
  const fin = Date.now() + 4000
  while (!condicion()) {
    if (Date.now() > fin) throw Error('La fila no terminó de cargar')
    await new Promise(resolve => setTimeout(resolve, 25))
  }
}

export async function probarFilaGuiada() {
  const marco = document.createElement('iframe')
  marco.style = 'width:390px;height:844px;border:0'
  document.body.append(marco)
  const cargar = async ruta => {
    await new Promise(resolve => { marco.onload = resolve; marco.src = ruta })
    await esperar(() => marco.contentDocument.querySelector('#fila li'))
    return selector => marco.contentDocument.querySelector(selector)
  }
  const anterior = sessionStorage.getItem('plaza.impacto.v1')
  try {
    let $ = await cargar('/fila/?ejemplo=rapido')
    exigir($('#guia') && !$('#guia').hidden, 'Falta la guía del ejemplo rápido')
    exigir([...marco.contentDocument.querySelectorAll('#fila strong')].map(n => n.textContent).join('|') === '1. Luna|2. Sol|3. Nube|4. Flor', 'El ensayo debe conservar los cuatro turnos')
    exigir(!$('#fila select') && $('#confirmar').disabled, 'La fila limpia debe esperar confirmación de la persona')
    const visible = selector => $(selector).getBoundingClientRect().bottom <= $('#barra').getBoundingClientRect().top
    exigir(visible('#confirmar'), 'La primera acción queda debajo del menú móvil')
    exigir(marco.contentDocument.documentElement.scrollWidth <= 390, 'La fila se desborda en móvil')
    const confirmar = () => { $('#orden').click(); $('#confirmar').click() }
    confirmar()
    exigir($('#fila li:last-child').textContent.includes('En espera') && $('#saldo').textContent === '0 / 3', 'Flor debe esperar sin inventario')
    exigir($('#confirmar').disabled && $('#guia').textContent.includes('Luna'), 'La guía debe explicar la cancelación')
    marco.contentWindow.confirm = () => false
    $('[aria-label="Liberar apartado de Luna"]').click()
    exigir($('#saldo').textContent === '0 / 3', 'Cancelar el diálogo no debe liberar inventario')
    marco.contentWindow.confirm = () => true
    $('[aria-label="Liberar apartado de Luna"]').click()
    exigir($('#saldo').textContent === '1 / 3' && $('#confirmar').disabled, 'Liberar no debe confirmar a Flor automáticamente')
    exigir($('#fila li:last-child').textContent.includes('En espera'), 'Flor debe esperar una nueva confirmación')
    exigir($('#confirmar').textContent === 'Confirmar el turno de Flor', 'El botón guiado debe nombrar el turno pendiente')
    exigir(visible('#confirmar'), 'La segunda confirmación queda debajo del menú móvil')
    confirmar()
    exigir($('#fila li:last-child').textContent.includes('Apartado') && $('#saldo').textContent === '0 / 3', 'El par liberado debe llegar a Flor')
    exigir(!$('#impacto').hidden && $('#guia').textContent.includes('Flor'), 'Falta el cierre del recorrido')
    exigir(visible('#impacto'), 'El resultado no deja visible la salida a impacto')
    $('#impacto a').addEventListener('click', e => e.preventDefault())
    $('#impacto a').click()
    const impacto = JSON.parse(sessionStorage.getItem('plaza.impacto.v1'))
    exigir(impacto.apartados === 4 && impacto.liberaciones === 1 && impacto.segundos >= 0, 'El impacto debe venir de las acciones reales del ensayo')
    $('[aria-label="Liberar apartado de Flor"]').click()
    exigir(!$('#guia').textContent.includes('Flor ya tiene'), 'La guía no debe conservar una confirmación cancelada')
    $('#reinicio').click()
    exigir($('#saldo').textContent === '3 / 3' && !$('#fila select') && $('#confirmar').disabled, 'Reiniciar debe restaurar el ensayo rápido')
    exigir($('#avanzado a').getAttribute('href') === '/fila/', 'Falta el acceso al hilo con dudas')
    $ = await cargar('/fila/')
    exigir($('#guia').hidden && $('#fila select').value === 'revisar', 'La entrada avanzada debe conservar el pedido ambiguo')
    exigir($('#texto').value.includes('Yo pi [editado]') && $('#ecos').textContent.includes('Autora: lista'), 'Se perdió el hilo avanzado original')
    $('#texto').value = 'Nube: Yo'
    $('#importar').click()
    exigir($('#confirmar').textContent === 'Confirmar 1 solicitud', 'Una solicitud avanzada debe usar singular')
    confirmar()
    exigir($('#fila li').textContent.includes('Apartado'), 'El texto singular debe conservar la confirmación manual')
  } finally {
    if (anterior === null) sessionStorage.removeItem('plaza.impacto.v1')
    else sessionStorage.setItem('plaza.impacto.v1', anterior)
    marco.remove()
  }
}
