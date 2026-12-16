// Se sirve el paquete listo para publicar. Los módulos de prueba se cargan aparte.
const { readdirSync } = require('node:fs')
const { resolve } = require('node:path')
const { spawn } = require('node:child_process')
const { once } = require('node:events')

function registrarFallo(r, page, errores, abortados) {
  if (!['document','script','stylesheet','font'].includes(r.resourceType())) return
  const fallo = r.failure()?.errorText
  if (fallo==='net::ERR_ABORTED') {
    let frame
    try { frame=r.frame() } catch {}
    if (frame && frame!==page.mainFrame()) {
      abortados.push({ frame, url:r.url(), fallo })
      return
    }
  }
  errores.push(`${fallo}: ${r.url()}`)
}

async function probar() {
  const { chromium } = require('playwright')
  const server = spawn('python3', ['-u',resolve('scripts/servidor-plaza.py'),process.argv[2]],
    { stdio: ['ignore','pipe','ignore'] })
  let browser
  try {
    const [line] = await Promise.race([once(server.stdout,'data'),once(server,'exit')])
    const port = /port (\d+)/.exec(String(line))[1]
    const base = 'http://127.0.0.1:'+port+'/'
    browser = await chromium.launch({channel:'chrome'})
    for (const dir of ['piloto','publica']) {
      for (const file of readdirSync('plaza/'+dir).filter(f=>f.endsWith('.browser.mjs'))) {
        const tienda = /_(estudio|sellos)\./.test(file)
        const ruta = dir==='piloto' ? '' : tienda ? 'publica/estudio.html' : 'publica/'
        const modos = tienda || file.includes('movimiento') ? ['reduce','no-preference'] : ['no-preference']
        for (const reducedMotion of modos) {
          const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion})
          const errores = [], abortados = []
          page.on('pageerror', e=>errores.push(e.message))
          page.on('response', r=>{ if(r.status()>=400) errores.push(r.url()) })
          page.on('requestfailed', r=>registrarFallo(r,page,errores,abortados))
          const url = base+dir+'/'+file
          await page.route('**/*',route=>{
            const destino = route.request().url()
            if (destino===url) return route.fulfill({path:resolve('plaza',dir,file),contentType:'text/javascript'})
            if (destino.startsWith(base)) return route.continue()
            return route.fulfill({json:{puestos:[],pedidos:[]}})
          })
          await page.goto(base+ruta,{waitUntil:'networkidle'})
          console.log(file,reducedMotion)
          await page.evaluate(async url=>{
            const casos = Object.values(await import(url)).filter(f=>typeof f==='function')
            if (!casos.length) throw Error('Módulo sin pruebas')
            for(const caso of casos) await caso()
          },url)
          for (const {frame,url,fallo} of abortados)
            if (!frame.isDetached()) errores.push(`${fallo}: ${url}`)
          if (errores.length) throw Error(errores.join('\n'))
          await page.close()
        }
      }
    }
  } finally {
    server.kill()
    await browser?.close()
  }
}
if (require.main===module) probar().catch(error=>{ console.error(error); process.exitCode=1 })
module.exports = { registrarFallo }
