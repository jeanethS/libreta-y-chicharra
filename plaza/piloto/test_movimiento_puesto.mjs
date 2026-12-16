import test from 'node:test'
import assert from 'node:assert/strict'
import { instalarMovimiento } from './movimiento.mjs'

class Nodo {
  constructor(tag){ this.tagName=tag; this.hijos=[]; this.attrs={}; this.oyentes={}; this.textContent=''; this.type='' }
  setAttribute(k,v){ this.attrs[k]=String(v) }
  addEventListener(t,f){ (this.oyentes[t]??=[]).push(f) }
  removeEventListener(t,f){ this.oyentes[t]=(this.oyentes[t]||[]).filter(x=>x!==f) }
  dispatchEvent(e){ for(const f of this.oyentes[e.type]||[]) f(e); return true }
  insertBefore(n,ref){ const i=ref?this.hijos.indexOf(ref):-1; i<0?this.hijos.push(n):this.hijos.splice(i,0,n) }
  querySelector(s){ return s==='.ajustes'?this.ajustes:null }
  oyentesDe(t){ return (this.oyentes[t]||[]).length }
}
class Rango extends Nodo {
  constructor(min,max,value){ super('input'); this.min=String(min); this.max=String(max); this.value=String(value); this.entradas=0
    this.addEventListener('input',()=>this.entradas++) }
}
function montar({ permiso, sensor=true }={}){
  const ventana=new Nodo('window'), doc=new Nodo('document')
  const esperas=[]
  Object.assign(ventana,{ Event:class{ constructor(type){ this.type=type } },
    setTimeout:f=>esperas.push(f)-1, clearTimeout:i=>{ esperas[i]=null } })
  if(sensor) ventana.DeviceOrientationEvent=permiso?{ requestPermission:permiso }:{}
  doc.defaultView=ventana; doc.hidden=false
  doc.createElement=t=>new Nodo(t)
  const dialog=new Nodo('dialog'), controles=new Nodo('div')
  const giro=new Rango(-65,65,-24), inclinacion=new Rango(8,82,32), inicio=new Rango(0,100,50)
  controles.ajustes=new Nodo('div')
  dialog.ownerDocument=doc
  dialog.querySelector=s=>s==='.controles'?controles:null
  controles.querySelectorAll=()=>[giro,inclinacion,inicio]
  instalarMovimiento(dialog)
  const [boton,estado]=controles.hijos
  const mover=(gamma,beta)=>ventana.dispatchEvent({ type:'deviceorientation', gamma, beta })
  return { ventana, doc, dialog, boton, estado, giro, inclinacion, inicio, esperas, mover,
    activar:async()=>{ boton.dispatchEvent({ type:'click' }); await new Promise(r=>setImmediate(r)) } }
}

test('inserta el botón y el aviso sin activar el sensor',()=>{
  const m=montar()
  assert.equal(m.boton.tagName,'button')
  assert.equal(m.boton.type,'button')
  assert.equal(m.boton.attrs['aria-pressed'],'false')
  assert.equal(m.estado.attrs.role,'status')
  assert.equal(m.ventana.oyentesDe('deviceorientation'),0)
})

test('en iOS pide permiso y mueve girar e inclinar con evento input',async()=>{
  let pidio=0
  const m=montar({ permiso:async()=>{ pidio++; return 'granted' } })
  await m.activar()
  assert.equal(pidio,1)
  assert.equal(m.boton.attrs['aria-pressed'],'true')
  m.mover(30.4,50.2)
  assert.equal(m.giro.value,'30'); assert.equal(m.inclinacion.value,'50')
  assert.equal(m.giro.entradas,1); assert.equal(m.inclinacion.entradas,1)
  assert.equal(m.inicio.value,'50'); assert.equal(m.inicio.entradas,0)
  m.mover(-120,200)
  assert.equal(m.giro.value,'-65'); assert.equal(m.inclinacion.value,'82')
})

test('si niegan el permiso avisa y deja los controles manuales',async()=>{
  const m=montar({ permiso:async()=>'denied' })
  await m.activar()
  assert.equal(m.ventana.oyentesDe('deviceorientation'),0)
  assert.equal(m.boton.attrs['aria-pressed'],'false')
  assert.match(m.estado.textContent,/controles/)
})

test('si el permiso falla o no hay sensor no truena y avisa',async()=>{
  const a=montar({ permiso:async()=>{ throw new Error('x') } })
  await a.activar()
  assert.match(a.estado.textContent,/controles/)
  const b=montar({ sensor:false })
  await b.activar()
  assert.equal(b.ventana.oyentesDe('deviceorientation'),0)
  assert.match(b.estado.textContent,/controles/)
})

test('sin lecturas reales se apaga solo al pasar el tiempo de espera',async()=>{
  const m=montar()
  await m.activar()
  m.mover(null,null)
  m.esperas.at(-1)()
  assert.equal(m.ventana.oyentesDe('deviceorientation'),0)
  assert.match(m.estado.textContent,/controles/)
})

test('con lecturas reales el tiempo de espera no apaga el sensor',async()=>{
  const m=montar()
  await m.activar()
  m.mover(5,40)
  m.esperas.at(-1)()
  assert.equal(m.ventana.oyentesDe('deviceorientation'),1)
})

test('apaga el sensor al cerrar, al ocultar la página y al tocar de nuevo',async()=>{
  const m=montar()
  await m.activar(); m.mover(1,40)
  m.dialog.dispatchEvent({ type:'close' })
  assert.equal(m.ventana.oyentesDe('deviceorientation'),0)
  await m.activar(); m.mover(1,40)
  m.doc.hidden=true; m.doc.dispatchEvent({ type:'visibilitychange' })
  assert.equal(m.ventana.oyentesDe('deviceorientation'),0)
  m.doc.hidden=false
  await m.activar(); m.mover(1,40)
  await m.activar()
  assert.equal(m.ventana.oyentesDe('deviceorientation'),0)
  assert.equal(m.boton.attrs['aria-pressed'],'false')
})

test('no duplica oyentes si tocan dos veces mientras pide permiso',async()=>{
  const m=montar({ permiso:async()=>'granted' })
  m.boton.dispatchEvent({ type:'click' }); m.boton.dispatchEvent({ type:'click' })
  await new Promise(r=>setImmediate(r))
  assert.equal(m.ventana.oyentesDe('deviceorientation'),1)
})
