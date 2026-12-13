import { api, entrar, salir, sesion } from './sesion.mjs'

const $ = s => document.querySelector(s)
const estado = $('#estado')
const escapar = texto => texto.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const precio = new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'})
let token, datos, ocupado = false
$('#registro button').onclick = () => entrar(true)
$('#acceso').onclick = () => token ? salir() : entrar()

function boton(accion, titulo, id='') {
  return `<button data-accion="${accion}" data-id="${id}">${titulo}</button>`
}

function pedido(a, p) {
  const pieza = p.piezas.find(x => x.id === a.pieza)
  const solicitado = a.estado === 'solicitado'
  const confirmado = a.estado === 'confirmado'
  const aviso = a.aviso === 'llegue' ? 'Ya llegué' : 'Voy en camino'
  return `<article><div><b>${escapar(pieza.nombre)} · ${a.estado}</b><br>Folio ${a.id}
    ${a.aviso ? '<br>'+aviso+' · aviso temporal' : ''}</div>
    ${p.propio && solicitado ? boton('confirmar','Confirmar',a.id) : ''}
    ${confirmado ? p.propio ? boton('entregar','Marcar entregado',a.id) :
      boton('en_camino','Voy en camino',a.id)+boton('llegue','Ya llegué',a.id) : ''}
    ${confirmado || solicitado ? boton('liberar','Liberar',a.id) : ''}</article>`
}

function puesto(p) {
  const pedidos = datos.pedidos.filter(a => a.puesto===p.id)
  return `<section class="puesto" id="p-${p.id}" data-version="${p.version}">
    <small>${p.propio?'MI PUESTO':'PUESTO'}</small>
    <h2>${escapar(p.nombre)}</h2><p>Encuentro · ${escapar(p.punto)}</p>
    ${boton('compartir','Compartir puesto')}
    ${p.piezas.map(x => {
      const pedidoActual = pedidos.some(a=>a.pieza===x.id && a.estado!=='liberado')
      return `<article><div><b>${x.id} · ${escapar(x.nombre)}</b><br>${precio.format(x.precio/100)} MXN · ${x.disponibles} disponibles</div>
        ${!p.propio && x.disponibles && !pedidoActual ? boton('pedir',token?'Mío':'Entrar para pedir',x.id):''}</article>`
    }).join('') || '<p>Aún sin piezas.</p>'}
    ${pedidos.length ? '<h3>Apartados</h3>'+pedidos.reverse().map(a=>pedido(a,p)).join(''):''}
  </section>`
}

function mostrar(conservar) {
  $('#acceso').textContent = token ? 'Salir' : 'Entrar'
  $('#registro').hidden = !!token
  const mio = datos.puestos.find(p=>p.propio)
  if (datos.vende && !(conservar && $('#panel form') && !!mio === !!$('#pieza'))) {
    $('#panel').innerHTML = `<details open><summary>Panel de venta</summary>
      <p>El nombre y el punto son públicos. Evita teléfonos y domicilios.</p>
      <form id="puesto">
        <label>Nombre del puesto<input name="nombre" required maxlength="48" value="${escapar(mio?.nombre||'')}"></label>
        <label>Punto y horario<input name="punto" required maxlength="90" value="${escapar(mio?.punto||'')}"></label>
        <button>Guardar puesto</button>
      </form>
      ${mio ? `<form id="pieza">
        <label>Pieza y variante<input name="nombre" required maxlength="60"></label>
        <label>Precio en MXN<input type="number" name="precio" min="0.01" max="999999.99" step="0.01" required></label>
        <label>Unidades<input type="number" name="cantidad" min="1" max="100" value="1" required></label>
        <button>Publicar pieza</button></form>`:''}</details>`
  } else if (!datos.vende) $('#panel').replaceChildren()
  $('#lista').innerHTML = datos.puestos.map(puesto).join('') || '<p>Aún no hay puestos publicados en el piloto.</p>'
}

async function actualizar(cambio) {
  if (ocupado) {
    if (cambio) alert('Espera a que se actualice la plaza y vuelve a intentarlo.')
    return
  }
  ocupado = true
  const antes = datos
  try {
    const r = await fetch(api, {cache:'no-store',signal:AbortSignal.timeout(12000),...token && {
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(cambio || {accion:'ver'})}})
    if (r.status===401) {
      sessionStorage.removeItem('sesion')
      location.reload()
      return
    }
    if (!r.ok) {
      if (r.status===409) setTimeout(()=>actualizar(),1000)
      estado.textContent = r.status===409 ? 'Cambió el inventario o se alcanzó el límite. Revisa el puesto.' : 'No se pudo guardar o consultar. Revisa los datos y tu acceso.'
      if (cambio) alert(estado.textContent)
      return
    }
    datos = await r.json()
    if (cambio || JSON.stringify(datos)!==JSON.stringify(antes)) {
      mostrar(!cambio)
      if (!antes && /^#p-[a-f0-9]{24}$/.test(location.hash)) $(location.hash)?.scrollIntoView()
    }
    estado.textContent = 'Actualizado a las '+new Date().toLocaleTimeString('es-MX')+' · Avisos de llegada visibles 90 s'
  } catch {
    estado.textContent = 'Sin conexión. Comprueba el estado antes de repetir una acción.'
  } finally { ocupado=false }
}

$('#panel').onsubmit = e => {
  e.preventDefault()
  const p = datos.puestos.find(p=>p.propio)
  const d = Object.fromEntries(new FormData(e.target))
  if (e.target.id==='pieza') {
    d.precio = Math.round(Number(d.precio)*100)
    d.cantidad = Number(d.cantidad)
  }
  actualizar({...d,accion:e.target.id,puesto:p?.id,version:p?.version||0})
}

$('#lista').onclick = async e => {
  const {accion,id} = e.target.dataset
  if (!accion) return
  const s = e.target.closest('section')
  const puesto = s.id.slice(2)
  if (accion==='compartir') {
    const url = location.origin+'/#'+s.id
    try {
      if (navigator.share) await navigator.share({title:'Plaza Chicharra',url})
      else { await navigator.clipboard.writeText(url); estado.textContent='Enlace copiado para WhatsApp o Facebook.' }
    } catch (error) { if (error.name!=='AbortError') prompt('Copia el enlace',url) }
    return
  }
  if (!token) return entrar()
  if (['liberar','entregar'].includes(accion) && !confirm('¿Confirmas esta acción para el folio '+id+'?')) return
  actualizar({accion,puesto,version:Number(s.dataset.version),[accion==='pedir'?'pieza':'pedido']:id})
}

try { token = await sesion() }
catch { alert('Acceso incompleto. Vuelve a entrar.') }
await actualizar()
// shortcut: consulta periódica para el piloto pequeño. Revisar antes de ampliar el aforo.
setInterval(()=>{
  if (!document.hidden) actualizar()
},8000)
