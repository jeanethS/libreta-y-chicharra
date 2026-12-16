import { mostrarVenta } from './venta.mjs'
import { abrirMapa } from './mapa.mjs'
import { agrupar, beneficios, resumen } from './lealtad.mjs'
import { ficha, ruta, compartir, patron } from './enlaces.mjs'
import { prepararMedicion } from './medir.mjs'
import { coordenadas, verificar, seguir, detener, gemelo, editar } from './visual.mjs'
import { api, entrar, salir, sesion } from './sesion.mjs'
import { abrirEscaner } from './editor-lote.mjs'
import { conciliar, solicitar } from './cambios.mjs'

const $ = s => document.querySelector(s)
document.addEventListener('visibilitychange',()=>{ if (document.hidden) detener() })
$('#apagar').onclick = ()=>detener()
const estado = $('#estado')
const escapar = texto => texto.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const precio = new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'})
let token, datos, ocupado = false, pendiente = null
$('#registro').onclick = () => entrar(true)
$('#acceso').onclick = () => token ? salir() : entrar()

function boton(accion, titulo, id='') {
  return `<button data-accion="${accion}" data-id="${id}">${titulo}</button>`
}

function pedido(filas, p) {
  const a=filas[0]
  const nombres=filas.map(f=>escapar(p.piezas.find(x=>x.id===f.pieza).nombre)).join(' + ')
  const solicitado = a.estado === 'solicitado'
  const confirmado = a.estado === 'confirmado'
  const aviso = a.aviso==='cerca' ? 'Cerca' : a.aviso === 'llegue' ? 'Ya llegué' : 'Voy en camino'
  const eta = Number.isInteger(a.eta) ? ` · Llegada estimada en ${a.eta} min` : ''
  return `<article><div><b>${nombres} · ${a.estado}</b><br>Folio ${a.id}
    ${resumen(a.oferta,precio)}
    ${solicitado && a.oferta ? 'Estimación hasta confirmar la bolsa.' : ''}
    ${a.aviso ? `<br><span data-vence="${a.vence}">${aviso}${eta} · aviso temporal</span>` : ''}</div>
    ${p.propio && solicitado ? boton('confirmar','Confirmar',a.id) : ''}
    ${confirmado ? p.propio ? boton('entregar',a.oferta?'Validar compra y entrega':'Marcar entregado',a.id) :
      boton('en_camino','Voy en camino',a.id)+boton('llegue','Ya llegué',a.id)+
      (a.aviso?boton('retirar_aviso','Retirar aviso',a.id):'')+(p.geo?boton('gps','Activar o detener GPS',a.id):'') : ''}
    ${solicitado ? filas.map(f=>boton('liberar','Liberar '+f.pieza,f.id)).join('') : ''}
    ${confirmado ? boton('liberar','Liberar bolsa',a.id) : ''}</article>`
}

function referencia(p) {
  if (!p.propio || !p.piezas.length) return ''
  const guardar = boton('guardar_referencia', p.referencia ? 'Actualizar referencia' : 'Guardar referencia')
  return `<details><summary>Comparar existencias</summary>
    <p>Guarda las unidades libres de ahora para compararlas desde tus dispositivos. Solo tú ves esta referencia.</p>
    ${guardar} ${p.referencia ? boton('borrar_referencia','Borrar referencia') : ''}</details>`
}

function diferencia(p,x) {
  if (!p.propio || !p.referencia) return ''
  const antes = p.referencia[x.id]
  if (antes === x.disponibles) return ''
  return `<br><strong data-diferencia>${antes === undefined ? 'Nueva en el catálogo' : 'Unidades libres · '+antes+' → '+x.disponibles}</strong>`
}

function puesto(p,seleccion,venta) {
  const pedidos = datos.pedidos.filter(a => a.puesto===p.id)
  return `<section class="puesto" id="p-${p.id}" data-version="${p.version}">
    ${venta ? '<h2 tabindex="-1">Catálogo</h2>' : `<small>${p.propio?'MI PUESTO':'PUESTO'}</small><h2>${escapar(p.nombre)}</h2>`}
    <p>Encuentro · ${escapar(p.punto)}</p>
    ${venta ? '' : boton('compartir','Compartir puesto')}
    ${beneficios(p,pedidos,boton)}
    ${venta ? referencia(p) : ''}
    ${p.propio && p.piezas.length ? boton('editar','Crear o cambiar gemelo') : ''}
    ${p.propio ? boton('escanear','Escanear puesto con foto') : ''}
    ${p.propio && p.revision ? boton('quitar','Retirar foto') : ''}
    ${p.revision ? `<div class="gemelo" id="foto-${p.id}">Cargando foto…</div>${boton('mapa','Ver mapa 3D')}` : ''}
    ${p.piezas.map(x => {
      const pedidoActual = pedidos.some(a=>a.pieza===x.id && ['solicitado','confirmado'].includes(a.estado))
      return `<article id="${p.id}-${x.id}" class="${seleccion===x?'seleccion':''}"><div><a href="${ruta(p,x)}">${x.id} · ${escapar(x.nombre)}</a>${x.descripcion ? `<br>${escapar(x.descripcion)}` : ''}<br>${precio.format(x.precio/100)} MXN · ${x.disponibles ? x.disponibles+' disponibles' : 'Agotada por ahora'}${venta ? diferencia(p,x) : ''}</div>
        ${boton('compartir','Compartir y QR',x.id)}
        ${!p.propio && x.disponibles && !pedidoActual ? boton('pedir',token?'Mío':'Entrar para pedir',x.id):''}</article>`
    }).join('') || '<p>Aún sin piezas.</p>'}
    ${pedidos.length ? '<h3 class="apartados" tabindex="-1">Apartados</h3>'+agrupar(pedidos).map(a=>pedido(a,p)).join(''):''}
  </section>`
}

const camposPuesto = p => ({nombre:p?.nombre||'', punto:p?.punto||'', geo:p?.geo?.map(v=>v/1e6).join(', ')||''})

// El formulario guarda la versión con que se pintó. Si otro celular cambia el puesto,
// los campos intactos toman lo nuevo y un choque pide revisión antes de guardar.
function refrescarPuesto(mio) {
  const f = $('#puesto')
  if (!f || f.dataset.version === String(mio.version)) return
  const servidor = camposPuesto(mio), base = {}, campos = {}
  for (const k in servidor) { base[k] = f.elements[k].defaultValue; campos[k] = f.elements[k].value }
  const {valores, choques} = conciliar(base, servidor, campos)
  for (const k in servidor) { f.elements[k].defaultValue = servidor[k]; f.elements[k].value = valores[k] }
  if (choques.length) f.dataset.choque = choques.join(', ')
  f.dataset.version = mio.version
}

function mostrar(conservar) {
  $('#acceso').textContent = token ? 'Salir' : 'Entrar'
  $('#registro').hidden = !!token
  $('#requisitos').hidden = !!token
  const mio = datos?.puestos.find(p=>p.propio)
  const venta = location.hash==='#vender'
  $('.accesos a').textContent = datos?.vende ? 'Mi puesto' : 'Quiero vender'
  $('.portada').hidden = $('#demo').hidden = venta
  $('#vender').hidden = !venta
  if (venta) mostrarVenta($('#vender'), !!token, datos, mio)
  else {
    $('#vender').onclick = null
    $('#vender').replaceChildren()
  }
  if (!datos) {
    $('#panel').replaceChildren()
    $('#lista').replaceChildren()
    return
  }
  if (datos.vende && !(conservar && $('#panel form') && !!mio === !!$('#pieza'))) {
    const campos = camposPuesto(mio)
    $('#panel').innerHTML = `<details ${mio?'':'open'}><summary>${mio?'Editar puesto':'Datos del puesto'}</summary>
      <p>El nombre y el punto son públicos. Evita teléfonos y domicilios.</p>
      <form id="puesto" data-version="${mio?.version||0}">
        <label>Nombre del puesto<input name="nombre" required maxlength="48" placeholder="Ej. Aretes de Luna" value="${escapar(campos.nombre)}"></label>
        <label>Punto y horario<input name="punto" required maxlength="90" placeholder="Metro Chabacano, sábados de 12 a 2" value="${escapar(campos.punto)}"></label>
        <label>Coordenadas públicas opcionales<input name="geo" placeholder="Latitud, longitud" value="${escapar(campos.geo)}"></label>
        <button>Guardar puesto</button>
      </form></details>
      ${mio ? `<details ${mio.piezas.length?'':'open'}><summary>Publicar pieza</summary><form id="pieza">
        <label>Pieza y variante<input name="nombre" required maxlength="60"></label>
        <label>Categoría<select name="categoria"><option value="otra">Otra</option><option value="collar">Collar</option><option value="aretes">Aretes</option><option value="anillo">Anillo</option></select></label>
        <label>Precio en MXN<input type="number" name="precio" min="0.01" max="999999.99" step="0.01" required></label>
        <label>Unidades<input type="number" name="cantidad" min="1" max="100" value="1" required></label>
        <button type="button" id="abrirMedida">Medir con foto</button><button>Publicar pieza</button></form></details>`:''}`

  } else if (!datos.vende) $('#panel').replaceChildren()
  else if (mio) refrescarPuesto(mio)
  const anteriores = new Map([...document.querySelectorAll('.gemelo img')].map(img=>[img.parentElement.id,img.parentElement]))
  const directa = !venta && location.pathname.startsWith('/p/')
  const elegida = directa && ficha(location.pathname,datos.puestos)
  const bolsa = !venta && /^\/bolsita\/?$/.test(location.pathname)
  let visibles = datos.puestos
  if (venta) visibles = mio ? [mio] : []
  else if (bolsa) visibles = datos.puestos.filter(p=>p.tarjeta || datos.pedidos.some(a=>a.puesto===p.id))
  else if (elegida) visibles = [elegida.puesto]
  const aviso = directa && !elegida ? '<p>Esta ficha ya no está disponible. Explora los puestos activos.</p>' : ''
  const vacio = venta ? '' : bolsa ? '<p>Entra con tu cuenta y pide una pieza para ver tus apartados.</p>' :
    '<p>Aún no hay puestos publicados en el piloto.</p>'
  $('#lista').innerHTML = aviso+(bolsa?'<h2>Mis tarjetas y apartados</h2>':'')+(directa || bolsa?'<a href="/">Ver toda la plaza</a>':'')+
    (visibles.map(p=>puesto(p,elegida?.pieza,venta)).join('') || vacio)
  for (const p of visibles) {
    if (!p.revision) continue
    const caja = $('#foto-'+p.id)
    const anterior = anteriores.get(caja.id)
    if (anterior?.dataset.revision===String(p.revision)) caja.replaceWith(anterior)
    else {
      caja.dataset.revision = p.revision
      gemelo(p,api)
    }
  }
}

setInterval(()=>{
  for (const a of document.querySelectorAll('[data-vence]')) {
    if (Number(a.dataset.vence)*1000<=Date.now()) a.textContent='Sin actualización'
  }
},1000)

async function actualizar(cambio) {
  if (ocupado) {
    if (cambio?.accion==="cerca" || cambio?.accion==="en_camino") return false
    if (cambio) alert('Espera a que se actualice la plaza y vuelve a intentarlo.')
    return
  }
  ocupado = true
  const antes = datos
  let cuerpo = {accion:'ver'}
  if (cambio) ({cuerpo, pendiente} = solicitar(cambio, pendiente))
  try {
    const directo = !token && patron.exec(location.pathname)
    const r = await fetch(directo ? api+'?puesto='+directo[1] : api, {cache:'no-store',signal:AbortSignal.timeout(12000),...token && {
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(cuerpo)}})
    if (r.status===401) {
      sessionStorage.removeItem('sesion')
      location.reload()
      return
    }
    if (r.status===403 && !cambio) {
      datos = pendiente = null
      detener()
      mostrar(true)
      estado.textContent = 'No pudimos verificar tu acceso. Sal y vuelve a entrar con tu correo verificado.'
      return
    }
    if (!r.ok) {
      if (cambio && r.status < 500) pendiente = null
      const {error} = await r.json().catch(()=>({}))
      if (r.status===409) setTimeout(()=>actualizar(),1000)
      estado.textContent = error==='pendientes' ? 'Tienes 20 piezas pendientes. Confirma o libera alguna antes de pedir más.' :
        error==='tarjetas' ? 'El puesto llegó al límite de tarjetas del piloto.' :
        error==='ocupado' ? 'El puesto está ocupado. Revisa tu bolsa antes de volver a intentar.' :
        error==='capacidad' ? 'Este puesto llegó a su límite de apartados. No se apartó nada; avisa a la vendedora.' :
        r.status===409 && cambio?.accion==='lote' ? 'El puesto cambió durante el escaneo. No se guardó nada. Escanea de nuevo.' :
        r.status===409 ? 'Cambió la oferta, el inventario o el cupo. Revisa la bolsa.' : 'No se pudo guardar o consultar. Revisa los datos y tu acceso.'
      if (cambio) alert(estado.textContent)
      return
    }
    const nuevos = await r.json()
    if (cambio) pendiente = null
    if (nuevos.acuse && !nuevos.puestos) {
      estado.textContent = 'Guardado. Actualizando la plaza…'
      setTimeout(()=>actualizar(),1000)
      return true
    }
    datos = nuevos
    if (cambio || JSON.stringify(datos)!==JSON.stringify(antes)) {
      verificar(datos)
      mostrar(!cambio || ['cerca','en_camino','guardar_referencia','borrar_referencia'].includes(cambio.accion))
      if (!antes && location.pathname.startsWith('/p/')) ($('.seleccion') || $('#lista')).scrollIntoView({block:'center'})
      if (!antes && /^#p-[a-f0-9]{24}$/.test(location.hash)) $(location.hash)?.scrollIntoView()
    }
    const choque = $('#puesto')?.dataset.choque
    estado.textContent = choque ? 'Otro celular cambió el puesto ('+choque+'). Revisa antes de guardar.' :
      location.hash==='#vender' ? '' : 'Actualizado a las '+new Date().toLocaleTimeString('es-MX')+' · Avisos de llegada visibles 90 s'
    return true
  } catch {
    estado.textContent = cambio ? 'Se perdió la respuesta. Revisa la plaza antes de repetir la acción.' :
      'Sin conexión. Comprueba el estado antes de repetir una acción.'
  } finally { ocupado=false }
}

$('#panel').onsubmit = e => {
  e.preventDefault()
  const p = datos.puestos.find(p=>p.propio)
  const d = Object.fromEntries(new FormData(e.target))
  let version = p?.version||0
  if (e.target.id==='puesto') {
    try { d.geo = coordenadas(d.geo) } catch (error) { return alert(error.message) }
    const {choque} = e.target.dataset
    if (choque && !confirm('Otro celular cambió '+choque+'. ¿Guardar lo que escribiste encima?')) return mostrar(false)
    version = Number(e.target.dataset.version)
  }
  if (e.target.id==='pieza') {
    d.precio = Math.round(Number(d.precio)*100)
    d.cantidad = Number(d.cantidad)
  }
  actualizar({...d,accion:e.target.id,puesto:p?.id,version})
}

$('#lista').onclick = async e => {
  const {accion,id} = e.target.dataset
  if (!accion) return
  const s = e.target.closest('section')
  const puesto = s.id.slice(2)
  const p = datos.puestos.find(p=>p.id===puesto)
  if (accion==='mapa') {
    const foto=s.querySelector('.gemelo img')
    if(foto) abrirMapa(foto,p)
    return
  }
  if (accion==='compartir') return compartir(p,p.piezas.find(x=>x.id===id))
  if (!token) return entrar()
  if (accion==='guardar_referencia' || accion==='borrar_referencia') {
    if (!p.propio) return
    const borrar = accion==='borrar_referencia'
    if (p.referencia && !confirm(borrar?'¿Borrar la referencia de este puesto?':'¿Sustituir la referencia anterior con las existencias actuales?')) return
    return actualizar({accion,puesto,version:p.version})
  }
  if (accion==='programa') {
    const valor=prompt('Cupo total de promociones del puesto (0 a 200). Al activar, las tarjetas quedan vigentes y solo podrás ampliar el cupo.',String(p.cupo??10))
    if (valor===null) return
    if (!/^\d{1,3}$/.test(valor) || +valor>200 || +valor<(p.cupo||0)) return alert('Revisa el cupo.')
    return actualizar({accion,puesto,version:p.version,cupo:+valor})
  }
  if (accion==='tarjeta') {
    if (confirm('¿Activar tu tarjeta privada en este puesto? Se registrarán tus próximas compras validadas.'))
      return actualizar({accion,puesto,version:p.version})
    return
  }
  const a=datos.pedidos.find(a=>a.id===id && a.puesto===puesto)
  if (accion==='confirmar' && a?.oferta) {
    if (confirm('¿Confirmar esta bolsa por '+precio.format(a.oferta.total/100)+' MXN?'))
      return actualizar({accion,puesto,version:p.version,pedido:id,oferta:a.oferta})
    return
  }
  if (accion==='entregar' && a?.oferta) {
    if (confirm('¿Verificaste la compra y entregaste todas las piezas? Se aplicará el beneficio. No se hará ningún cobro.'))
      return actualizar({accion,puesto,version:p.version,pedido:id,validada:true})
    return
  }
  if (accion==='en_camino') {
    const minutos = prompt('¿En cuántos minutos llegas? Escribe de 1 a 120 o deja en blanco para avisar sin estimación.')
    if (minutos===null) return
    const valor = minutos.trim()
    if (valor && (!/^\d{1,3}$/.test(valor) || +valor<1 || +valor>120)) return alert('Escribe minutos enteros de 1 a 120.')
    if (ocupado) return alert('Espera a que se actualice la plaza y vuelve a intentarlo.')
    detener()
    return actualizar({accion,puesto,pedido:id,version:p.version,...(valor && {eta:+valor})})
  }
  if (accion==='retirar_aviso') detener('GPS apagado.')
  if (accion==='gps') return seguir(id,p,accion=>actualizar({accion,puesto,pedido:id,
    version:datos.puestos.find(x=>x.id===puesto).version}))
  // La versión se fija al abrir: si el puesto cambia mientras se escanea, el servidor responde 409 y no se guarda nada.
  if (accion==='escanear') { const version=p.version; return abrirEscaner(p,d=>actualizar({...d,accion:'lote',puesto,version})) }
  if (accion==='editar') return editar(p,d=>actualizar({...d,accion:'foto',puesto,version:p.version}))
  if (accion==='quitar' && confirm('¿Retirar la foto pública y sus marcas?'))
    return actualizar({accion:'foto',puesto,version:p.version,foto:null})
  if (accion==='quitar') return
  if (['liberar','entregar'].includes(accion) && !confirm('¿Confirmas esta acción para el folio '+id+'?')) return
  if (['llegue','liberar'].includes(accion)) detener()
  actualizar({accion,puesto,version:Number(s.dataset.version),[accion==='pedir'?'pieza':'pedido']:id})
}

window.addEventListener('hashchange',()=>{
  if (location.hash==='#vender') {
    detener()
    if (estado.textContent.startsWith('Actualizado a las ')) estado.textContent = ''
  }
  if (location.hash==='#vender' || !$('#vender').hidden) mostrar(true)
  if(location.hash==='#mapa' && !$('#mapa').open) abrirMapa()
  else if(location.hash!=='#mapa') $('#mapa').close()
})
if(location.hash==='#mapa') abrirMapa()
prepararMedicion()
$('#probarEscaner').onclick = () => abrirEscaner({piezas:[]},null)
try { token = await sesion() }
catch { alert('Acceso incompleto. Vuelve a entrar.') }
mostrar(true)
await actualizar()
// shortcut: consulta periódica para el piloto pequeño. Revisar antes de ampliar el aforo.
setInterval(()=>{
  if (!document.hidden) actualizar()
},8000)
