import test from 'node:test'
import assert from 'node:assert/strict'
import { ruta, ficha, anuncio } from './enlaces.mjs'
const pieza={id:'F1',nombre:'Cuarzo',precio:3550,disponibles:0}
const puestos=['a','b'].map(c=>({id:c.repeat(24),nombre:'Sol '+c,piezas:[pieza],pedidos:['privado']}))

test('F1 conserva el puesto y resuelve agotada al recargar',()=>{
  const path=ruta(puestos[1],pieza)
  assert.equal(ficha(path,puestos).puesto,puestos[1])
  assert.equal(ficha(path.slice(0,-1),puestos).pieza, pieza)
  assert.equal(ficha(path.replace('F1','F3'),puestos),null)
  assert.equal(ficha('//otro.dominio',puestos),null)
})
test('texto público sin datos privados ni promesa de apartado',()=>{
  const s=anuncio(puestos[0],pieza)
  assert.match(s,/35.50/)
  assert.match(s,/Agotada/)
  assert.doesNotMatch(s,/privado|Mío/)
  assert.match(anuncio(puestos[0],{...pieza,disponibles:1}),/Mío/)
})

import { readFileSync } from 'node:fs'
test('las fichas con diagonal final reciben la página y sus encabezados',()=>{
  const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)))
  for (const url of [ruta(puestos[0]),ruta(puestos[0],pieza)]) {
    const aplica=r=>new RegExp('^'+r.source+'$').test(url)
    assert.equal(config.rewrites.find(aplica)?.destination,'/index.html')
    assert.ok(config.headers.find(aplica)?.headers.some(h=>h.key==='Content-Security-Policy'))
  }
})
