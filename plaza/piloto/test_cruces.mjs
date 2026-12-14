import test from 'node:test'
import assert from 'node:assert/strict'
import { crearFlujo, normalizar, evaluarManual } from './cruces.mjs'

const marco=[[0,0],[300,0],[300,200],[0,200]]
const foto=(nombre,puntos=marco)=>({width:300,height:200,data:new Uint8ClampedArray(300*200*4),puntos,nombre})

// Doble del motor de marcas.mjs: solo para pruebas, nunca se carga en la página.
function doble(respuesta) {
  const llamadas=[]
  const revisar=(vacia,llena,actual)=>{
    llamadas.push([vacia.nombre,llena.nombre,actual.nombre])
    const r=typeof respuesta==='function'?respuesta(vacia,llena,actual):respuesta
    if (r instanceof Error) throw r
    return r
  }
  return {revisar,llamadas}
}

test('recorre calibración y revisión sin perder la calibración',()=>{
  const motor=doble((v,l,a)=>a===l?{descubiertas:[],dudosas:[]}:{descubiertas:[3,1],dudosas:[5]})
  const f=crearFlujo(motor.revisar)
  assert.equal(f.paso,'vacia')
  f.guardar(foto('vacia'))
  assert.equal(f.paso,'llena')
  f.guardar(foto('llena'))
  assert.equal(f.paso,'actual')
  assert.deepEqual(motor.llamadas,[['vacia','llena','llena']])
  assert.deepEqual(f.guardar(foto('r1')),{descubiertas:[1,3],dudosas:[5]})
  assert.equal(f.paso,'resultado')
  f.otraRevision()
  assert.equal(f.paso,'actual')
  f.guardar(foto('r2'))
  assert.deepEqual(motor.llamadas.at(-1),['vacia','llena','r2'])
  f.reiniciar()
  assert.equal(f.paso,'vacia')
  assert.equal(f.resultado,null)
})

test('pide cuatro esquinas dentro de la foto antes de usarla',()=>{
  const f=crearFlujo(doble({descubiertas:[],dudosas:[]}).revisar)
  assert.throws(()=>f.guardar(foto('vacia',marco.slice(1))),/cuatro esquinas/)
  assert.throws(()=>f.guardar(foto('vacia',[[0,0],[301,0],[300,200],[0,200]])),/cuatro esquinas/)
  assert.equal(f.paso,'vacia')
})

test('un error de calibración del motor descarta solo la foto con piezas',()=>{
  const f=crearFlujo(doble(Error('No encuentro la cruz 4 en la foto vacía.')).revisar)
  f.guardar(foto('vacia'))
  assert.throws(()=>f.guardar(foto('llena')),/cruz 4/)
  assert.equal(f.paso,'llena')
})

test('un error del control en revisión conserva la calibración',()=>{
  let llamada=0
  const f=crearFlujo(doble(()=>++llamada===2?Error('La cruz de control 6 está tapada.'):{descubiertas:[],dudosas:[]}).revisar)
  f.guardar(foto('vacia'))
  f.guardar(foto('llena'))
  assert.throws(()=>f.guardar(foto('r1')),/control 6/)
  assert.equal(f.paso,'actual')
  assert.deepEqual(f.guardar(foto('r2')),{descubiertas:[],dudosas:[]})
})

test('sin motor avisa en español y no avanza',()=>{
  const f=crearFlujo(null)
  f.guardar(foto('vacia'))
  assert.throws(()=>f.guardar(foto('llena')),/motor/)
  assert.equal(f.paso,'llena')
})

test('rechaza respuestas del motor fuera de contrato',()=>{
  for (const r of [null,{descubiertas:[1]},{descubiertas:[6],dudosas:[]},{descubiertas:[1],dudosas:[1]},
                   {descubiertas:[1.5],dudosas:[]},{descubiertas:['2'],dudosas:[]},{descubiertas:[2,2],dudosas:[]}])
    assert.throws(()=>normalizar(r),/motor/)
  assert.deepEqual(normalizar({descubiertas:[4,2],dudosas:[5,1]}),{descubiertas:[2,4],dudosas:[1,5]})
})

test('la revisión manual separa aciertos, falsas alertas, omisiones y dudas',()=>{
  assert.deepEqual(evaluarManual({descubiertas:[1,3],dudosas:[5]},[1,2,5]),
    {aciertos:[1],falsas:[3],omitidas:[2],dudasRetiradas:[5],dudasPresentes:[]})
  assert.deepEqual(evaluarManual({descubiertas:[],dudosas:[4]},[]),
    {aciertos:[],falsas:[],omitidas:[],dudasRetiradas:[],dudasPresentes:[4]})
})
