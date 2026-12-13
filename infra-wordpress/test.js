const assert = require('node:assert/strict')
const fs = require('node:fs')
const { gunzipSync } = require('node:zlib')
const { spawnSync } = require('node:child_process')
const catalog = 'https://example.execute-api.us-east-2.amazonaws.com/catalogo'
function build(url) {
  return spawnSync(process.execPath, ['app.js'], {
    env: { ...process.env, FOTOS_BUCKET: 'fotos-demo-bazar', CDK_OUTDIR: 'cdk.out', CATALOGO_URL: url }, encoding: 'utf8'
  })
}

const good = build(catalog)
assert.equal(good.status, 0, good.stderr)
const { Resources } = JSON.parse(fs.readFileSync('cdk.out/ChicharraWp.template.json'))
const byType = type => Object.values(Resources).filter(r => r.Type === type).map(r => r.Properties)
const [ec2] = byType('AWS::EC2::Instance')
assert.equal(byType('AWS::EC2::Instance').length, 1)
assert.equal(ec2.InstanceInitiatedShutdownBehavior, 'terminate')
assert.equal(ec2.CreditSpecification.CPUCredits, 'standard')
assert.equal(ec2.MetadataOptions.HttpTokens, 'required')
assert.equal(ec2.BlockDeviceMappings[0].Ebs.DeleteOnTermination, true)
assert.equal(ec2.BlockDeviceMappings[0].Ebs.Encrypted, true)
assert.deepEqual(byType('AWS::EC2::SecurityGroup')[0].SecurityGroupIngress.map(
  x => [x.IpProtocol, x.FromPort, x.ToPort]), [['tcp', 80, 80], ['tcp', 443, 443]])
const data = Buffer.from(ec2.UserData, 'base64')
assert(data.length <= 16384)
const setup = gunzipSync(data).toString()
assert(setup.includes(catalog))
assert(setup.includes('poweroff'))
assert(setup.includes('fotos-demo-bazar'))
assert.equal(spawnSync('bash', ['-n'], { input: setup }).status, 0)
assert.notEqual(build(catalog + "';exit").status, 0)
console.log('Plantilla y arranque válidos')
