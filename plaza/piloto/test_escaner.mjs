import test from 'node:test'
import assert from 'node:assert/strict'
import { detectar } from './escaner.mjs'

const lienzo = (width,height,fondo=255)=>({width,height,data:new Uint8ClampedArray(width*height*4).fill(fondo)})
function pieza({width,data},x0,y0,lado,color=[30,90,160]) {
  for (let y=y0;y<y0+lado;y++) for (let x=x0;x<x0+lado;x++)
    data.set([...color,255],4*(y*width+x))
}
const cuadricula = (n,lado=12)=>{
  const foto = lienzo(200,200)
  for (let i=0;i<n;i++) pieza(foto,10+i%5*38,10+Math.floor(i/5)*38,lado)
  return foto
}

test('encuentra 20 piezas en orden visual estable',()=>{
  const r = detectar(cuadricula(20))
  assert.equal(r.length,20)
  assert.deepEqual(r,detectar(cuadricula(20)))
  assert.deepEqual(r[0],[Math.round(16/200*1e4),Math.round(16/200*1e4)])
  assert.ok(r[1][0]>r[0][0] && r[5][1]>r[0][1])
  assert.ok(r.every(p=>p.every(v=>Number.isInteger(v) && v>=0 && v<=1e4)))
})
test('limita a 20 y conserva las piezas más grandes',()=>{
  const foto = cuadricula(20)
  for (let i=0;i<4;i++) pieza(foto,10+i*38,170,20)
  const r = detectar(foto)
  assert.equal(r.length,20)
  assert.ok(r.filter(p=>p[1]>8000).length===4)
})
test('ignora ruido de fondo y puntos sueltos',()=>{
  const foto = cuadricula(6)
  for (let i=0;i<foto.data.length;i+=4) foto.data[i]-=(i*7)%11
  for (const [x,y] of [[150,150],[151,150],[170,30],[100,190]]) pieza(foto,x,y,1,[0,0,0])
  assert.equal(detectar(foto).length,6)
})
test('separa piezas por contraste aunque tengan colores distintos',()=>{
  const foto = lienzo(100,60,200)
  pieza(foto,10,10,20,[200,30,30])
  pieza(foto,60,20,20,[20,20,20])
  assert.equal(detectar(foto).length,2)
})
test('foto vacía, blanca o inválida devuelve lista vacía',()=>{
  assert.deepEqual(detectar(lienzo(100,100)),[])
  assert.deepEqual(detectar(lienzo(100,100,0)),[])
  for (const malo of [null,undefined,{},{width:0,height:0,data:[]},{width:5,height:5,data:new Uint8ClampedArray(3)}])
    assert.deepEqual(detectar(malo),[])
})
test('pieza pegada al borde queda dentro de 0..10000',()=>{
  const foto = lienzo(50,50)
  pieza(foto,0,0,10)
  const [[x,y]] = detectar(foto)
  assert.ok(x>0 && x<=1e4 && y>0 && y<=1e4)
})
