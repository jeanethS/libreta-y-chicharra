const assert = require('node:assert/strict')
const {Resources} = require('./cdk.out/Bazar.template.json')
const permisos = Object.entries(Resources).filter(([,r])=>r.Type==='AWS::IAM::Policy')
  .flatMap(([id,r])=>r.Properties.PolicyDocument.Statement
    .filter(s=>[s.Action].flat().includes('dynamodb:ConditionCheckItem'))
    .map(s=>({id, recurso:s.Resource})))

assert.equal(permisos.length, 1)
assert.match(permisos[0].id, /^procesarServiceRole/)
assert.match(permisos[0].recurso['Fn::GetAtt'][0], /^Inventario/)
