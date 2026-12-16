import {test} from 'node:test'
import assert from 'node:assert/strict'
import {leerOBJ, codigo} from './malla.mjs'

const base='v 0 0 0\nv 1 0 0\nv 0 0.5 0\n'
test('conserva la escala y acepta caras texturizadas sin leer sus recursos',()=>{
  const m=leerOBJ('mtllib archivo.mtl\n'+base+'f 1/1 2/2 3/3')
  assert.deepEqual(m.puntos,[0,0,0,1,0,0,0,.5,0])
  assert.deepEqual(m.caras,[0,1,2])
  assert.ok(!codigo(m).includes('archivo.mtl'))
})
test('no genera geometría con índices falsos, infinitos o sin caras',()=>{
  for(const extra of ['','f 1 2 4','f 1 2 0','f 1 2 2','v NaN 0 1\nf 1 2 3','v 1e99 0 0\nf 1 2 3']){
    assert.throws(()=>leerOBJ(base+extra))
  }
})
test('ubica los triángulos de la segunda ancla',()=>{
  assert.deepEqual(leerOBJ(base+'f 1 2 3\n'+base+'f 6 5 4').caras,[0,1,2,5,4,3])
})
