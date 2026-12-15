const cdk = require('aws-cdk-lib')
const { aws_lambda: lambda, aws_dynamodb: db, aws_sqs: sqs, aws_iam: iam,
  aws_apigatewayv2: gateway, Duration, CfnOutput } = cdk
const fs = require('node:fs')
const app = new cdk.App()
const stack = new cdk.Stack(app, 'Bazar', { env: { region: 'us-east-2' } })
const key = name => ({ name, type: db.AttributeType.STRING })
const table = new db.Table(stack, 'Inventario', {
  partitionKey: key('pk'), sortKey: key('sk'), timeToLiveAttribute: 'expira',
  billingMode: db.BillingMode.PAY_PER_REQUEST, removalPolicy: cdk.RemovalPolicy.RETAIN
})
const options = { fifo: true, contentBasedDeduplication: true, enforceSSL: true, encryption: sqs.QueueEncryption.SQS_MANAGED,
  retentionPeriod: Duration.days(14) }
const dlq = new sqs.Queue(stack, 'Fallidos', options)
const queue = new sqs.Queue(stack, 'Eventos', {
  ...options, visibilityTimeout: Duration.seconds(540),
  deadLetterQueue: { queue: dlq, maxReceiveCount: 3 }
})
const arn = new cdk.CfnParameter(stack, 'SecretoArn', { type: 'String', noEcho: true,
  allowedPattern: 'arn:aws:secretsmanager:us-east-2:[0-9]{12}:secret:.+' })
const secret = cdk.aws_secretsmanager.Secret.fromSecretCompleteArn(stack, 'Config', arn.valueAsString)
const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'bazar-'))
for (const file of ['lambdas/flujo.py', 'chicharra/apartados.py', 'chicharra/woo.py', 'chicharra/png.py',
  'lambdas/bazar.py', 'chicharra/firma.py', 'chicharra/whatsapp.py', 'chicharra/pey.py']) {
  fs.mkdirSync(dir + '/' + file.split('/')[0], { recursive: true })
  fs.copyFileSync('../' + file, dir + '/' + file)
}
const code = lambda.Code.fromAsset(dir)
function fn(handler, actions, environment = { TABLA: table.tableName }) {
  const f = new lambda.Function(stack, handler, {
    code, handler: 'lambdas.bazar.' + handler, runtime: lambda.Runtime.PYTHON_3_12,
    timeout: Duration.seconds(handler === "procesar" ? 90 : 15), environment
  })
  if (actions.length) f.addToRolePolicy(new iam.PolicyStatement({
    resources: [table.tableArn],
    conditions: handler === 'catalogo' ? { 'ForAllValues:StringEquals': { 'dynamodb:LeadingKeys': ['pieza'] } } : {},
    actions: actions.map(a => 'dynamodb:' + a)
  }))
  return f
}
const catalog = fn('catalogo', ['Query'])
const reserve = fn('apartar', ['GetItem', 'UpdateItem', 'PutItem'])
const worker = fn('procesar', ['Query', 'PutItem', 'GetItem', 'UpdateItem', 'ConditionCheckItem'],
  { TABLA: table.tableName, SECRETO: arn.valueAsString })
secret.grantRead(worker)
worker.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(queue, { batchSize: 1 }))
const receiver = fn('webhook', [], { SECRETO: arn.valueAsString, COLA: queue.queueUrl })
secret.grantRead(receiver)
queue.grantSendMessages(receiver)
const api = new gateway.HttpApi(stack, 'Api')
api.defaultStage.node.defaultChild.defaultRouteSettings = { throttlingRateLimit: 5, throttlingBurstLimit: 10 }
function route(name, path, method, handler) {
  api.addRoutes({ path, methods: [method],
    integration: new cdk.aws_apigatewayv2_integrations.HttpLambdaIntegration(name, handler) })
  new CfnOutput(stack, name + 'Url', { value: api.apiEndpoint + path })
}
route('Catalogo', '/catalogo', gateway.HttpMethod.GET, catalog)
route('Whatsapp', '/webhooks/whatsapp', gateway.HttpMethod.POST, receiver)
api.addRoutes({ path: '/webhooks/whatsapp', methods: [gateway.HttpMethod.GET],
  integration: new cdk.aws_apigatewayv2_integrations.HttpLambdaIntegration('Verificar', receiver) })
route('Pey', '/webhooks/pey', gateway.HttpMethod.POST, receiver)
new CfnOutput(stack, 'Tabla', { value: table.tableName })
new CfnOutput(stack, 'ApartarArn', { value: reserve.functionArn })
app.synth()
fs.rmSync(dir, { recursive: true })
