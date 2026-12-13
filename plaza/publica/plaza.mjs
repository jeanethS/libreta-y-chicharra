import { canal, estado, filtrar, resolver } from './catalogo.mjs'

const titulo = document.querySelector('h1')
const zona = document.querySelector('#zona')
const filtros = document.querySelector('#filtros')
const buscar = filtros.querySelector('[type=search]')
const disponibles = filtros.querySelector('[type=checkbox]')
const contenido = document.querySelector('#contenido')
const precio = pieza => '$' + (pieza.precio / 100).toFixed(2) + ' MXN'
const ruta = puesto => '#/p/' + puesto.id

function foto(pieza) {
  const texto = estado(pieza, navigator.onLine)
  return `<div class="foto"><img src="${pieza.foto}" alt="">
    <span class="${texto === 'Disponible' ? 'libre' : ''}">${texto}</span></div>`
}

function tarjetas(puesto, excluir) {
  return `<div class="piezas">${puesto.piezas.filter(p => p !== excluir).map(p =>
    `<a href="${ruta(puesto)}/${p.id}">
      ${foto(p)}<small>${p.id} · ${p.variante}</small>
      <strong>${p.nombre}</strong>${precio(p)}</a>`).join('')}</div>`
}

function explorar() {
  const lista = filtrar(buscar.value, disponibles.checked, navigator.onLine)
  contenido.innerHTML = lista.length ? `<div class="puestos">${lista.map(p =>
    `<section><h2><a href="${ruta(p)}"><i class="${p.color}" aria-hidden="true"></i>${p.nombre} ↗</a></h2>
      <p>${p.punto}</p>${tarjetas(p)}</section>`).join('')}</div>`
    : '<p>Sin resultados. Prueba otro nombre o quita el filtro.</p>'
}

function detalle(puesto, pieza) {
  const medio = canal(pieza)
  const pedido = navigator.onLine && medio
    ? `<p>${medio} · «Mío ${pieza.id} ${pieza.variante}»</p>`
    : '<p>Consulta otras piezas del puesto.</p>'
  contenido.innerHTML = `<article>${foto(pieza)}
    <div><a href="${ruta(puesto)}">${puesto.nombre} ↗</a>
    <h2>${precio(pieza)}</h2>${pedido}
    <button type="button">Copiar enlace</button>
    <input readonly hidden aria-label="Enlace de la pieza">
    <p role="status"></p></div></article>
    <h2>Más de ${puesto.nombre}</h2>${tarjetas(puesto, pieza)}`
  const copia = contenido.querySelector('input')
  const aviso = contenido.querySelector('[role=status]')
  contenido.querySelector('button').onclick = async () => {
    copia.value = location.href
    try {
      await navigator.clipboard.writeText(copia.value)
      aviso.textContent = 'Enlace copiado'
    } catch {
      copia.hidden = false
      copia.select()
      aviso.textContent = 'Copia el enlace seleccionado.'
    }
  }
}

function mostrar() {
  const inicio = !location.hash || location.hash === '#/'
  const { puesto, pieza } = resolver(location.hash) || {}
  document.querySelector('#volver').hidden = inicio
  filtros.hidden = !inicio
  disponibles.disabled = !navigator.onLine
  if (!navigator.onLine) disponibles.checked = false
  document.querySelector('#red').textContent = navigator.onLine ? ''
    : 'Sin conexión · Catálogo de prueba del 13 dic 2026 · Existencias por confirmar'
  titulo.textContent = inicio ? 'Explora la plaza' : pieza?.nombre || puesto?.nombre || 'Enlace desconocido'
  document.title = titulo.textContent + ' · Chicharra'
  zona.textContent = pieza ? pieza.id + ' · ' + pieza.variante : puesto?.punto || 'Xochimilco · CDMX'
  if (inicio) explorar()
  else if (pieza) detalle(puesto, pieza)
  else if (puesto) contenido.innerHTML = tarjetas(puesto)
  else contenido.innerHTML = '<p>Esta ficha no existe. <a href="#/">Buscar en la plaza</a></p>'
}

filtros.oninput = explorar
window.onhashchange = () => {
  mostrar()
  titulo.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}
window.onoffline = window.ononline = mostrar
mostrar()
