import { montarMundo } from '../publica/mundo.mjs'

export function puestosPublicos(filas) {
  return filas.filter(p => /^p-[a-f0-9]{24}$/.test(p.id) && p.nombre?.trim())
    .map(({id,nombre},i) => ({nombre,href:'#'+id,color:i%2?'luna':'sol'}))
}

// La cámara de la maqueta encuadra tres puestos por fila.
const capacidad = 3
export function tramo(puestos, pagina) {
  const inicio = Math.max(0,Math.min(pagina,Math.ceil(puestos.length/capacidad)-1))*capacidad
  return puestos.slice(inicio,inicio+capacidad)
}

function preparar() {
  const lista = document.querySelector('#lista')
  const caja = document.querySelector('#paseo3d')
  const controles = caja.querySelector('nav')
  const anterior = controles.querySelector('[data-anterior]')
  const siguiente = controles.querySelector('[data-siguiente]')
  let puestos = [], pagina = 0, mundo

  function cerrar() {
    mundo?.limpiar()
    mundo = null
  }

  function pintar() {
    cerrar()
    if (!caja.open || caja.hidden) return
    const total = Math.ceil(puestos.length/capacidad)
    pagina = Math.min(pagina,total-1)
    controles.hidden = total<=1
    anterior.disabled = pagina===0
    siguiente.disabled = pagina===total-1
    controles.querySelector('output').textContent = 'Fila '+(pagina+1)+' de '+total
    mundo = montarMundo(controles,tramo(puestos,pagina))
  }

  function actualizar() {
    const filas = location.hash==='#vender' ? [] : [...lista.querySelectorAll(':scope > .puesto > h2')]
    const nuevos = puestosPublicos(filas.map(h=>({id:h.parentElement.id,nombre:h.textContent})))
    if (JSON.stringify(nuevos)===JSON.stringify(puestos)) return
    puestos = nuevos
    caja.hidden = !puestos.length
    seleccionar(true)
  }

  function seleccionar(cambio=false) {
    const indice = puestos.findIndex(p=>p.href===location.hash)
    const nueva = indice<0 ? pagina : Math.floor(indice/capacidad)
    if (cambio || nueva!==pagina) {
      pagina = nueva
      pintar()
    } else mundo?.marcar(location.hash)
  }

  anterior.onclick = () => { pagina--; pintar() }
  siguiente.onclick = () => { pagina++; pintar() }
  caja.addEventListener('toggle',pintar)
  new MutationObserver(actualizar).observe(lista,{childList:true})
  window.addEventListener('hashchange',()=>seleccionar())
  window.addEventListener('pagehide',cerrar)
  window.addEventListener('pageshow',()=>{ if (!mundo) pintar() })
  actualizar()
}

if (typeof document!=='undefined' && location.pathname==='/') preparar()
