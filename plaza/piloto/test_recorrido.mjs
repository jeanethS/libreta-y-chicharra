import test from 'node:test'
import assert from 'node:assert/strict'
import { puestosPublicos, tramo } from './recorrido.mjs'
import { marcado } from '../publica/mundo.mjs'

const a = 'p-'+'a'.repeat(24)
const b = 'p-'+'b'.repeat(24)

test('la maqueta solo recibe el nombre y el enlace público local',()=>{
  const puestos = puestosPublicos([
    {id:a,nombre:'A < B',pedidos:['privado'],punto:'Calle',geo:{lat:12}},
    {id:'p-123',nombre:'Ajeno'},
    {id:b,nombre:'  '},
    {id:'javascript:void(0)',nombre:'Otro'}
  ])
  assert.deepEqual(puestos,[{nombre:'A < B',href:'#'+a,color:'sol'}])
  assert.equal(marcado(puestos),'<a href="#'+a+'">A &lt; B</a>')
})

test('cada puesto cabe en una vista de hasta tres y el último tramo se ajusta al retirar puestos',()=>{
  const puestos = ['a','b','c','d','e','f','0'].map(c=>({href:'#p-'+c.repeat(24)}))
  assert.deepEqual(tramo(puestos,0),puestos.slice(0,3))
  assert.deepEqual(tramo(puestos,1),puestos.slice(3,6))
  assert.deepEqual(tramo(puestos,2),puestos.slice(6))
  assert.deepEqual(tramo(puestos.slice(0,2),2),puestos.slice(0,2))
  assert.deepEqual(tramo([],2),[])
})
