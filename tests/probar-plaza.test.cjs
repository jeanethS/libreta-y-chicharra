const { test } = require('node:test')
const assert = require('node:assert/strict')
const { registrarFallo } = require('../scripts/probar-plaza.cjs')

test('registra navegación fallida sin frame disponible',()=>{
  const errores=[], abortados=[]
  const request={
    resourceType:()=> 'document',
    failure:()=>({errorText:'net::ERR_ABORTED'}),
    url:()=> 'http://127.0.0.1/',
    frame:()=>{ throw Error('Frame no disponible') },
  }
  assert.doesNotThrow(()=>registrarFallo(request,{},errores,abortados))
  assert.deepEqual(errores,['net::ERR_ABORTED: http://127.0.0.1/'])
  assert.deepEqual(abortados,[])
})
