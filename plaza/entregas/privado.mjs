import { api } from '../piloto/sesion.mjs'
import { proyectar } from '../piloto/grafo.mjs'

const radar=document.querySelector('#entregas-privadas')
const lista=radar.querySelector('ul')
const estado=radar.querySelector('[role=status]')
const boton=radar.querySelector('button')
const avisos=new Map([['cerca','Cerca'],['en_camino','En camino'],['llegue','Ya llegué']])
let consulta, sesionActual

function limpiar(){
  consulta?.abort()
  consulta=null
  sesionActual=null
  boton.disabled=false
  lista.replaceChildren()
  estado.textContent=''
  radar.hidden=true
}

async function actualizar(){
  const token=sessionStorage.getItem('sesion')
  if(!token || document.hidden) return limpiar()
  if(sesionActual && sesionActual!==token) limpiar()
  if(consulta) return
  sesionActual=token
  radar.hidden=false
  boton.disabled=true
  const tarea=consulta=new AbortController()
  try {
    const respuesta=await fetch(api,{
      method:'POST',cache:'no-store',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({accion:'ver'}),
      signal:AbortSignal.any([tarea.signal,AbortSignal.timeout(12000)])
    })
    if(!respuesta.ok) throw Error()
    const filas=proyectar(await respuesta.json())
    if(tarea.signal.aborted) return
    if(token!==sessionStorage.getItem('sesion')) return limpiar()
    lista.replaceChildren(...filas.map(({puesto,pieza,pedido})=>{
      const fila=document.createElement('li')
      const aviso=document.createElement('b')
      aviso.dataset.vence=pedido.vence || 0
      aviso.textContent=avisos.get(pedido.aviso) || 'Sin aviso'
      fila.append(puesto.nombre+' · '+pieza.nombre,aviso)
      return fila
    }))
    vencer()
    estado.textContent=filas.length?'Actualizado a las '+new Date().toLocaleTimeString('es-MX'):'No tienes entregas confirmadas.'
  } catch {
    if(tarea.signal.aborted) return
    lista.replaceChildren()
    estado.textContent='No se pudo consultar. Revisa tu conexión y tu sesión.'
  } finally {
    if(consulta===tarea){
      consulta=null
      boton.disabled=false
    }
  }
}

function vencer(){
  for(const aviso of lista.querySelectorAll('[data-vence]')){
    if(!(Number(aviso.dataset.vence)*1000>Date.now())) aviso.textContent='Sin aviso'
  }
}
boton.onclick=actualizar
document.addEventListener('visibilitychange',actualizar)
window.addEventListener('storage',e=>{
  if(e.storageArea===sessionStorage && sesionActual && sesionActual!==sessionStorage.getItem('sesion')) limpiar()
})
window.addEventListener('pagehide',limpiar)
window.addEventListener('pageshow',e=>{ if(e.persisted) actualizar() })
setInterval(vencer,1000)
setInterval(actualizar,8000)
actualizar()
