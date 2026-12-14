import test from 'node:test'
import assert from 'node:assert/strict'
import { plano } from './medir.mjs'
import { revisarMarcas } from './marcas.mjs'

function azar(semilla) {
  let s=semilla>>>0||1
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32)
}

function girar(puntos,angulo) {
  const cx=puntos.reduce((s,p)=>s+p[0],0)/4, cy=puntos.reduce((s,p)=>s+p[1],0)/4
  const c=Math.cos(angulo), s=Math.sin(angulo)
  return puntos.map(([x,y])=>[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c])
}

// Hoja 3x2 con una cruz gruesa a mano por celda. Las tapadas llevan un objeto rayado encima.
function escena({w=320,h=230,puntos=[[10,10],[310,12],[308,214],[12,212]],tapadas=[1,2,3,4,5],
  luz=1,sombra=()=>1,ruido=4,semilla=1,papel=[],corridas={},sinCruz=[],tapaControl=false,
  brazo=.3,grosor=.06,mancha=[]}={}) {
  const ubicar=plano(puntos,3,2), r=azar(semilla)
  const data=new Uint8ClampedArray(w*h*4)
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const [u,v]=ubicar([x+.5,y+.5])
    let color=[95,72,60]
    if (u>=0 && u<3 && v>=0 && v<2) {
      const n=1+Math.floor(u)+3*Math.floor(v), fu=u%1, fv=v%1
      const giro=((n*7)%5-2)*.07, dx=(n%3-1)*.03, dy=((n+1)%3-1)*.025
      const a=(fu-.5-dx)*Math.cos(giro)+(fv-.5-dy)*Math.sin(giro)
      const b=-(fu-.5-dx)*Math.sin(giro)+(fv-.5-dy)*Math.cos(giro)
      const cruz=!sinCruz.includes(n) && ((Math.abs(a)<grosor && Math.abs(b)<brazo) || (Math.abs(b)<grosor && Math.abs(a)<brazo))
      color=cruz ? [38,36,48] : [245,240,228]
      if (mancha.includes(n) && Math.hypot(fu-.5,fv-.5)<.12) color=[38,36,48]
      const corrida=corridas[n]||0
      if ((tapadas.includes(n) || (n===6 && tapaControl)) && Math.hypot(fu-.5-corrida,fv-.5)<.38)
        color=[[200,60,40],[40,110,190],[70,150,80],[180,150,40],[120,60,150],[90,90,90]][n-1]
          .map(c=>Math.floor(fu*14)%2 ? c : c*.8)
      if (papel.includes(n) && Math.abs(fu-.5)<.4 && Math.abs(fv-.5)<.4) color=[252,252,250]
    }
    const k=luz*sombra(x/w,y/h)
    data.set([...color.map(c=>c*k+(r()-.5)*2*ruido),255],4*(w*y+x))
  }
  return {width:w,height:h,data,puntos}
}

const vacia=escena({tapadas:[],semilla:2})
const llena=escena({semilla:3})
const revisar=actual=>revisarMarcas(vacia,llena,actual)

test('encuentra retiros múltiples con otra luz, escala y perspectiva',()=>{
  const actual=escena({w:260,h:200,puntos:[[30,20],[235,8],[250,190],[14,176]],tapadas:[2,4],luz:.7,semilla:4})
  assert.deepEqual(revisar(actual),{descubiertas:[1,3,5],dudosas:[]})
})

test('sin retiros no marca nada aunque cambien luz, ruido y encuadre',()=>{
  const actual=escena({puntos:[[16,14],[306,6],[312,210],[8,220]],luz:.85,ruido:10,semilla:5})
  assert.deepEqual(revisar(actual),{descubiertas:[],dudosas:[]})
})

test('tolera una foto girada con las cinco cruces descubiertas',()=>{
  const puntos=girar([[60,60],[300,60],[300,220],[60,220]],.35)
  const actual=escena({w:360,h:300,puntos,tapadas:[],semilla:6})
  assert.deepEqual(revisar(actual),{descubiertas:[1,2,3,4,5],dudosas:[]})
})

test('papel blanco sobre una cruz es dudoso, no descubierto',()=>{
  const actual=escena({tapadas:[1,2,4,5],papel:[3],semilla:7})
  assert.deepEqual(revisar(actual),{descubiertas:[],dudosas:[3]})
})

test('una sombra sobre la hoja no inventa retiros',()=>{
  const sombra=(x)=>x<.45 ? .55 : 1
  const actual=escena({tapadas:[2,3,4,5],sombra,semilla:8})
  assert.deepEqual(revisar(actual),{descubiertas:[1],dudosas:[]})
})

test('un objeto corrido que deja ver media cruz queda en duda',()=>{
  const actual=escena({corridas:{2:.32},semilla:9})
  const {descubiertas,dudosas}=revisar(actual)
  assert.deepEqual(descubiertas,[])
  assert.deepEqual(dudosas,[2])
})

test('toques imprecisos en las esquinas no cambian el resultado',()=>{
  const r=azar(10)
  const puntos=[[10,10],[310,12],[308,214],[12,212]].map(p=>p.map(v=>v+(r()-.5)*12))
  const actual=escena({tapadas:[1,5],semilla:11})
  assert.deepEqual(revisarMarcas(vacia,llena,{...actual,puntos}),{descubiertas:[2,3,4],dudosas:[]})
})

test('rechaza el control tapado en cualquier foto',()=>{
  assert.throws(()=>revisar(escena({tapaControl:true})),/control/)
  assert.throws(()=>revisarMarcas(vacia,escena({tapaControl:true}),llena),/control/)
})

test('rechaza una calibración ambigua',()=>{
  assert.throws(()=>revisarMarcas(vacia,escena({tapadas:[1,2,4,5]}),llena),/calibración.*3/i)
  assert.throws(()=>revisarMarcas(escena({tapadas:[],sinCruz:[2]}),llena,llena),/calibración.*2/i)
  assert.throws(()=>revisarMarcas(llena,llena,llena),/calibración/i)
})

test('rechaza fotos o esquinas inválidas',()=>{
  assert.throws(()=>revisar({...llena,puntos:llena.puntos.slice(1)}),/esquinas/)
  assert.throws(()=>revisar({...llena,puntos:[[0,0],[999,0],[999,999],[0,999]]}),/esquinas/)
  assert.throws(()=>revisar({...llena,data:llena.data.slice(4)}),/foto/)
  assert.throws(()=>revisar({...llena,puntos:[llena.puntos[0],llena.puntos[2],llena.puntos[1],llena.puntos[3]]}),/esquinas/)
})

// Límite medido: hasta ±3 px de error por esquina en una hoja de 300 px acierta siempre.
// Con ±8 px falla en cerca de 4 de cada 10 fotos, pero solo hacia duda u omisión.
test('con toques más torpes se equivoca hacia la duda, nunca hacia un retiro',()=>{
  const actual=escena({tapadas:[1,5],semilla:11})
  for (let s=1;s<=10;s++) {
    const r=azar(s*99)
    const puntos=[[10,10],[310,12],[308,214],[12,212]].map(p=>p.map(v=>v+(r()-.5)*16))
    const {descubiertas}=revisarMarcas(vacia,llena,{...actual,puntos})
    assert.ok(!descubiertas.includes(1) && !descubiertas.includes(5),'semilla '+s)
  }
})

// Proporciones de la guía impresa (cruces.mjs): brazo .17 y semigrosor .035 de celda.
const fina={brazo:.17,grosor:.035}
test('acepta las cruces finas de la guía impresa',()=>{
  const v=escena({...fina,tapadas:[],semilla:12}), l=escena({...fina,semilla:13})
  const actual=escena({...fina,tapadas:[2,4],luz:.8,semilla:14,puntos:[[18,14],[306,8],[312,216],[6,208]]})
  assert.deepEqual(revisarMarcas(v,l,actual),{descubiertas:[1,3,5],dudosas:[]})
  assert.deepEqual(revisarMarcas(v,l,escena({...fina,semilla:15})),{descubiertas:[],dudosas:[]})
})

test('con cruces finas sigue rechazando lo ambiguo',()=>{
  const v=escena({...fina,tapadas:[],semilla:12}), l=escena({...fina,semilla:13})
  assert.throws(()=>revisarMarcas(v,escena({...fina,tapadas:[1,2,4,5]}),l),/calibración.*3/i)
  assert.throws(()=>revisarMarcas(escena({...fina,tapadas:[],sinCruz:[4],mancha:[4]}),l,l),/calibración.*4/i)
  assert.throws(()=>revisarMarcas(v,l,escena({...fina,tapaControl:true})),/control/)
})

// Caso de Safari en iPhone: lienzo 680x480, hoja 600x400 desde (40,40) y toques corridos igual en las tres fotos.
const safari=(extra={})=>escena({...fina,w:680,h:480,puntos:[[40,40],[640,40],[640,440],[40,440]],...extra})
const corrido=(foto,dx,dy)=>({...foto,puntos:foto.puntos.map(([x,y])=>[x+dx,y+dy])})

test('tolera toques corridos +7 y -14 px en las tres fotos',()=>{
  const fotos=[safari({tapadas:[],semilla:16}),safari({semilla:17}),safari({tapadas:[2,4,5],semilla:18})]
  assert.deepEqual(revisarMarcas(...fotos),{descubiertas:[1,3],dudosas:[]})
  assert.deepEqual(revisarMarcas(...fotos.map(f=>corrido(f,7,-14))),{descubiertas:[1,3],dudosas:[]})
})

test('con toques corridos sigue rechazando manchas, control tapado y desalineación grande',()=>{
  const v=safari({tapadas:[],semilla:16}), l=safari({semilla:17})
  const mover=fotos=>fotos.map(f=>corrido(f,7,-14))
  assert.throws(()=>revisarMarcas(...mover([safari({tapadas:[],sinCruz:[4],mancha:[4]}),l,l])),/calibración.*4/i)
  assert.throws(()=>revisarMarcas(...mover([v,l,safari({tapaControl:true})])),/control/)
  assert.throws(()=>revisarMarcas(...mover([v,safari({tapadas:[1,2,4,5]}),l])),/calibración.*3/i)
  // Casi un quinto de celda ya no se corrige: se rechaza en vez de adivinar.
  assert.throws(()=>revisarMarcas(...[v,l,l].map(f=>corrido(f,-35,35))),/calibración|control/i)
})
