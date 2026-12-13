import test from 'node:test'
import assert from 'node:assert/strict'
import { distancia, aviso, coordenadas, posicion } from './visual.mjs'
test('GPS con margen y antigüedad',()=>{
  assert.ok(Math.abs(distancia([0,0],{latitude:0,longitude:0.001})-111)<1)
  assert.equal(aviso(120,30,0),'cerca')
  assert.equal(aviso(120,31,0),'en_camino')
  assert.equal(aviso(1,200,0),null)
  assert.equal(aviso(1,5,31000),null)
  assert.deepEqual(coordenadas('19.34, -99.01'),[19340000,-99010000])
  assert.throws(()=>coordenadas('19,'))
  assert.throws(()=>coordenadas('190,1'))
})
test('mismo marcador al cambiar de escala',()=>{
  assert.deepEqual(posicion({clientX:60,clientY:70},{left:10,top:20,width:100,height:200}),[5000,2500])
})
