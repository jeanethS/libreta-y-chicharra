import test from 'node:test'
import assert from 'node:assert/strict'
import { comparar, FACTOR_FIJO, crearCalibracion, anotarCorreccion, reiniciarCalibracion } from './lona.mjs'

const base=[.25,.25,.25,.25,.25,0]
const hueco=[.078,.25,.25,.25,.25,0]

test('comparar conserva el factor fijo',()=>{
  assert.equal(FACTOR_FIJO,.3)
  assert.deepEqual(comparar(base,hueco),[])
})

test('una corrección no mueve el umbral ni guarda lecturas',()=>{
  const cal=crearCalibracion()
  const r=anotarCorreccion(cal,base,hueco,[1])
  assert.equal(r.aplicado,false)
  assert.equal(r.factor,FACTOR_FIJO)
  assert.equal(JSON.stringify(cal).includes('0.078'),false)
})

test('afina solo si el grupo de prueba mejora y sigue acotado',()=>{
  const cal=crearCalibracion()
  anotarCorreccion(cal,base,hueco,[1])
  const r=anotarCorreccion(cal,base,hueco,[1])
  assert.equal(r.aplicado,true)
  assert.ok(r.factor>FACTOR_FIJO && r.factor<=.4)
  assert.deepEqual(comparar(base,hueco,r.factor),[1])
  assert.equal(JSON.stringify(cal).includes('0.078'),false)
})

test('si la prueba empeora se queda el umbral fijo',()=>{
  const cal=crearCalibracion()
  anotarCorreccion(cal,base,hueco,[1])
  const r=anotarCorreccion(cal,base,hueco,[])
  assert.equal(r.aplicado,false)
  assert.equal(r.factor,FACTOR_FIJO)
  assert.deepEqual(comparar(base,hueco,r.factor),[])
})

test('restablecer vuelve al fijo y borra los conteos',()=>{
  const cal=crearCalibracion()
  anotarCorreccion(cal,base,hueco,[1])
  anotarCorreccion(cal,base,hueco,[1])
  reiniciarCalibracion(cal)
  assert.equal(cal.factor,FACTOR_FIJO)
  assert.equal(cal.aplicado,false)
  assert.equal(cal.n,0)
  assert.equal(anotarCorreccion(cal,base,hueco,[1]).aplicado,false)
})
