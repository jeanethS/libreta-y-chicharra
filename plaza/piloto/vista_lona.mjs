import { muestrear, cambios } from './lona_libre.mjs'
import { imagen, posicion } from './visual.mjs'
import { leerLona, referenciaOcupada, piezaIndistinta, comparar, evaluar, crearCalibracion, anotarCorreccion, reiniciarCalibracion, exportarCalibracion, leerCalibracion } from './lona.mjs'

const $=id=>document.getElementById(id)
const vista=$('vista'), ctx=vista.getContext('2d')
const esquinas=['superior izquierda','superior derecha','inferior derecha','inferior izquierda']
const puntos=[]
let referencia, libre=false
let foto, base, alertas, demo=false, cursor
const calibracion=crearCalibracion()
let lectura=null

let escena, proyeccion={alertas:[]}
function cambiarVista(usar3d){
  if(usar3d && escena && proyeccion){
    try{ escena(proyeccion) }catch{ escena=null }
  }
  $('controles').hidden=!escena || !proyeccion
  vista.hidden=!!(usar3d && escena && proyeccion)
  $('espacio').hidden=!vista.hidden
  $('angulo').hidden=!vista.hidden
  $('modo').textContent=vista.hidden?'Ver en 2D':'Ver en 3D'
}
$('modo').onclick=()=>cambiarVista(!vista.hidden)
function ejemplo(retiradas=[]) {
  const hoja=document.createElement('canvas')
  hoja.width=720
  hoja.height=480
  const c=hoja.getContext('2d')
  c.fillStyle='#fffdf5'
  c.fillRect(0,0,720,480)
  const colores=['#ab375d','#197469','#aa5d11','#304c7b','#722949']
  colores.forEach((color,i)=>{
    if (retiradas.includes(i+1)) return
    c.save()
    c.translate(120+240*(i%3),i<3?120:360)
    c.fillStyle=c.strokeStyle=color
    c.lineWidth=18
    if (i===0) {
      for(let j=0;j<6;j++) {
        c.rotate(Math.PI/3)
        c.beginPath(); c.ellipse(0,32,22,33,0,0,Math.PI*2); c.fill()
      }
      c.fillStyle='#ffcf58'
      c.beginPath(); c.arc(0,0,19,0,Math.PI*2); c.fill()
    } else if (i===1) {
      c.rotate(-.55)
      c.beginPath()
      c.arc(0,0,62,1,2*Math.PI-1)
      c.arc(24,0,53,-1.39,1.39,true)
      c.fill()
    } else if (i===2) {
      c.rotate(.65)
      c.beginPath(); c.arc(0,-37,24,0,Math.PI*2); c.stroke()
      c.fillRect(-9,-13,18,80); c.fillRect(0,45,30,16)
    } else if (i===3) {
      for(const lado of [-1,1]){
        c.save()
        c.translate(lado*37,lado*13)
        c.rotate(lado*.2)
        c.beginPath(); c.roundRect(-30,-30,60,60,9); c.fill()
        c.fillStyle='#fffdf5'
        const puntos=lado<0 ? [-1,1] : [1]
        for(const x of [-1,0,1]) for(const y of x?puntos:[0]){
          c.beginPath(); c.arc(x*14,x*y*14,5,0,Math.PI*2); c.fill()
        }
        c.restore()
      }
    } else c.fill(new Path2D('M0 60 C-12 46 -89 2 -58 -40 Q-30 -70 0 -36 Q30 -70 58 -40 C89 2 12 46 0 60'))
    c.restore()
  })
  return hoja
}

function mostrar(origen) {
  vista.width=origen.width
  vista.height=origen.height
  ctx.drawImage(origen,0,0)
  vista.style.width='min(100%, '+(54*vista.width/vista.height)+'svh)'
}

function ilustrar(retiradas) {
  mostrar(ejemplo(retiradas))
  ctx.strokeStyle='#bca28d'
  ctx.setLineDash([8,7])
  ctx.lineWidth=2
  for(let i=0;i<6;i++) {
    const x=i%3*240,y=i<3?0:240
    ctx.strokeRect(x,y,240,240)
    ctx.fillStyle='#591535'
    ctx.font='bold 29px system-ui'
    ctx.fillText(i<5?String(i+1):'Libre',x+16,y+38)
  }
}

function marcar() {
  mostrar(foto)
  const r=Math.max(vista.width,vista.height)*.025
  if (cursor) {
    ctx.strokeStyle='#12664b'
    ctx.lineWidth=r/4
    ctx.strokeRect(cursor[0]-r,cursor[1]-r,2*r,2*r)
  }
  ctx.fillStyle='#ffe375'
  ctx.lineWidth=r/6
  ctx.strokeStyle='#42132d'
  puntos.forEach(([x,y],i)=>{
    const margen=r+ctx.lineWidth/2
    const cx=Math.max(margen,Math.min(vista.width-margen,x))
    const cy=Math.max(margen,Math.min(vista.height-margen,y))
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(cx,cy); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill(); ctx.stroke()
    ctx.font='bold '+r*1.3+'px system-ui'
    ctx.textAlign='center'
    ctx.fillStyle='#42132d'
    ctx.fillText(String(i+1),cx,cy+r*.45)
    ctx.fillStyle='#ffe375'
  })
  $('deshacer').hidden=!puntos.length
  $('ver').hidden=puntos.length!==4
  $('libre').hidden=!!base || puntos.length!==4
  $('estado').textContent=puntos.length===4?'Revisa las marcas antes de continuar.':
    'Toca la esquina '+esquinas[puntos.length]+' de la lona ('+(puntos.length+1)+' de 4).'
  $('alerta').textContent=''
}

function agregar(x,y) {
  if (!foto || puntos.length===4) return
  cursor=null
  puntos.push([x,y])
  marcar()
}
vista.onkeydown=e=>{
  if (!foto || puntos.length===4) return
  const tecla=e.key
  if (tecla==='Enter' && cursor) { agregar(...cursor); return }
  if (!['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(tecla)) return
  e.preventDefault()
  const paso=e.shiftKey?1:Math.max(1,Math.round(vista.width/40))
  const i=puntos.length
  cursor??=[vista.width*([1,2].includes(i) ? .9 : .1),vista.height*(i>=2 ? .9 : .1)]
  const x=cursor[0]+paso*((tecla==='ArrowRight')-(tecla==='ArrowLeft'))
  const y=cursor[1]+paso*((tecla==='ArrowDown')-(tecla==='ArrowUp'))
  cursor=[Math.max(0,Math.min(vista.width,x)),Math.max(0,Math.min(vista.height,y))]
  marcar()
}
vista.onclick=e=>{
  const [x,y]=posicion(e,vista.getBoundingClientRect())
  agregar(x*vista.width/10000,y*vista.height/10000)
}
$('deshacer').onclick=()=>{ cursor=null; puntos.pop(); marcar() }
$('reiniciar').onclick=()=>location.reload()
$('accion').onclick=()=>$('archivo').click()
$('archivo').onchange=async e=>{
  const archivo=e.target.files[0]
  if (!archivo) return
  e.target.value=''
  $('accion').disabled=$('ejemplo').disabled=$('ver').disabled=true
  try {
    foto=await imagen(archivo)
    proyeccion=null
    cambiarVista(false)
    cursor=null
    puntos.length=0
    $('revision').hidden=$('ejemplo').hidden=true
    $('reiniciar').hidden=false
    $('fase').textContent=base?'FOTO 2 DE 2':'FOTO 1 DE 2'
    $('guia').textContent='Marca las cuatro esquinas en sentido horario, desde arriba a la izquierda.'
    $('pie').textContent=base?'Después de retirar piezas':'Antes de retirar piezas'
    $('accion').textContent='Cambiar foto'
    vista.tabIndex=0
    vista.setAttribute('aria-label','Foto de la lona. Toca las esquinas o usa las flechas y Enter. Mayúsculas permite ajuste fino.')
    marcar()
  } catch(error) {
    $('alerta').textContent=error.name==='Error'?error.message:'No pude abrir esa foto. Prueba con un JPG de hasta 12 MB.'
  } finally { $('accion').disabled=$('ejemplo').disabled=$('ver').disabled=false }
}

function resultado(actual) {
  alertas=comparar(base,actual,calibracion.factor)
  lectura={base:base.slice(),actual:actual.slice()}
  caja.hidden=true
  opt.checked=false
  aplicar.hidden=true
  nota.textContent=''
  proyectar(alertas)
  $('fase').textContent=demo?'EJEMPLO SIMULADO':'COMPARACIÓN LOCAL'
  $('guia').textContent=demo?'Quitamos la flor, la llave y el corazón. Compara las alertas con las piezas que faltan.':
    'Cuenta de izquierda a derecha. Arriba están 1, 2 y 3. Abajo están 4 y 5.'
  $('estado').textContent=alertas.length?'Posibles huecos en '+alertas.join(', ')+'. Revisa esas piezas.':'No detecté huecos claros. Comprueba la hoja.'
  $('alerta').textContent=$('resultado').textContent=''
  $('revision').hidden=$('reiniciar').hidden=false
  $('deshacer').hidden=$('ver').hidden=$('ejemplo').hidden=true
  $('accion').hidden=demo
  $('accion').textContent='Repetir segunda foto'
  $('opciones').replaceChildren()
  for (let i=1;i<=5;i++) {
    const b=document.createElement('button')
    b.textContent=i
    if(alertas.includes(i)) b.className='propuesta'
    b.setAttribute('aria-pressed','false')
    b.onclick=()=>{
      b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'))
      $('resultado').textContent=''
    }
    $('opciones').append(b)
  }
}

function revisarZonas(muestra){
  const zonas=cambios(referencia,muestra)
  mostrar(foto)
  const radio=Math.min(vista.width,vista.height)/52
  ctx.fillStyle='rgba(255,201,42,.65)'
  ctx.strokeStyle='#42132d'
  ctx.lineWidth=radio/6
  for(const [x,y] of zonas??[]){
    ctx.beginPath()
    ctx.arc(x*vista.width,y*vista.height,radio,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
  }
  $('fase').textContent='COMPARACIÓN LIBRE'
  $('estado').textContent=!zonas?'Cambió gran parte de la imagen. Repite la foto desde el mismo lado con luz parecida.':
    zonas.length?'Revisa las zonas amarillas. Una sombra o una pieza movida también pueden causar cambios.':
    'Sin cambios claros. Comprueba las piezas pequeñas o de color parecido al fondo.'
  $('guia').textContent='Verifica en la lona qué piezas faltan.'
  $('pie').textContent=zonas?.length?'Zonas con cambios en la segunda foto':'Segunda foto'
  $('accion').textContent='Repetir segunda foto'
  $('ver').hidden=$('deshacer').hidden=true
}

function usarFoto(forzarLibre){
  try {
    const datos=foto.getContext('2d').getImageData(0,0,foto.width,foto.height)
    const actual=leerLona(datos,puntos)
    if (base) {
      if(libre || referenciaOcupada(actual)) revisarZonas(muestrear(datos,puntos))
      else {
        resultado(actual)
        mostrar(foto)
      }
    } else {
      referencia=muestrear(datos,puntos)
      libre=forzarLibre || referenciaOcupada(actual) || piezaIndistinta(actual)>=0
      base=actual
      $('fase').textContent='REFERENCIA LISTA'
      $('guia').textContent='Vuelve a fotografiar la lona desde el mismo lado. Marca las mismas cuatro esquinas.'
      $('estado').textContent=libre?'Modo libre. Compararemos zonas sin exigir cinco piezas ni una esquina vacía.':
        'También puedes dejar todo en su lugar y probar con una sombra.'
      $('accion').textContent='Elegir segunda foto'
      $('libre').hidden=$('ver').hidden=$('deshacer').hidden=true
      mostrar(foto)
      if(!libre) proyectar([])
      $('pie').textContent=libre?'Primera foto · Distribución libre':'Arriba van 1, 2 y 3. Abajo van 4, 5 y un espacio libre.'
    }
    vista.tabIndex=-1
    vista.setAttribute('aria-label',$('pie').textContent)
    foto=null
    puntos.length=0
  } catch(error) { $('alerta').textContent=error.message }
}
$('ver').onclick=()=>usarFoto(false)
$('libre').onclick=()=>usarFoto(true)
$('evaluar').onclick=()=>{
  const reales=Array.from($('opciones').querySelectorAll('[aria-pressed=true]'),b=>Number(b.textContent))
  const {aciertos,falsas,omitidas}=evaluar(alertas,reales)
  $('resultado').textContent='Huecos detectados: '+aciertos+' de '+reales.length+
    '. Falsas alertas: '+(falsas.join(', ')||'ninguna')+'. Piezas omitidas: '+(omitidas.join(', ')||'ninguna')+'.'
  caja.hidden=!omitidas.length && !falsas.length && !calibracion.n
}
const caja=document.createElement('div')
caja.hidden=true
const opt=document.createElement('input')
opt.type='checkbox'
opt.id='afinar'
const lab=document.createElement('label')
lab.htmlFor='afinar'
lab.append(opt,' Usar esta corrección para ajustar la detección')
const aplicar=document.createElement('button')
aplicar.type='button'
aplicar.id='aplicar-afinado'
aplicar.className='sec'
aplicar.hidden=true
aplicar.textContent='Afinar detección'
const volver=document.createElement('button')
volver.type='button'
volver.className='sec'
volver.id='borrar-lona'
volver.textContent='Borrar ajuste y volver al umbral fijo'
const nota=document.createElement('p')
nota.id='nota-afinado'
nota.setAttribute('role','status')
caja.append(lab,aplicar,nota)
$('revision').append(caja)
const clave='plaza.lona.v1'
const recordar=document.createElement('input')
recordar.type='checkbox'
recordar.id='recordar-lona'
recordar.autocomplete='off'
const etiqueta=document.createElement('label')
etiqueta.append(recordar,' Recordar el ajuste en este navegador')
const memoria=document.createElement('p')
memoria.id='memoria-lona'
memoria.setAttribute('role','status')
recordar.setAttribute('aria-describedby',memoria.id)
document.querySelector('main footer').append(etiqueta,memoria,volver)

const privado='Solo para esta sesión. Si compartes el dispositivo, deja la opción desactivada.'
const guardado='Se guardan solo los conteos de correcciones. Cualquiera que use este navegador compartirá el ajuste.'
function restaurar(){
  try{
    const texto=localStorage.getItem(clave)
    const datos=leerCalibracion(texto)
    if(texto!==null && !datos) localStorage.removeItem(clave)
    Object.assign(calibracion,datos??crearCalibracion())
    recordar.checked=!!datos
    memoria.textContent=datos?guardado:privado
  }catch{
    recordar.checked=false
    memoria.textContent='No se pudo leer el ajuste. Solo se usará esta sesión.'
  }
}
function guardar(){
  try{
    localStorage.setItem(clave,exportarCalibracion(calibracion))
    memoria.textContent=guardado
  }catch{
    recordar.checked=false
    memoria.textContent='No se guardó el ajuste. Solo se usará esta sesión. Puede quedar una versión anterior.'
  }
}
restaurar()
window.addEventListener('storage',e=>{
  if(recordar.checked && (e.key===clave || e.key===null)) restaurar()
})
window.addEventListener('pageshow',e=>{
  if(recordar.checked && e.persisted) restaurar()
})
recordar.onchange=()=>{
  if(recordar.checked) guardar()
  else volver.click()
}
opt.onchange=()=>{ aplicar.hidden=!opt.checked }
aplicar.onclick=()=>{
  if (!opt.checked || !lectura) return
  const reales=Array.from($('opciones').querySelectorAll('[aria-pressed=true]'),b=>Number(b.textContent))
  const r=anotarCorreccion(calibracion,lectura.base,lectura.actual,reales)
  if(recordar.checked) guardar()
  lectura=null
  opt.checked=false
  aplicar.hidden=true
  if(calibracion.n===1){
    nota.textContent='Primera corrección registrada. Haz otra comparación y confirma los huecos para validar el ajuste.'
  }else{
    nota.textContent=r.aplicado?'Ajuste local activo. Mejoró la detección en la prueba.':'Se mantiene el umbral fijo porque el ajuste no mejoró la prueba.'
  }
}
volver.onclick=()=>{
  reiniciarCalibracion(calibracion)
  recordar.checked=false
  try{
    localStorage.removeItem(clave)
    memoria.textContent='Ajuste borrado. '+privado
  }catch{
    memoria.textContent='Se reinició la sesión. No pude borrar el ajuste del navegador.'
  }
  lectura=null
  opt.checked=false
  aplicar.hidden=true
  nota.textContent='Umbral fijo restaurado.'
}
$('ejemplo').onclick=()=>{
  const leer=hoja=>leerLona(hoja.getContext('2d').getImageData(0,0,720,480),[[0,0],[720,0],[720,480],[0,480]])
  demo=true
  base=leer(ejemplo())
  ilustrar([1,3,5])
  $('pie').textContent='Ejemplo · Quedan las piezas 2 y 4'
  vista.setAttribute('aria-label',$('pie').textContent)
  resultado(leer(ejemplo([1,3,5])))
}
ilustrar([])

function proyectar(alertas){
  proyeccion={alertas,foto,puntos:[...puntos]}
  $('espacio').setAttribute('aria-label',alertas.length?'Revisa los espacios '+alertas.join(', '):'Cinco espacios y un sexto libre.')
  cambiarVista(true)
}
import('./lona3d.mjs').then(({crearMesa})=>{
  const espacio=$('espacio')
  const mesa=crearMesa(espacio,$('girarLona'))
  let en3d
  espacio.addEventListener('webglcontextlost',()=>{
    en3d=!espacio.hidden
    escena=null
    cambiarVista(false)
  })
  espacio.addEventListener('webglcontextrestored',()=>{
    escena=mesa
    cambiarVista(en3d)
  })
  escena=mesa
  cambiarVista(true)
}).catch(()=>{
  escena=null
  cambiarVista(false)
})
