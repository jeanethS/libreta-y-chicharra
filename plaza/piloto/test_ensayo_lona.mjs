import test from 'node:test'
import assert from 'node:assert/strict'
import { comparar } from './lona.mjs'
import { ajustarUmbral, decidir, muestrasSimuladas } from '../../scripts/ensayo-lona.mjs'

const m=(puesto,base,actual,retirada)=>({puesto,base,actual,retirada,evidencia:'simulada'})

test('con el factor de producción decide igual que comparar',()=>{
  const base=[.12,.2,.3,.1,.07,0]
  const actual=[.03,.2,.01,.1,.05,0]
  const viejo=comparar(base,actual)
  const nuevo=[1,2,3,4,5].filter(n=>decidir(base[n-1],actual[n-1],.3))
  assert.deepEqual(nuevo,viejo)
})

test('exige puestos separados y evidencia etiquetada',()=>{
  const a=m('p1',.12,.05,true)
  assert.throws(()=>ajustarUmbral([a],{entrenar:['p1'],probar:['p1']}),/separados/)
  assert.throws(()=>ajustarUmbral([a],{entrenar:['p1'],probar:['p2']}),/prueba/)
  assert.throws(()=>ajustarUmbral([{...a,evidencia:undefined},m('p2',.12,.05,true)],
    {entrenar:['p1'],probar:['p2']}),/evidencia/)
})

test('aplica el umbral nuevo si no empeora en los puestos de prueba',()=>{
  const r=ajustarUmbral([m('p1',.12,.05,true),m('p2',.12,.05,true)],{entrenar:['p1'],probar:['p2']})
  assert.equal(r.aplicado,true)
  assert.ok(r.factor>.3)
  assert.equal(r.prueba.nuevo.omitidas,0)
  assert.equal(r.prueba.actual.omitidas,1)
  assert.equal(r.evidencia,'simulada')
})

test('regresa al umbral actual si empeora en prueba',()=>{
  const r=ajustarUmbral([m('p1',.12,.05,true),m('p2',.12,.05,false)],{entrenar:['p1'],probar:['p2']})
  assert.equal(r.aplicado,false)
  assert.equal(r.factor,.3)
  assert.equal(r.prueba.nuevo.falsas,1)
})

test('el ensayo simulado nunca deja la prueba peor que el umbral actual',()=>{
  for (const semilla of [1,2,3,4,5,6,7]) {
    const r=ajustarUmbral(muestrasSimuladas(semilla),{entrenar:['p1','p2','p3','p4'],probar:['p5','p6']})
    assert.ok(r.prueba.final.costo<=r.prueba.actual.costo,'semilla '+semilla)
    assert.equal(r.prueba.final,r.aplicado?r.prueba.nuevo:r.prueba.actual)
    assert.equal(r.evidencia,'simulada')
  }
})
