import { leer, guardar, borrar, vista } from './fantasma.mjs'

const piezas=[
  ['Cuarzo morado','cuarzo-morado',75,'Ana','12:30','Solicitado'],
  ['Collar de luna','collar-luna',80,'Lupe','13:00','Confirmado'],
  ['Anillo de sol','anillo-sol',35,'Mar','13:45','Confirmado'],
  ['Aretes de corona','aretes-corona',35],
  ['Cuarzo violeta','cuarzo-violeta',55],
  ['Bolsa de tela','bolsa',150],
].map(([nombre,foto,precio,alias,hora,estado='Disponible'],id)=>({id,nombre,foto,precio,alias,hora,estado}))

const $=s=>document.querySelector(s)
const foto=p=>`<img src="/publica/${p.foto}.webp" alt="">`
const activa=p=>['Solicitado','Confirmado'].includes(p.estado)
const libre=p=>p.estado==='Disponible'
const actividad=['Ana pidió el cuarzo morado','Lupe confirmó el collar de luna','Mar confirmó el anillo de sol']
const titulo={resumen:'Casa Luna',apartados:'Apartados',inventario:'Inventario'}
let aviso
function estado(p,inventario=false){
  const texto=inventario && activa(p)?'Apartada':p.estado
  return `<span class="etiqueta ${texto}">${texto}</span>`
}
function grafica(){
  const dias=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
  const entregas=[2,5,3,4,8,6,10]
  const puntos=entregas.map((n,i)=>`${i*50},${100-n*9}`).join(' ')
  return `<section><h2>Última semana</h2><b class="cifra">${entregas.reduce((a,b)=>a+b)}</b> entregas
    <svg viewBox="-5 0 310 104" role="img" aria-label="${dias.map((d,i)=>d+' '+entregas[i]).join(', ')}">
      <defs><linearGradient id="verde" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8bc3a6"/><stop offset="1" stop-color="#edf8f0"/></linearGradient></defs>
      <path d="M0 100 L${puntos} L300 100Z" fill="url(#verde)"/>
      <polyline points="${puntos}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2.5"/>
      ${entregas.map((n,i)=>`<circle cx="${i*50}" cy="${100-n*9}" r="4" fill="currentColor"><title>${dias[i]} · ${n}</title></circle>`).join('')}
    </svg>
    <div class="dias">${dias.map(d=>`<small>${d}</small>`).join('')}</div></section>`
}

function resumen(){
  const citas=piezas.filter(activa)
  const libres=piezas.filter(libre)
  return `<div class="metricas">
    <a href="#inventario"><b>${piezas.length}</b>Fichas</a>
    <a href="#inventario"><b>${libres.length}</b>Unidades libres</a>
    <a href="#apartados"><b>${citas.length}</b>Apartados activos</a>
  </div>
  <div class="tablero">
    ${grafica()}
    <section><h2>Entregas del sábado</h2>
      ${citas.map(p=>`<a class="linea" href="#apartados"><time>${p.hora}</time><span>${p.alias}</span>${estado(p)}</a>`).join('') || 'No quedan citas pendientes.'}
    </section>
    <section class="accesos"><h2>Acciones rápidas</h2>
      <a href="/#mapa">Explorar mi puesto 3D</a>
      <a href="/piloto/lona.html">Comparar fotos de mi lona</a>
      <a href="/entregas/">Abrir el radar</a>
    </section>
    <section class="catalogo"><h2>Catálogo <a href="#inventario">Ver todo →</a></h2>
      <div>${piezas.map(p=>`<a class="linea" href="#inventario">${foto(p)}<span>${p.nombre}<small>$${p.precio} MXN</small></span>${estado(p,true)}</a>`).join('')}</div>
    </section>
    <section><h2>Actividad reciente</h2><ul>${actividad.slice(0,4).map(t=>`<li>${t}</li>`).join('')}</ul></section>
  </div>`
}

function apartados(){
  const filas=piezas.filter(p=>p.alias)
  return `<section><h2>Entregas en Xochimilco <small>Sábado</small></h2>
    <table><thead><tr><th>Clienta</th><th>Hora</th><th>Pieza</th><th>Estado</th><th>Acciones</th></tr></thead>
    <tbody>${filas.map(p=>`<tr>
      <th scope="row"><span class="avatar">${p.alias[0]}</span>${p.alias}</th><td>${p.hora}</td>
      <td><div class="linea">${foto(p)}${p.nombre}</div></td><td>${estado(p)}</td>
      <td>${activa(p)?`<div class="accionesFila">
        ${p.estado==='Solicitado'?`<button data-confirmar="${p.id}">Confirmar</button>`:`<button data-entregar="${p.id}">Entregar</button>`}
        <button class="sec" data-liberar="${p.id}">Liberar</button>
      </div>`:'Entrega finalizada'}</td></tr>`).join('')}</tbody></table>
      ${filas.length?'':'Sin apartados. <a href="#inventario">Aparta una pieza del inventario</a>.'}
    </section>`
}

function almacen(){
  try{return localStorage}catch{return null}
}
function inventario(){
  return vista(leer(almacen()),piezas)+`<div class="filtros">
    <label>Estado <select><option>Todas</option><option>Disponible</option><option>Apartada</option><option>Entregada</option></select></label>
    <a href="/piloto/lona.html">Revisar la lona →</a>
  </div>
  <div class="fichas">${piezas.map(p=>`<section>
    ${foto(p)}${estado(p,true)}
    <h2>${p.nombre}</h2>
    <p>$${p.precio} MXN</p>
    ${libre(p)?`<button data-apartar="${p.id}">Simular apartado</button>`:'<a href="#apartados">Ver apartado →</a>'}
  </section>`).join('')}</div>
  <p id="sinPiezas" hidden>No hay piezas con ese estado.</p>`
}
function pintar(){
  const ruta=location.hash.slice(1)
  const vista=Object.hasOwn(titulo,ruta)?ruta:'resumen'
  $('h1').textContent=titulo[vista]
  document.title=titulo[vista]+' · Mi puesto'
  for(const a of document.querySelectorAll('main nav a')){
    if(a.hash==='#'+vista) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  $('#vista').innerHTML={resumen,apartados,inventario}[vista]()
}
$('#vista').onchange=e=>{
  const fichas=document.querySelectorAll('.fichas section')
  for(const s of fichas) s.hidden=e.target.value!=='Todas' && e.target.value!==s.querySelector('.etiqueta').textContent
  $('#sinPiezas').hidden=!!$('.fichas section:not([hidden])')
}
$('#vista').onclick=e=>{
  const b=e.target.closest('button')
  if(!b) return
  const [accion,id]=Object.entries(b.dataset)[0]
  if(accion==='fantasma'){
    const memoria=almacen()
    try{
      if(id==='guardar') guardar(memoria,piezas)
      else borrar(memoria)
    }catch{
      alert('No se pudo cambiar la referencia. Revisa el almacenamiento del navegador.')
      return
    }
    pintar()
    $('[data-fantasma]')?.focus({preventScroll:true})
    return
  }
  const p=piezas[id]
  if(accion==='apartar') Object.assign(p,{alias:'Sol '+(+id+1),hora:'14:00'})
  const nombre=p.alias
  if(accion==='liberar') p.alias=null
  p.estado={apartar:'Solicitado',confirmar:'Confirmado',entregar:'Entregada',liberar:'Disponible'}[accion]
  const detalle=nombre+' · '+p.nombre+' · '+p.estado
  actividad.unshift(detalle)
  clearTimeout(aviso)
  $('output').textContent=detalle
  aviso=setTimeout(()=>$('output').textContent='',3500)
  const filtro=$('main select')?.value
  pintar()
  if(filtro){
    $('main select').value=filtro
    $('main select').dispatchEvent(new Event('change',{bubbles:true}))
  }
  const siguiente=$('[data-entregar="'+id+'"]') || $('main select') || $('h1')
  siguiente.focus({preventScroll:true})
}
window.addEventListener('hashchange',()=>{pintar();$('h1').focus();window.scrollTo(0,0)})
pintar()
