import test from 'node:test'
import assert from 'node:assert/strict'
import { leerLona, comparar, evaluar } from './lona.mjs'

const marcas=[[0,0],[300,0],[300,200],[0,200]]
function foto(quitar=[], luz=1, sombra=false) {
  const data=new Uint8ClampedArray(300*200*4)
  for(let y=0;y<200;y++) for(let x=0;x<300;x++) {
    const n=1+Math.floor(x/100)+3*Math.floor(y/100)
    const pieza=n<=5 && !quitar.includes(n) && Math.hypot(x%100-50,y%100-50)<20
    const color=pieza ? [140,32,76] : [245,240,225]
    const k=luz*(sombra && x<155 ? .63 : 1)
    data.set([...color.map(v=>v*k),255],4*(300*y+x))
  }
  return {width:300,height:200,data}
}
const leer=(...args)=>leerLona(foto(...args),marcas)
test('rechaza referencias incompletas o cruzadas',()=>{
  assert.throws(()=>leerLona(foto(),marcas.slice(1)),/esquina/)
  assert.throws(()=>leerLona(foto(),[marcas[0],marcas[2],marcas[1],marcas[3]]),/esquina/)
})
test('localiza tres huecos con menos luz y conserva la referencia',()=>{
  const base=leer()
  assert.deepEqual(comparar(base,leer([1,3,5],.75)),[1,3,5])
  assert.deepEqual(comparar(base,leer()),[])
})
test('una sombra sobre las piezas no sugiere una baja',()=>{
  assert.deepEqual(comparar(leer(),leer([],1,true)),[])
})
test('una celda sin contraste no puede ser la referencia',()=>{
  assert.throws(()=>comparar(leer([2]),leer()),/2/)
})
test('distingue falsas alertas y omisiones en la revisión manual',()=>{
  assert.deepEqual(evaluar([1,3,5],[1,2,5]),{aciertos:2,falsas:[3],omitidas:[2]})
})
