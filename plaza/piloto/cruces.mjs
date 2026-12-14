import { imagen } from './visual.mjs'

// Lona de cruces: tres fotos en memoria. El motor revisarMarcas vive en marcas.mjs.
const PIEZAS=[1,2,3,4,5]

function validarFoto({width,height,data,puntos}) {
  if (!data || !(width>0) || !(height>0) || data.length!==width*height*4)
    throw Error('No pude leer esa foto. Prueba con otra.')
  if (!Array.isArray(puntos) || puntos.length!==4 ||
      puntos.some(p=>!Array.isArray(p) || !(p[0]>=0 && p[1]>=0 && p[0]<=width && p[1]<=height)))
    throw Error('Marca las cuatro esquinas de la hoja dentro de la foto.')
}

export function normalizar(r) {
  const lista=v=>Array.isArray(v) && v.every(n=>PIEZAS.includes(n)) && new Set(v).size===v.length
  if (!r || !lista(r.descubiertas) || !lista(r.dudosas) || r.descubiertas.some(n=>r.dudosas.includes(n)))
    throw Error('El motor de marcas devolvió un resultado inválido. Repite la foto de revisión.')
  const orden=v=>[...v].sort((a,b)=>a-b)
  return {descubiertas:orden(r.descubiertas),dudosas:orden(r.dudosas)}
}

export function crearFlujo(revisar) {
  let vacia=null, llena=null, resultado=null
  const motor=(a,b,c)=>{
    if (typeof revisar!=='function') throw Error('El motor de marcas aún no está disponible en esta copia.')
    return normalizar(revisar(a,b,c))
  }
  return {
    get paso() { return !vacia?'vacia':!llena?'llena':resultado?'resultado':'actual' },
    get resultado() { return resultado },
    guardar(foto) {
      validarFoto(foto)
      if (!vacia) { vacia=foto; return null }
      if (!llena) { motor(vacia,foto,foto); llena=foto; return null }
      if (resultado) throw Error('Pide otra foto de revisión antes de cargar una nueva.')
      return resultado=motor(vacia,llena,foto)
    },
    otraRevision() { resultado=null },
    reiniciar() { vacia=llena=resultado=null },
  }
}

export function evaluarManual({descubiertas,dudosas},retiradas) {
  return {
    aciertos:descubiertas.filter(n=>retiradas.includes(n)),
    falsas:descubiertas.filter(n=>!retiradas.includes(n)),
    omitidas:retiradas.filter(n=>!descubiertas.includes(n) && !dudosas.includes(n)),
    dudasRetiradas:dudosas.filter(n=>retiradas.includes(n)),
    dudasPresentes:dudosas.filter(n=>!retiradas.includes(n)),
  }
}

const TEXTOS={
  vacia:['FOTO 1 DE 3 · HOJA VACÍA','Pon la hoja clara en horizontal con las seis cruces a la vista y sin piezas. Toma la foto desde arriba con toda la hoja.','Hoja vacía'],
  llena:['FOTO 2 DE 3 · CON PIEZAS','Pon cada pieza 1 a 5 sobre su cruz, tapándola por completo. Deja la cruz 6 visible: es el control.','Hoja con las cinco piezas'],
  actual:['FOTO DE REVISIÓN','Fotografía la hoja desde el mismo lado. Una cruz a la vista indica que falta su pieza.','Foto de revisión'],
}
const ESQUINAS=['superior izquierda','superior derecha','inferior derecha','inferior izquierda']
const lista=v=>v.join(', ')||'ninguna'

export function montar(doc,revisar) {
  const $=id=>doc.getElementById(id)
  const vista=$('vista'), ctx=vista.getContext('2d')
  const flujo=crearFlujo(revisar)
  const puntos=[]
  let foto=null, cursor=null

  function mostrar(origen) {
    vista.width=origen.width
    vista.height=origen.height
    ctx.drawImage(origen,0,0)
  }
  function hojaGuia() {
    const c=doc.createElement('canvas')
    c.width=600; c.height=400
    const g=c.getContext('2d')
    g.fillStyle='#fffdf5'; g.fillRect(0,0,600,400)
    g.strokeStyle='#42132d'; g.lineWidth=14; g.lineCap='round'
    for (let i=0;i<6;i++) {
      const x=100+200*(i%3), y=i<3?100:300
      g.beginPath(); g.moveTo(x-34,y); g.lineTo(x+34,y); g.moveTo(x,y-34); g.lineTo(x,y+34); g.stroke()
      g.fillStyle='#821943'; g.font='bold 30px system-ui'; g.fillText(i<5?String(i+1):'6 control',x-90,y-58)
    }
    return c
  }
  function dibujar() {
    mostrar(foto)
    const r=Math.max(vista.width,vista.height)*.025
    if (cursor) {
      ctx.strokeStyle='#12664b'; ctx.lineWidth=r/4
      ctx.strokeRect(cursor[0]-r,cursor[1]-r,2*r,2*r)
    }
    ctx.lineWidth=r/6; ctx.strokeStyle='#42132d'; ctx.textAlign='center'
    if (puntos.length>1) {
      ctx.beginPath(); puntos.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
      if (puntos.length===4) ctx.closePath()
      ctx.stroke()
    }
    puntos.forEach(([x,y],i)=>{
      ctx.fillStyle='#ffe375'
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); ctx.stroke()
      ctx.fillStyle='#42132d'; ctx.font='bold '+r*1.3+'px system-ui'
      ctx.fillText(String(i+1),x,y+r*.45)
    })
    $('deshacer').hidden=!puntos.length
    $('usar').hidden=puntos.length!==4
    $('estado').textContent=puntos.length===4?'Revisa las marcas y toca «Usar foto».':
      'Toca la esquina '+ESQUINAS[puntos.length]+' de la hoja ('+(puntos.length+1)+' de 4).'
  }
  function pantalla() {
    const paso=flujo.paso
    const [fase,guia,pie]=TEXTOS[paso]||['RESULTADO','Revisa cada pieza señalada antes de decidir.','Foto de revisión']
    $('fase').textContent=fase
    $('guia').textContent=guia
    $('pie').textContent=pie
    $('captura').hidden=paso==='resultado' || !!foto
    $('marcado').hidden=!foto
    $('resultado').hidden=$('manual').hidden=paso!=='resultado'
    $('reiniciar').hidden=paso==='vacia' && !foto
    $('progreso').value=['vacia','llena','actual','resultado'].indexOf(paso)
    vista.tabIndex=foto?0:-1
    vista.setAttribute('aria-label',foto?'Foto de la hoja. Toca las esquinas o usa las flechas y Enter.':pie)
    if (foto) dibujar()
    else if (paso!=='resultado') { mostrar(hojaGuia()); $('estado').textContent='' }
  }
  function cargar(lienzo) {
    foto=lienzo; cursor=null; puntos.length=0
    $('alerta').textContent=''
    pantalla()
  }
  function agregar(x,y) {
    if (!foto || puntos.length===4) return
    cursor=null; puntos.push([x,y]); dibujar()
  }
  function mostrarResultado({descubiertas,dudosas}) {
    const llenar=(id,v,vacio)=>$(id).replaceChildren(...(v.length?v:[vacio]).map(n=>{
      const li=doc.createElement('li'); li.textContent=typeof n==='number'?'Pieza '+n:n; return li
    }))
    llenar('descubiertas',descubiertas,'Ninguna')
    llenar('dudosas',dudosas,'Ninguna')
    const sin=[1,2,3,4,5].filter(n=>!descubiertas.includes(n) && !dudosas.includes(n))
    $('sinCambio').textContent='Sin cambio aparente: '+lista(sin)+'.'
    $('estado').textContent=descubiertas.length?'Posible falta de '+lista(descubiertas)+'.':'No vi cruces descubiertas.'
    $('opciones').replaceChildren(...[1,2,3,4,5].map(n=>{
      const b=doc.createElement('button')
      b.type='button'; b.textContent=n; b.setAttribute('aria-pressed','false')
      b.onclick=()=>{ b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true')); $('veredicto').textContent='' }
      return b
    }))
    $('veredicto').textContent=''
  }

  vista.onclick=e=>{
    if (!foto) return
    const rect=vista.getBoundingClientRect()
    agregar((e.clientX-rect.left)*vista.width/rect.width,(e.clientY-rect.top)*vista.height/rect.height)
  }
  vista.onkeydown=e=>{
    if (!foto || puntos.length===4) return
    if (e.key==='Enter' && cursor) return agregar(...cursor)
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'), dy=(e.key==='ArrowDown')-(e.key==='ArrowUp')
    if (!dx && !dy) return
    e.preventDefault()
    const paso=e.shiftKey?1:Math.max(1,Math.round(vista.width/40)), i=puntos.length
    cursor??=[vista.width*([1,2].includes(i)?.9:.1),vista.height*(i>=2?.9:.1)]
    cursor=[Math.max(0,Math.min(vista.width,cursor[0]+dx*paso)),Math.max(0,Math.min(vista.height,cursor[1]+dy*paso))]
    dibujar()
  }
  $('deshacer').onclick=()=>{ cursor=null; puntos.pop(); dibujar() }
  $('cambiar').onclick=()=>{ foto=null; puntos.length=0; pantalla() }
  $('usar').onclick=()=>{
    try {
      const {width,height}=foto
      const r=flujo.guardar({width,height,data:foto.getContext('2d').getImageData(0,0,width,height).data,puntos:puntos.map(p=>[...p])})
      foto=null; puntos.length=0
      pantalla()
      if (r) { mostrarResultado(r); $('resultado').querySelector('h2').focus() }
      else $('estado').textContent=flujo.paso==='llena'?'Hoja vacía guardada.':'Calibración lista. Ya puedes revisar.'
      $('alerta').textContent=''
    } catch(error) {
      foto=null; puntos.length=0
      pantalla()
      $('alerta').textContent=error.message||'No pude revisar la foto.'
    }
  }
  $('otra').onclick=()=>{ flujo.otraRevision(); pantalla(); $('estado').textContent='La calibración sigue guardada.' }
  $('reiniciar').onclick=()=>{ flujo.reiniciar(); foto=null; puntos.length=0; $('alerta').textContent=''; pantalla() }
  $('evaluar').onclick=()=>{
    const reales=Array.from($('opciones').querySelectorAll('[aria-pressed=true]'),b=>Number(b.textContent))
    const e=evaluarManual(flujo.resultado,reales)
    $('veredicto').textContent='Aciertos: '+lista(e.aciertos)+'. Falsas alertas: '+lista(e.falsas)+
      '. Omitidas: '+lista(e.omitidas)+'. Dudas que sí faltaban: '+lista(e.dudasRetiradas)+
      '. Dudas que seguían ahí: '+lista(e.dudasPresentes)+'.'
  }
  for (const id of ['camara','galeria']) {
    $('btn-'+id).onclick=()=>$(id).click()
    $(id).onchange=async e=>{
      const archivo=e.target.files[0]
      e.target.value=''
      if (!archivo) return
      try { cargar(await imagen(archivo)) }
      catch(error) { $('alerta').textContent=error.name==='Error'?error.message:'No pude abrir esa foto. Prueba con un JPG de hasta 12 MB.' }
    }
  }
  pantalla()
  return {cargar}
}

