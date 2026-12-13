import test from 'node:test'
import assert from 'node:assert/strict'
import { plano, detectar } from './medir.mjs'

test('rectifica un trapecio y rechaza marcas cruzadas',()=>{
  const medir = plano([[0,0],[100,0],[75,100],[25,100]],40,80)
  const [x,y] = medir([50,200/3])
  assert.ok(Math.abs(x-20)<1e-6 && Math.abs(y-40)<1e-6)
  assert.throws(()=>plano([[0,0],[1,1],[0,1],[1,0]],10,10))
})
test('encuadra una pieza oscura y rechaza fondo vacío',()=>{
  const data = new Uint8ClampedArray(40000).fill(255)
  const foto = {width:100,height:100,data}
  const medir = plano([[0,0],[100,0],[100,100],[0,100]],50,50)
  assert.throws(()=>detectar(foto,medir))
  for(let y=10;y<=70;y++) for(let x=20;x<=40;x++) data.fill(0,400*y+4*x,400*y+4*x+3)
  const [w,h]=detectar(foto,medir)
  assert.ok(Math.abs(w-10)<1e-6 && Math.abs(h-30)<1e-6)
})
