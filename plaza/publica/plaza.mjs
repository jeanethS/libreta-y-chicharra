import { canal, estado, filtrar, resolver } from './catalogo.mjs'

const portada = document.querySelector('#portada')
const rotulo = document.querySelector('#rotulo')
const titulo = document.querySelector('h1')
const zona = document.querySelector('#zona')
const filtros = document.querySelector('#filtros')
const buscar = filtros.querySelector('[type=search]')
const disponibles = filtros.querySelector('[type=checkbox]')
const contenido = document.querySelector('#contenido')
const precio = pieza => `<span class="precio">$${(pieza.precio / 100).toFixed(pieza.precio % 100 ? 2 : 0)} <small>MXN</small></span>`
const ruta = puesto => '#/p/' + puesto.id

const flecha = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>'

function vendedor(puesto) {
  return `<a class="puesto" href="${ruta(puesto)}">
    <svg class="sello" width="38" height="38" aria-hidden="true"><use href="#${puesto.color}"/></svg>
    <span>${puesto.nombre}<small>${puesto.punto}</small></span>${flecha}</a>`
}

function foto(pieza) {
  return `<div class="foto"><img src="${pieza.foto}" alt="" width="880" height="1100"></div>`
}

function existencia(pieza) {
  const texto = estado(pieza, navigator.onLine)
  return `<span class="estado${texto === 'Disponible' ? ' libre' : ''}">${texto}</span>`
}

function tarjetas(puesto, excluir) {
  return `<div class="piezas">${puesto.piezas.filter(p => p !== excluir).map(p =>
    `<a href="${ruta(puesto)}/${p.id}">
      ${foto(p)}<strong>${p.nombre}</strong>${precio(p)}
      <span class="referencia">${p.id} ${existencia(p)}</span></a>`).join('')}</div>`
}

function explorar() {
  const lista = filtrar(buscar.value, disponibles.checked, navigator.onLine)
  contenido.innerHTML = lista.length ? `<div class="puestos">${lista.map(p =>
    `<section><h2>${vendedor(p)}</h2>${tarjetas(p)}</section>`).join('')}</div>`
    : '<p>Sin resultados. Prueba otro nombre o quita el filtro.</p>'
}

function detalle(puesto, pieza) {
  const medio = canal(pieza)
  const pedido = navigator.onLine && medio
    ? `<p class="pedido">${medio} <strong>«Mío ${pieza.id} ${pieza.variante}»</strong></p>`
    : '<p>Consulta otras piezas del puesto.</p>'
  contenido.innerHTML = `<article>${foto(pieza)}
    <div class="datos">
      <div class="venta">${precio(pieza)}${existencia(pieza)}</div>
      ${vendedor(puesto)}${pedido}
      <button type="button">
        <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 15 6-6m-4-2 3-3a5 5 0 1 1 7 7l-3 3m-5 3-3 3a5 5 0 1 1-7-7l3-3"/></svg>
        Copiar enlace
      </button>
      <input readonly hidden aria-label="Enlace de la pieza">
      <p role="status"></p>
    </div></article>
    <h2>Más de ${puesto.nombre}</h2>${tarjetas(puesto, pieza)}`
  contenido.querySelector('.datos').prepend(rotulo)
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
  portada.hidden = Boolean(pieza)
  if (!pieza) portada.prepend(rotulo)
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

let regreso
contenido.addEventListener('click', evento => {
  const enlace = evento.target.closest('a')
  if (enlace && !filtros.hidden)
    regreso = { hash: enlace.hash, y: window.scrollY }
})

filtros.oninput = explorar
window.onhashchange = () => {
  mostrar()
  const anterior = !filtros.hidden && regreso &&
    [...contenido.querySelectorAll('a')].find(enlace => enlace.hash === regreso.hash)
  const foco = anterior || titulo
  foco.focus({ preventScroll: true })
  window.scrollTo(0, anterior ? regreso.y : 0)
  if (!filtros.hidden) regreso = undefined
}
window.onoffline = window.ononline = mostrar
mostrar()
