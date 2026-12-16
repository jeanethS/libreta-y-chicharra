import test from 'node:test'
import assert from 'node:assert/strict'
import { muestrear, cambios } from './lona_libre.mjs'

function foto(quitar=false, luz=1, dx=0) {
  const data=new Uint8ClampedArray(180*240*4)
  for(let y=0;y<240;y++) for(let x=0;x<180;x++){
    const u=x-dx
    let rgb=u<78?[20,90,190]:[125,140,165]
    if(y<40 || y>200) rgb=[155,95,40]
    if(!quitar && u>110 && u<140 && y>145 && y<185) rgb=[20,25,40]
    data.set([...rgb.map(v=>v*luz),255],4*(180*y+x))
  }
  return muestrear({width:180,height:240,data},[[10+dx,20],[170+dx,20],[170+dx,220],[10+dx,220]])
}
test('tolera piso, tela bicolor, desplazamiento y menos luz sin exigir un sexto espacio libre',()=>{
  assert.deepEqual(cambios(foto(),foto(false,.75,6)),[])
  const zonas=cambios(foto(),foto(true,.8,6))
  assert.ok(zonas.length>0)
  assert.ok(zonas.every(([x,y])=>x>.55 && y>.55))
})
test('no atribuye un cambio general de escena a piezas individuales',()=>{
  const base=foto()
  assert.equal(cambios(base,base.map((c,i)=>i%2?[240,245,250]:[0,0,0])),null)
})
