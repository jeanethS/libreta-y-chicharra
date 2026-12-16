import { canal, estado, filtrar, resolver } from './catalogo.mjs'
import { montarMundo } from './mundo.mjs'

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

// Coordenadas (%) del toldo de cada puesto en mapa.svg, en el orden del catálogo.
const lugares = [[29.7, 27], [71.2, 20]]
document.querySelector('#mapa').insertAdjacentHTML('beforeend',
  filtrar('', false, true).slice(0,lugares.length).map((p, i) => `<a class="pin" href="${ruta(p)}"
    style="left:${lugares[i][0]}%;top:${lugares[i][1]}%">
    <svg width="18" height="18" aria-hidden="true"><use href="#${p.color}"/></svg>${p.nombre}</a>`).join(''))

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
        <svg class="paloma" width="23" height="23" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m3 13 6 6L21 5"/></svg>
        <span>Copiar enlace</span>
      </button>
      <input readonly hidden aria-label="Enlace de la pieza">
      <p role="status"></p>
    </div></article>
    <h2>Más de ${puesto.nombre}</h2>${tarjetas(puesto, pieza)}`
  contenido.querySelector('.datos').prepend(rotulo)
  const copia = contenido.querySelector('input')
  const aviso = contenido.querySelector('[role=status]')
  const boton = contenido.querySelector('button')
  const etiqueta = boton.querySelector('span')
  let restaurar
  function listo() {
    boton.classList.remove('copiado')
    etiqueta.textContent = 'Copiar enlace'
    aviso.textContent = ''
  }
  boton.onclick = async () => {
    clearTimeout(restaurar)
    listo()
    copia.hidden = true
    copia.value = location.href
    try {
      await navigator.clipboard.writeText(copia.value)
      boton.classList.add('copiado')
      etiqueta.textContent = aviso.textContent = 'Enlace copiado'
      restaurar = setTimeout(listo, 2000)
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
  document.querySelector('#bazar').hidden = !inicio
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
const resultados = document.querySelector('#bazar-resultados')
for (const origen of [contenido,resultados]) origen.addEventListener('click', evento => {
  const enlace = evento.target.closest('a')
  if (enlace && !filtros.hidden)
    regreso = { origen, hash: enlace.hash, y: window.scrollY }
})

const reducir = matchMedia('(prefers-reduced-motion: reduce)')

const abrir=document.createElement('button')
abrir.textContent='Recorrer en 3D'
abrir.className='recorrer'
rotulo.after(abrir)
abrir.onclick=()=>{
  const espacio=document.createElement('dialog')
  espacio.setAttribute('aria-label','Tianguis en miniatura')
  espacio.className='paseo'
  espacio.innerHTML='<form method="dialog"><strong>Explora los puestos</strong><button>Cerrar</button></form>'
  document.body.append(espacio)
  const elegir=()=>espacio.close()
  const mundo=montarMundo(espacio.firstChild,filtrar('',false,true),{alElegir:elegir})
  const marcar=()=>mundo.marcar(location.hash)
  marcar()
  espacio.addEventListener('click',e=>{if(e.target.closest('a')) elegir()})
  window.addEventListener('hashchange',marcar)
  espacio.onclose=()=>{
    window.removeEventListener('hashchange',marcar)
    mundo.limpiar()
    espacio.remove()
  }
  espacio.showModal()
}

filtros.oninput = evento => {
  explorar()
  if (!reducir.matches && evento.target === disponibles) {
    contenido.querySelectorAll('.piezas a').forEach((pieza, i) => {
      pieza.animate?.([{ opacity: .55, translate: '0 6px' }, { opacity: 1, translate: 'none' }],
        { duration: 230, delay: i * 32, easing: 'ease-out', fill: 'backwards' })
    })
  }
}

function fotoDe(hash) {
  const enlace = [...(regreso?.origen===resultados ? resultados.querySelectorAll('a') : contenido.querySelectorAll('.piezas a'))].find(a => a.hash === hash)
  return contenido.querySelector('article .foto') || enlace?.querySelector('.foto')
}

function moverFoto(foto, inicio) {
  if (!foto || !inicio?.width || inicio.bottom < 0 || inicio.top > innerHeight) return
  const fin = foto.getBoundingClientRect()
  if (!fin.width || fin.bottom < 0 || fin.top > innerHeight) return
  const x = inicio.left - fin.left
  const y = inicio.top - fin.top
  foto.animate([
    { transform: `translate(${x}px,${y}px) scale(${inicio.width / fin.width})`, zIndex: 1 },
    { transform: 'none', zIndex: 1 }
  ], { duration: 420, easing: 'cubic-bezier(.2,.8,.18,1)' })
}

window.onhashchange = evento => {
  const previa = new URL(evento.oldURL).hash
  const destino = location.hash
  const elegida = resolver(destino)?.pieza ? destino : previa
  const animar = !reducir.matches && resolver(elegida)?.pieza && Element.prototype.animate
  const inicio = animar && fotoDe(elegida)?.getBoundingClientRect()
  mostrar()
  const anterior = !filtros.hidden && regreso &&
    [...regreso.origen.querySelectorAll('a')].find(enlace => enlace.hash === regreso.hash)
  const foco = anterior || titulo
  foco.focus({ preventScroll: true })
  window.scrollTo(0, anterior ? regreso.y : 0)
  if (animar) moverFoto(fotoDe(elegida), inicio)
  if (!filtros.hidden) regreso = undefined
}
window.onoffline = window.ononline = mostrar
mostrar()

// La ilustración y la línea de tinta siguen la misma curva.
if (!reducir.matches && !filtros.hidden && Element.prototype.animate) {
  const camino = document.querySelector('#camino')
  const longitud = camino.getTotalLength()
  const recorrido = Array.from({ length: 51 }, (_, i) => {
    const { x, y } = camino.getPointAtLength(longitud * i / 50)
    return { transform: `translate(${x}px, ${y}px) scale(${Math.min(1, i / 12)})` }
  })
  const tiempo = { duration: 1050, easing: 'ease-in-out' }
  document.querySelector('.viaje').animate(recorrido, tiempo)
  document.querySelector('.rastro').animate({ strokeDashoffset: [1, 0] }, tiempo)
}
