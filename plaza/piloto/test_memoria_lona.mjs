import test from 'node:test'
import assert from 'node:assert/strict'
import {crearCalibracion,anotarCorreccion,exportarCalibracion,leerCalibracion} from './lona.mjs'

const cal=crearCalibracion()
for(let i=0;i<3;i++) anotarCorreccion(cal,[.25,.25,.25,.25,.25,0],[.078,.25,.25,.25,.25,0],[1])

test('restaura la calibración desde conteos sin conservar atributos adicionales',()=>{
  const texto=exportarCalibracion({...cal,foto:'privada',id:12,factor:.4})
  assert.match(texto,/^[\d,\[\]]+$/)
  assert.deepEqual(leerCalibracion(texto),cal)
})

test('descarta registros truncados, ajenos o con conteos imposibles',()=>{
  const texto=exportarCalibracion(cal)
  for(const mal of [null, '{}','[1','[]',texto.slice(1),texto.replace('3','-3'),texto.replace('3','2.5')]){
    assert.equal(leerCalibracion(mal),null)
  }
  for(const mutar of [
    datos=>datos[1].pop(),
    datos=>datos[2][0].push(2),
    datos=>datos[2][0][2]=6,
    datos=>datos[2][0][0]=-1,
    datos=>datos[1][0][0]='1',
    datos=>datos[2][1][2]=0
  ]){
    const datos=JSON.parse(texto)
    mutar(datos)
    assert.equal(leerCalibracion(JSON.stringify(datos)),null)
  }
})
