import {test} from 'node:test'
import assert from 'node:assert/strict'
import {aviso, muestrear, relieve} from './relieve.mjs'

function foto(w, h, pintar){
  const data=new Uint8ClampedArray(w*h*4)
  pintar(data, w, h)
  return {width:w, height:h, data}
}

test('el aviso dice que el relieve es estimado y no es medida',()=>{
  assert.match(aviso, /estimado/i)
  assert.match(aviso, /no es una medida/)
})

test('las anclas del borde quedan en cero',()=>{
  const img=foto(16, 16, (d, w)=>{
    for(let y=0;y<16;y++) for(let x=0;x<16;x++){
      const o=(y*w+x)*4
      const claro=x>5 && x<10 && y>5 && y<10
      d[o]=d[o+1]=d[o+2]=claro?255:0
      d[o+3]=255
    }
  })
  const m=muestrear(img)
  for(const [u, s] of [[0,0],[1,0],[0,1],[1,1],[0,.4],[1,.2],[.3,0],[.7,1]]){
    assert.equal(relieve(m, u, s), 0)
  }
  assert.ok(relieve(m, .5, .5)>relieve(m, .5, .12))
})

test('una foto plana no separa las anclas',()=>{
  const img=foto(4, 4, d=>{
    for(let i=0;i<d.length;i+=4){ d[i]=d[i+1]=d[i+2]=40; d[i+3]=255 }
  })
  const m=muestrear(img)
  assert.equal(relieve(m, .2, .8), 0)
  assert.equal(relieve(m, 0, .5), relieve(m, 1, .5))
})

test('el muestreo queda acotado y rechaza una foto vacía',()=>{
  const img=foto(4, 4, d=>{ d.fill(128); for(let i=3;i<d.length;i+=4) d[i]=255 })
  const m=muestrear(img, 400, 400)
  assert.ok(m.cols<=32 && m.filas<=24)
  assert.equal(m.alturas.length, m.cols*m.filas)
  assert.equal(relieve(m, NaN, .5), 0)
  assert.throws(()=>muestrear({width:0, height:0, data:new Uint8ClampedArray()}))
})
