import test from 'node:test'
import assert from 'node:assert/strict'
import { sugerir } from './sugerencias.mjs'

const lienzo = (w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(255)})
function cuadro(f,x0,y0,lado,color,grosor=lado) {
  for (let y=y0;y<y0+lado;y++) for (let x=x0;x<x0+lado;x++)
    if (x-x0<grosor || y-y0<grosor || x0+lado-1-x<grosor || y0+lado-1-y<grosor)
      f.data.set([...color,255],4*(y*f.width+x))
}
const en = (px,py,f)=>[Math.round(px/f.width*1e4),Math.round(py/f.height*1e4)]

test('un mote en el rayo no le gana el color al aro',()=>{
  const f = lienzo(200,200)
  cuadro(f,20,20,30,[30,90,160],4)
  f.data.set([0,0,0,255],4*(35*f.width+43))
  const s = sugerir(f,en(35,35,f))
  assert.equal(s.categoria,'anillo')
  assert.match(s.nombre,/azul/)
  assert.doesNotMatch(s.nombre,/negro/)
})

test('la marca en el hueco, de lado, conserva el tono',()=>{
  const f = lienzo(200,200)
  cuadro(f,30,30,80,[30,90,160],6)
  const s = sugerir(f,en(38,70,f))
  assert.equal(s.categoria,'otra')
  assert.match(s.nombre,/azul/)
  assert.match(s.descripcion,/azul/)
})

test('el pixel de la marca no tapa el tono de la pieza',()=>{
  const f = lienzo(80,80)
  cuadro(f,20,20,30,[200,40,40])
  f.data.set([0,0,0,255],4*(35*f.width+35))
  const s = sugerir(f,en(35,35,f))
  assert.equal(s.categoria,'otra')
  assert.match(s.nombre,/rojo/)
})

test('un bloque de otro color pegado no tiñe la pieza',()=>{
  const f = lienzo(100,100)
  cuadro(f,10,10,20,[200,40,40])
  cuadro(f,40,10,40,[40,40,200])
  for (let x=30;x<40;x++) f.data.set([40,40,200,255],4*(20*f.width+x))
  const s = sugerir(f,en(20,20,f))
  assert.equal(s.categoria,'otra')
  assert.match(s.nombre,/rojo/)
  assert.doesNotMatch(s.nombre,/azul/)
})
