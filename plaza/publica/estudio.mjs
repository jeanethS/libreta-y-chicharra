import { filtrar as filtrarPuestos } from './catalogo.mjs'
import { productos, buscar, total } from './escaparate.mjs'
import { carrusel, imprimir, reducido } from './sellos.mjs'

const $ = s => document.querySelector(s)
const panel = $('dialog'), bolsa = new Set()
const dinero = n => '$' + n.toLocaleString('es-MX') + ' MXN'
const foto = p => `<span class="frame"><img alt="" src="${p.foto}"></span>`
const categorias = ['Todo', ...new Set(productos.map(p => p.categoria))]
const citas = Object.fromEntries(filtrarPuestos('', false, true).map(p => [p.nombre, p.punto]))
const disponible = p => !p.estado || p.estado === 'Disponible'
function estadoBolsa(p) {
  if (!disponible(p)) return ' · ' + p.estado
  return bolsa.has(p) ? ' · En bolsa' : ''
}
const especiales = ['lampara', 'chamarra', 'photocards', 'consola', 'roles']
  .map(nombre => productos.find(p => p.foto === nombre + '.webp'))
let categoria = 'Todo', puesto = '', consulta = '', origen

const textoBolsa = p => bolsa.has(p) ? 'Ver en la bolsa' : 'Añadir a bolsa · '+dinero(p.precio)
const lienzo = document.createElement('canvas')
lienzo.hidden=true
lienzo.tabIndex=0
for(const [atributo,valor] of Object.entries({role:'slider','aria-label':'Girar la lámpara en 3D','aria-valuemin':0,'aria-valuemax':359,'aria-valuenow':0})) lienzo.setAttribute(atributo,valor)
import('./estudio-orbita.mjs').then(m=>m.orbita(lienzo,reducido)).catch(()=>{lienzo.hidden=true})

carrusel($('.feature'), especiales, i => {
  const p = especiales[i]
  const id=productos.indexOf(p)
  $('.actual .story').innerHTML = `
    <div class="copy">
      <h2>${i ? p.nombre : 'Objetos con alma<br>Tienda colectiva'}</h2>
      <p>${i ? p.nota : 'Artesanía, luz y tesoros locales seleccionados a mano.'}</p>
      <div class="acciones"><button class="comprar" data-sumar="${id}">${textoBolsa(p)}</button>
      <button class="see" data-id="${id}">Ver detalles</button></div>
    </div>
    <div class="lead" tabindex="-1">
      <button class="respaldo" data-id="${id}" aria-label="Ver ${p.nombre}">${foto(p)}</button>
      <span class="ficha"><small>${p.categoria} · ${p.puesto}</small><b>${p.nombre}</b>${p.nota}</span>
      ${i?'':'<span class="girar">↻ Arrastra para girar</span>'}
    </div>`
  if (!i) $('.actual .lead').append(lienzo)
  $('#number').textContent = '0' + (i + 1) + ' / 05'
})
$('.story').onclick = e => {
  if (e.target.closest('.copy') && !e.target.closest('button')) $('.actual .see').click()
}
$('nav').innerHTML = categorias.map(c =>
  `<button data-cat="${c}">${c} <small>${buscar(c, '', '').length}</small></button>`).join('')
function mostrar() {
  const lista = buscar(categoria, consulta, puesto)
  const orden = ['cuarzo-morado.webp','collar-luna.webp','anillo-sol.webp','bolsa.webp']
  if (categoria==='Todo' && !consulta && !puesto) {
    const rango=p=>orden.includes(p.foto)?orden.indexOf(p.foto):orden.length
    lista.sort((a,b)=>rango(a)-rango(b))
  }
  $('.feature').hidden = categoria !== 'Todo' || !!consulta || !!puesto
  const barra = $('nav[aria-label="Categorías"]')
  for (const b of barra.children) b.setAttribute('aria-pressed', b.dataset.cat === categoria)
  const activa = barra.querySelector('[aria-pressed=true]').getBoundingClientRect()
  const borde = barra.getBoundingClientRect()
  if (activa.left < borde.left || activa.right > borde.right - 20)
    barra.scrollLeft += activa.left - borde.left - (borde.width - activa.width) / 2
  $('#status').textContent = lista.length + (lista.length === 1 ? ' pieza' : ' piezas')
  if (consulta || puesto || categoria !== 'Todo') $('#status').insertAdjacentHTML('beforeend', ' <button data-do="limpiar">Quitar filtros ×</button>')
  $('main').innerHTML = lista.map(p => `<article class="card"><button class="ver" data-id="${productos.indexOf(p)}">
    ${foto(p)}<span class="row">${p.puesto}</span><span class="name">${p.nombre}</span><small>${p.nota}</small>
    <strong>${dinero(p.precio)}${estadoBolsa(p)}</strong></button>${accionCard(p)}</article>`).join('') ||
    '<p>No hay piezas con esos filtros. <button data-do="limpiar">Ver todo</button></p>'
  const destacado=$('.actual .comprar')
  const producto=productos[destacado.dataset.sumar]
  destacado.textContent=textoBolsa(producto)
  $('.count').textContent = $('#total').textContent = bolsa.size
}
function accionCard(p) {
  if (!disponible(p)) return ''
  const en = bolsa.has(p)
  return `<button class="sumar" data-sumar="${productos.indexOf(p)}" aria-label="${en ? 'Ver en la bolsa' : 'Añadir a la bolsa'}: ${p.nombre}">
    <span aria-hidden="true">${en ? '✓' : '+'}</span>${en ? 'En bolsa' : 'Añadir'}</button>`
}
function abrir(titulo, html, imagen = '') {
  panel.querySelectorAll('.viaje').forEach(n => n.remove())
  $('#contenido').innerHTML = `<div id="stage">${imagen}<h2 tabindex="-1">${titulo}</h2>${html}</div>`
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  $('#stage h2').focus({ preventScroll: true })
}
panel.onclose = () => {
  if (!origen || origen.isConnected) return
  const clave = origen.dataset.id != null ? 'id' : 'sumar'
  $(`main [data-${clave}="${origen.dataset[clave]}"]`)?.focus({ preventScroll: true })
}
function filtrar() {
  const opciones = lista => lista.map(v => `<option>${v}</option>`).join('')
  abrir('¿Qué estás buscando?', `<form><label>Producto o detalle<input type="search" maxlength="60"></label>
    <label>Categoría<select id="cat">${opciones(categorias)}</select></label>
    <label>Puesto<select id="puesto"><option value="">Todos</option>${opciones(Object.keys(citas))}</select></label>
    <button class="solid" id="ver">Ver piezas</button></form><a href="./?buscar=foto">Buscar por foto en el bazar</a>`)
  const q = $('input'), c = $('#cat'), v = $('#puesto')
  q.value = consulta; c.value = categoria; v.value = puesto
  $('form').oninput = () => {
    const n = buscar(c.value, q.value, v.value).length
    $('#ver').textContent = 'Ver ' + n + (n === 1 ? ' pieza' : ' piezas')
  }
  $('form').onsubmit = e => {
    e.preventDefault()
    consulta = q.value.trim(); categoria = c.value; puesto = v.value
    mostrar(); panel.close()
  }
  q.focus()
}
function detalle(b) {
  const p = productos[b.dataset.id]
  const inicio = (b.querySelector('img') || $('.actual .lead img')).getBoundingClientRect()
  const datos = Object.entries({ ...p.datos, Entrega: citas[p.puesto] })
  const accion = disponible(p)
    ? `<button class="solid" data-sumar="${b.dataset.id}">${bolsa.has(p) ? 'Ver en la bolsa' : 'Añadir a la bolsa'}</button>`
    : `<p>${p.estado} · Ya no está disponible.</p><button class="solid" data-do="cerrar">Ver otras piezas</button>`
  abrir(p.nombre, `<strong>${dinero(p.precio)}</strong><dl>
    ${datos.map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${accion}<p class="sub">Esta bolsa es de prueba. No se hacen pedidos ni cobros.</p>`,
    foto(p) + p.puesto)
  moverFoto(inicio, $('#stage .frame'))
}
function verBolsa(revisar = false) {
  if (!bolsa.size) return abrir('Tu bolsa está vacía', '<button class="solid" data-do="cerrar">Volver a la plaza</button>')
  const filas = Object.entries(citas).map(([nombre, hora]) => {
    const lista = [...bolsa].filter(p => p.puesto === nombre)
    if (!lista.length) return ''
    return `<h3>${nombre}</h3><p class="sub">${hora}</p>` + lista.map(p => `
      <div class="entry" data-pieza="${productos.indexOf(p)}">${foto(p)}
      <div>${p.nombre}<small>${dinero(p.precio)}</small></div>
      ${revisar ? '' : `<button data-quitar="${productos.indexOf(p)}">Quitar</button>`}</div>`).join('')
  }).join('')
  const control = revisar ? '<button class="solid" data-do="cerrar">Volver a la plaza</button>' :
    '<button class="slide" data-do="revisar"><i aria-hidden="true">→</i><span>Desliza o toca para revisar</span></button>'
  abrir(revisar ? 'Revisa tu selección' : 'Tu bolsa', filas +
    `<div class="line"><b>Subtotal</b><b>${dinero(total(bolsa))}</b></div>${control}
    <p class="sub">Simulación sin apartados ni cobros.</p>`)
  if (revisar) sellarRevision()
  else prepararBarra($('.slide'))
}
function prepararBarra(barra) {
  let inicio
  barra.onpointerdown = e => {
    inicio = e.clientX
    barra.classList.add('tirando')
    barra.setPointerCapture(e.pointerId)
  }
  barra.onpointermove = e => {
    if (inicio == null) return
    const ancho = barra.clientWidth - 50, x = Math.max(0, Math.min(e.clientX - inicio, ancho))
    barra.querySelector('i').style.transform = 'translateX(' + x + 'px)'
    barra.style.setProperty('--avance', x + 46 + 'px')
    barra.style.setProperty('--rotulo', Math.max(0, 1 - 5 * x / ancho))
  }
  barra.onpointercancel = () => {
    inicio = null
    barra.classList.remove('tirando')
    barra.removeAttribute('style')
    barra.querySelector('i').removeAttribute('style')
  }
  barra.onpointerup = e => {
    if (inicio == null) return
    const distancia = e.clientX - inicio
    barra.onpointercancel()
    if (distancia > barra.clientWidth * .62) verBolsa(true)
    else if (Math.abs(distancia) > 8) {
      const cancelar = e => e.stopPropagation()
      barra.addEventListener('click', cancelar, { once: true })
      setTimeout(() => barra.removeEventListener('click', cancelar), 350)
    }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button')
  if (!b) return
  if (!panel.open) origen = b
  const d = b.dataset
  if (d.cat) { categoria = d.cat; mostrar() }
  if (d.id != null) detalle(b)
  if (d.sumar != null) {
    const inicio = (panel.open ? $('#stage .frame') : b.closest('.card, .story').querySelector('.frame')).getBoundingClientRect()
    const p = productos[d.sumar], nueva = !bolsa.has(p)
    if (!disponible(p)) return
    if (nueva) { bolsa.add(p); mostrar() }
    verBolsa()
    if (nueva) moverFoto(inicio, $('.entry[data-pieza="' + d.sumar + '"] .frame'), true)
  }
  if (d.quitar != null) { bolsa.delete(productos[d.quitar]); mostrar(); verBolsa() }
  if (d.do === 'limpiar') { categoria = 'Todo'; consulta = puesto = ''; mostrar() }
  if (d.do === 'buscar') filtrar()
  if (d.do === 'bolsa') verBolsa()
  if (d.do === 'revisar') verBolsa(true)
  if (d.do === 'cerrar') panel.close()
})
mostrar()
function moverFoto(origen,fin,bolsa=false){
 if(!origen?.width||!fin||reducido.matches)return
 const destino=fin.getBoundingClientRect()
 if(!destino.width||destino.top>innerHeight)return
 const x=origen.left+origen.width/2-destino.left-destino.width/2
 const y=origen.top+origen.height/2-destino.top-destino.height/2
 const zoom=Math.min(origen.width/destino.width,origen.height/destino.height)
 const ruta=[{transform:'translate('+x+'px,'+y+'px) scale('+zoom+')',borderRadius:'6px'}]
 if(bolsa)ruta.push({transform:'translate('+(x*.5+22)+'px,'+(y*.52-30)+'px) scale('+(1+(zoom-1)*.42)+')',offset:.46,borderRadius:'14px'})
 ruta.push({transform:'none',borderRadius:'3px'})
 const copia=fin.cloneNode(true)
 copia.setAttribute('aria-hidden','true')
 copia.classList.add('viaje')
 Object.assign(copia.style,{position:'fixed',width:destino.width+'px',height:destino.height+'px',left:destino.left+'px',top:destino.top+'px',margin:'0',zIndex:'6',pointerEvents:'none'})
 panel.append(copia)
 fin.style.visibility='hidden'
 const vuelo=copia.animate(ruta,{duration:bolsa?485:420,easing:'cubic-bezier(.28,.64,.28,1)'})
 const cerrar=()=>{fin.style.visibility='';copia.remove()}
 vuelo.onfinish=vuelo.oncancel=cerrar

 if(bolsa)$('#total').animate([{scale:1},{scale:1.38},{scale:1}],{delay:320,duration:225})
}
function sellarRevision(){
 const c=document.createElement('canvas')
 c.width=c.height=168;c.setAttribute('aria-hidden','true');c.className='firma'
 $('#stage h2').before(c)
 const ctx=c.getContext('2d')
 ctx.translate(84,84);ctx.rotate(-.15);imprimir(ctx,3,81)
 if(!reducido.matches)c.animate([
 {opacity:0,transform:'scale(1.65) rotate(-16deg)'},
 {opacity:1,transform:'scale(.93) rotate(2deg)',offset:.65},
 {opacity:1,transform:'none'}],{duration:320,easing:'ease-out'})
}
