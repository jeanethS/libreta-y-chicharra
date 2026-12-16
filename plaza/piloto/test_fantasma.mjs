import test from 'node:test'
import assert from 'node:assert/strict'
import { CLAVE, guardar, leer, borrar, comparar, vista } from './fantasma.mjs'

function caja(){
  const m=new Map()
  return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}
}
const piezas=[
  {id:0,nombre:'Cuarzo',estado:'Disponible',alias:'Ana',hora:'12:30'},
  {id:1,nombre:'Collar',estado:'Confirmado',alias:'Lupe'},
  {id:2,nombre:'Anillo',estado:'Disponible'},
]

test('guardar es opt-in y solo anota id y stock',()=>{
  const a=caja()
  assert.equal(leer(a),null)
  const foto=guardar(a,piezas)
  assert.deepEqual(foto,[{id:0,stock:1},{id:1,stock:0},{id:2,stock:1}])
  assert.equal(a.getItem(CLAVE).includes('Ana'),false)
  assert.equal(a.getItem(CLAVE).includes('alias'),false)
  assert.deepEqual(leer(a),foto)
})

test('compara stock previo, agotadas, ausentes y restauradas',()=>{
  const antes=[{id:0,stock:1},{id:1,stock:0},{id:3,stock:1}]
  const ahora=[
    {id:0,nombre:'Cuarzo',estado:'Solicitado'},
    {id:1,nombre:'Collar',estado:'Disponible'},
    {id:2,nombre:'Anillo',estado:'Disponible'},
  ]
  const r=comparar(antes,ahora)
  assert.deepEqual(r.agotadas.map(x=>x.id),[0])
  assert.deepEqual(r.restauradas.map(x=>x.id),[1])
  assert.deepEqual(r.ausentes.map(x=>x.id),[3])
  const html=vista(antes,ahora)
  assert.match(html,/Cuarzo: antes 1, ahora 0\. Agotada/)
  assert.match(html,/Collar: antes 0, ahora 1\. Restaurada/)
  assert.match(html,/Anillo: antes sin dato, ahora 1\. Nueva/)
  assert.match(html,/Pieza 3: antes 1, ahora 0\. Ausente/)
  assert.match(html,/data-fantasma="guardar"/)
  assert.match(html,/data-fantasma="borrar"/)
})

test('borrar quita la foto y descarta datos de personas',()=>{
  const a=caja()
  guardar(a,piezas)
  a.setItem(CLAVE,JSON.stringify([{id:1,stock:1,alias:'Ana'},{id:'x',stock:1},{stock:1}]))
  assert.deepEqual(leer(a),[{id:1,stock:1}])
  assert.equal(JSON.stringify(leer(a)).includes('Ana'),false)
  borrar(a)
  assert.equal(leer(a),null)
  a.setItem(CLAVE,'{')
  assert.equal(leer(a),null)
  const vacio=vista(null,piezas)
  assert.match(vacio,/Guarda en este dispositivo/)
  assert.equal(vacio.includes('data-fantasma="borrar"'),false)
})

test('una referencia ilegible no marca todo el catálogo como nuevo',()=>{
  const a=caja()
  for(const filas of [[null,{id:1,stock:2}],[{id:-1,stock:1}],[{id:Number.MAX_SAFE_INTEGER+1,stock:0}]]){
    a.setItem(CLAVE,JSON.stringify(filas))
    assert.equal(leer(a),null)
  }
  a.setItem(CLAVE,'[]')
  assert.deepEqual(leer(a),[])
})

test('los duplicados idénticos se cuentan una vez y los contradictorios invalidan la referencia',()=>{
  const a=caja(), fila={id:0,stock:1}
  a.setItem(CLAVE,JSON.stringify([fila,fila]))
  assert.deepEqual(leer(a),[fila])
  const conflicto=[fila,{id:0,stock:0}]
  for(const filas of [conflicto,conflicto.slice().reverse()]){
    a.setItem(CLAVE,JSON.stringify(filas))
    assert.equal(leer(a),null)
  }
})

test('guardar existencias contradictorias conserva la última referencia válida',()=>{
  const a=caja()
  const imagen=guardar(a,[piezas[0],piezas[0]])
  assert.deepEqual(imagen,[{id:0,stock:1}])
  assert.throws(()=>guardar(a,[piezas[0],{id:0,estado:'Confirmado'}]))
  assert.deepEqual(leer(a),imagen)
})
