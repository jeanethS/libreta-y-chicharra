const cdk = require('aws-cdk-lib')
const {aws_cognito: auth, aws_lambda: lambda, aws_dynamodb: db, aws_apigatewayv2: http} = cdk
const fs = require('node:fs')
const app = new cdk.App()
const stack = new cdk.Stack(app, 'PlazaPiloto', {
  env: {region: 'us-east-2'}, synthesizer: new cdk.BootstraplessSynthesizer()
})
const web = 'https://bazar-chicharra.vercel.app'
const pool = new auth.CfnUserPool(stack, 'Personas', {
  usernameAttributes: ['email'], usernameConfiguration: {caseSensitive: false},
  autoVerifiedAttributes: ['email'], enabledMfas: ['SOFTWARE_TOKEN_MFA'], mfaConfiguration: 'ON',
  accountRecoverySetting: {recoveryMechanisms: [{name: 'verified_email', priority: 1}]},
  policies: {passwordPolicy: {minimumLength: 12, requireNumbers: true, requireLowercase: true, requireUppercase: true}},
  userPoolTier: 'LITE'
})
pool.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN)
const client = new auth.CfnUserPoolClient(stack, 'Web', {
  userPoolId: pool.ref, supportedIdentityProviders: ['COGNITO'], generateSecret: false,
  allowedOAuthFlowsUserPoolClient: true, allowedOAuthFlows: ['code'], allowedOAuthScopes: ['openid','email'],
  callbackUrLs: [web+'/'], logoutUrLs: [web+'/'], preventUserExistenceErrors: 'ENABLED',
  explicitAuthFlows: ['ALLOW_REFRESH_TOKEN_AUTH','ALLOW_USER_SRP_AUTH'],
  idTokenValidity: 1, accessTokenValidity: 1, refreshTokenValidity: 1
})
const domain = new auth.CfnUserPoolDomain(stack,'Acceso',{
  domain: 'plaza-chicharra-'+stack.account, userPoolId: pool.ref
})
const key = name => ({name, type: db.AttributeType.STRING})
const data = new db.Table(stack,'Datos',{
  partitionKey: key('pk'), sortKey:key('sk'), billingMode: db.BillingMode.PAY_PER_REQUEST,
  removalPolicy: cdk.RemovalPolicy.RETAIN, pointInTimeRecoverySpecification:{pointInTimeRecoveryEnabled:true}
})
const owners = new cdk.CfnParameter(stack,'Vendedoras',{type:'String', noEcho:true, default:'cerrado'})
const fn = new lambda.Function(stack,'Operar',{
  runtime:lambda.Runtime.PYTHON_3_12, handler:'index.handler', timeout:cdk.Duration.seconds(10),
  code:lambda.Code.fromInline(fs.readFileSync('../lambdas/plaza.py','utf8')),
  environment:{TABLA:data.tableName, VENDEDORAS:owners.valueAsString}
})
data.grant(fn,'dynamodb:GetItem','dynamodb:Query','dynamodb:PutItem','dynamodb:UpdateItem')
const api = new http.HttpApi(stack,'Api',{corsPreflight:{
  allowOrigins:[web],allowMethods:[http.CorsHttpMethod.GET,http.CorsHttpMethod.POST],
  allowHeaders:['authorization','content-type']
}})
api.defaultStage.node.defaultChild.defaultRouteSettings = {throttlingBurstLimit:20,throttlingRateLimit:10}
const integration = new cdk.aws_apigatewayv2_integrations.HttpLambdaIntegration('Accion',fn)
const authorizer = new cdk.aws_apigatewayv2_authorizers.HttpJwtAuthorizer('Sesion','https://cognito-idp.us-east-2.amazonaws.com/'+pool.ref,{
  jwtAudience:[client.ref]
})
api.addRoutes({path:'/plaza',methods:[http.HttpMethod.GET],integration})
api.addRoutes({path:'/plaza',methods:[http.HttpMethod.POST],integration,authorizer})
for(const [k,value] of Object.entries({ApiUrl:api.apiEndpoint+'/plaza',Pool:pool.ref,Cliente:client.ref,
  Login:'https://'+domain.ref+'.auth.us-east-2.amazoncognito.com',Tabla:data.tableName}))
  new cdk.CfnOutput(stack,k,{value})
