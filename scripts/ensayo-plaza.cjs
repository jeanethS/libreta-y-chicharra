// Dos compradoras y una vendedora en sesiones independientes. Las peticiones salen juntas y la semilla fija el orden de llegada.
const {chromium} = require('playwright')
const {spawn} = require('node:child_process')
const {createInterface} = require('node:readline')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {resolve} = require('node:path')

async function ensayo(semilla) {
  assert(Number.isSafeInteger(semilla))
  const sitio = resolve(process.env.PLAZA_PAQUETE)
  const python = (args) => spawn('python3', ['-u', ...args], {stdio:['pipe','pipe','inherit'],
    env:{...process.env, PYTHONPATH:'.', AWS_EC2_METADATA_DISABLED:'true', AWS_ACCESS_KEY_ID:'testing',
      AWS_SECRET_ACCESS_KEY:'testing', AWS_CONFIG_FILE:'/dev/null', AWS_SHARED_CREDENTIALS_FILE:'/dev/null'}})
  const server = python(['scripts/sitio-ensayo.py',sitio])
  const api = python(['scripts/ensayo-plaza.py'])
  const salida = createInterface({input:api.stdout})[Symbol.asyncIterator]()
  async function enviar(cliente, datos) {
    api.stdin.write(JSON.stringify([cliente, datos])+'\n')
    const linea = await salida.next()
    assert(!linea.done,'El servicio simulado terminó antes de responder')
    return JSON.parse(linea.value)
  }
  let chrome
  try {
    const puerto = Number((await once(server.stdout,'data'))[0])
    assert(Number.isInteger(puerto) && puerto > 0 && puerto <= 65535)
    const inicio = 'http://127.0.0.1:'+puerto+'/'
    chrome = await chromium.launch({channel:'chrome'})
    const turno = Math.abs(semilla % 2)
    const pedidos = [], respuestas = []
    let repetir, iniciar, liberar
    const primero = new Promise(resolve=>{ liberar=resolve })
    const barrera = new Promise(resolve=>{ iniciar=resolve })
    async function abrir(cliente,i){
      const pagina = await chrome.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
      pagina.setDefaultTimeout(20000)
      await pagina.addInitScript(()=>sessionStorage.setItem('sesion','prueba'))
      await pagina.route('**/*',async ruta=>{
        try {
          const req = ruta.request()
          if(req.url().startsWith(inicio)) return ruta.continue()
          if(req.method()!=='POST' || !req.url().endsWith('/plaza')) return ruta.abort()
          const d = req.postDataJSON()
          if(d.accion==='pedir' && !pedidos[i]) {
            pedidos[i] = d
            if(pedidos[0] && pedidos[1]) iniciar()
            await barrera
            if(i!==turno) await primero
          }
          const [status,json] = await enviar(cliente,d)
          if(d.accion==='pedir') {
            if(!respuestas[i]) {
              respuestas[i] = {status, version:json.acuse?.version}
              if(i===turno) {
                liberar()
                return ruta.abort('connectionreset')
              }
            } else repetir = {status, version:json.acuse?.version, mismoId:pedidos[i].solicitud===d.solicitud}
          }
          return ruta.fulfill({status,json})
        } catch(error) {
          console.error(error)
          return ruta.abort()
        }
      })
      return pagina
    }
    const clientes = ['ana','luz']
    const paginas = await Promise.all(clientes.map(abrir))
    await Promise.all(paginas.map(p=>p.goto(inicio)))
    const pedir = p=>p.locator('[data-accion="pedir"]').click()
    await Promise.all(paginas.map(pedir))
    const ganadora = paginas[turno]
    await ganadora.getByText('Se perdió la respuesta.',{exact:false}).waitFor()
    const inicioReintento = performance.now()
    await pedir(ganadora)
    const versiones = await Promise.all(paginas.map(async pagina=>{
      await pagina.getByText('Agotada por ahora',{exact:false}).waitFor()
      return Number(await pagina.locator('.puesto').getAttribute('data-version'))
    }))
    const ms = Math.round(performance.now()-inicioReintento)
    const [codigo,vista] = await enviar('sol',{accion:'ver'})
    const activos = vista.pedidos.filter(p=>p.estado==='solicitado').length
    const stock = vista.puestos[0].piezas[0].disponibles
    assert.equal(codigo,200)
    assert.equal(respuestas[turno].status,200)
    assert.equal(respuestas[1-turno].status,409)
    assert.ok(pedidos[turno].solicitud)
    assert.deepEqual(repetir,{...respuestas[turno],mismoId:true})
    assert.deepEqual(versiones,[vista.puestos[0].version,vista.puestos[0].version])
    assert.equal(repetir.version,vista.puestos[0].version)
    assert.equal(activos,1)
    assert.equal(stock,0)
    assert.ok(ms<=20000)

    const puesto = vista.puestos[0]
    const pedido = vista.pedidos[0]
    const pieza = puesto.piezas.find(p=>p.id===pedido.pieza)
    const entrega = {puesto:puesto.id,pedido:pedido.id}
    const [confirmacion,datos] = await enviar('sol',{accion:'confirmar',...entrega,version:puesto.version})
    assert.equal(confirmacion,200)
    const [rechazo] = await enviar(clientes[1-turno],{accion:'llegue',...entrega,version:datos.acuse.version})
    assert.equal(rechazo,403)

    const vendedora = await abrir('sol')
    const radar = vendedora.locator('#entregas-privadas li')
    await Promise.all([vendedora.goto(inicio+'entregas/'),ganadora.reload()])
    await radar.getByText('Sin aviso',{exact:true}).waitFor()
    assert.ok((await radar.innerText()).includes(puesto.nombre+' · '+pieza.nombre))
    await ganadora.locator('[data-accion="llegue"]').click()
    await radar.getByText('Ya llegué',{exact:true}).waitFor()

    const otra = paginas[1-turno]
    await otra.goto(inicio+'entregas/')
    await otra.locator('#entregas-privadas').getByText('No tienes entregas confirmadas.').waitFor()
    assert.equal(await otra.locator('#entregas-privadas li').count(),0)
    const vence = Number(await radar.locator('[data-vence]').getAttribute('data-vence'))
    assert.ok(vence*1000>Date.now())
    await vendedora.clock.setFixedTime(new Date(vence*1000))
    await radar.getByText('Sin aviso',{exact:true}).waitFor()
    console.log(JSON.stringify({semilla,respuestas,repetir,versiones,ms,activos,stock,rechazo}))
  } finally {
    api.stdin.end()
    server.kill()
    await chrome?.close()
  }
}
ensayo(Number(process.argv[2]??42)).catch(error=>{console.error(error);process.exitCode=1})
