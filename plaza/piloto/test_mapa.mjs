import test from 'node:test'
import assert from 'node:assert/strict'
import { corte, proyectar } from './mapa.mjs'

test('localiza un borde horizontal y usa un punto medio sin contraste',()=>{
  const data=new Uint8ClampedArray(100*100*4)
  const foto={width:100,height:100,data}
  assert.equal(corte(foto),50)
  data.fill(255,63*100*4)
  assert.equal(corte(foto),63)
})
test('la pared y la mesa coinciden al girar y conservan la marca',()=>{
  for(const giro of [-60,0,45]){
    const {pared,mesa,punto}=proyectar(800,600,40,giro,30)
    assert.deepEqual(pared(120,240),mesa(120,240))
    assert.deepEqual(punto(1500,4000),mesa(120,240))
    assert.deepEqual(punto(1500,1000),pared(120,60))
    assert.deepEqual(punto(1500,9000),mesa(120,540))
    assert.ok(mesa(120,540)[1]>pared(120,60)[1])
  }
})
