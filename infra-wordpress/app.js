const { App, Stack, CfnOutput, BootstraplessSynthesizer, aws_ec2: ec2, aws_iam: iam } = require('aws-cdk-lib')
const { readFileSync } = require('node:fs')
const { gzipSync } = require('node:zlib')

const url = process.env.CATALOGO_URL
if (!/^https:\/\/[a-z0-9]+\.execute-api\.us-east-2\.amazonaws\.com\/catalogo$/.test(url)) {
  throw Error('CATALOGO_URL debe ser CatalogoUrl en us-east-2')
}
const bucket = process.env.FOTOS_BUCKET
if (!/^[a-z0-9-]{3,63}$/.test(bucket || '')) throw Error('Falta el bucket privado de fotos')
const zip = readFileSync(process.env.CHICHARRA_ZIP).toString('base64')
const setup = readFileSync('arranque.sh', 'utf8').replace('@CATALOGO@', url).replace('@ZIP@', zip).replace('@BUCKET@', bucket)
const data = gzipSync(setup, { level: 9 })
if (data.length > 16384) throw Error('User data excede el límite de EC2')

const app = new App()
const stack = new Stack(app, 'ChicharraWp', {
  env: { region: 'us-east-2' }, synthesizer: new BootstraplessSynthesizer()
})
const access = new ec2.CfnSecurityGroup(stack, 'Web', {
  groupDescription: 'ACME y catalogo HTTPS',
  securityGroupIngress: [80, 443].map(port => ({
    ipProtocol: 'tcp', fromPort: port, toPort: port, cidrIp: '0.0.0.0/0'
  }))
})
const role = new iam.Role(stack, 'Entrega', {
  assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
  inlinePolicies: { clave: new iam.PolicyDocument({ statements: [new iam.PolicyStatement({
    actions: ['ssm:PutParameter'],
    resources: [stack.formatArn({service: 'ssm', resource: 'parameter', resourceName: 'ChicharraWp/*'})],
    conditions: { StringEquals: { 'ssm:Overwrite': 'false' } }
  }), new iam.PolicyStatement({
    actions: ['s3:GetObject'],
    resources: [1, 2, 3].map(i => 'arn:aws:s3:::' + bucket + '/demo/F' + i + '.jpg')
  })] }) }
})
const profile = new iam.CfnInstanceProfile(stack, 'Perfil', { roles: [role.roleName] })
const server = new ec2.CfnInstance(stack, 'Tienda', {
  instanceType: 't3a.small', creditSpecification: { cpuCredits: 'standard' },
  imageId: '{{resolve:ssm:/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id}}',
  iamInstanceProfile: profile.ref, securityGroups: [access.ref],
  instanceInitiatedShutdownBehavior: 'terminate',
  metadataOptions: { httpTokens: 'required', httpPutResponseHopLimit: 1 },
  blockDeviceMappings: [{ deviceName: '/dev/sda1', ebs: {
    volumeType: 'gp3', volumeSize: 12, encrypted: true, deleteOnTermination: true
  }}],
  userData: data.toString('base64')
})
new CfnOutput(stack, 'WordPress', { value: 'https://' + server.attrPublicIp })
new CfnOutput(stack, 'Instancia', { value: server.ref })
app.synth()
