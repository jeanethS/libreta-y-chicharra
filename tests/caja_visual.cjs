// Ejecutar con el mismo Playwright que scripts/probar-plaza.cjs. Todo el tráfico se simula.
const { chromium } = require('playwright')
const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')

async function prueba() {
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const page = await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(3000)
    const solicitudes = []
    await page.route('**/*', async ruta => {
      const req = ruta.request()
      const path = new URL(req.url()).pathname
      if (path === '/calculadora' || path === '/bocina')
        return ruta.fulfill({body:readFileSync('chicharra/static'+path+'.html'),contentType:'text/html; charset=utf-8'})
      if (path === '/bocina/eventos') return ruta.fulfill({json:{ultimo:0,pregones:[]}})
      if (path !== '/mensaje') return ruta.abort()
      solicitudes.push(req.postDataJSON().texto)
      if (solicitudes.length > 1) return ruta.fulfill({status:503,json:{error:'Revisa el estado antes de volver a cobrar.'}})
      return ruta.fulfill({json:{texto:'Para continuar, confirmar 123ABC'}})
    })
    await page.addInitScript(() => {
      window.speechSynthesis.speak = u => { window.locucion = u; u.dispatchEvent(new Event('start')) }
    })
    for (const vista of ['calculadora','bocina']) {
      await page.goto('https://puesto.invalid/'+vista)
      for (const width of [1280,320,390]) {
        await page.setViewportSize({width,height:812})
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
      }
      if (vista === 'calculadora') {
        await page.fill('#token','prueba')
        const tecla = texto => page.locator('#teclas').getByRole('button',{name:texto,exact:true}).click()
        assert.equal(await page.locator('#teclas button').count(),12)
        for (const t of ['3','5','.','0','.','1','Borrar último carácter']) await tecla(t)
        assert.equal(await page.inputValue('#monto'),'35.0')
        assert.deepEqual(solicitudes,[])
        await page.click('#cobro button[type=submit]')
        await page.waitForSelector('#codigo')
        assert.deepEqual(solicitudes,['cobra 35.0'])
        await page.fill('#codigo','123ABC')
        await page.fill('#monto','12')
        assert.equal(await page.isVisible('#codigo'),false)
        assert.equal(await page.inputValue('#codigo'),'')
        await page.click('#limpiar')
        assert.equal(await page.inputValue('#monto'),'')
        assert.deepEqual(solicitudes,['cobra 35.0'])
        await page.fill('#monto','1')
        await page.press('#monto','Enter')
        await page.waitForSelector('#respuesta:not(:empty)')
        await tecla('2')
        assert.match(await page.textContent('#respuesta'),/Revisa el estado/)
        assert.deepEqual(solicitudes,['cobra 35.0','cobra 1'])
      } else {
        await page.fill('#volumen','50')
        await page.focus('#activar')
        await page.keyboard.press('Enter')
        assert.equal(await page.evaluate(()=>window.locucion.volume),.5)
        assert.equal(await page.locator('#altavoz').getAttribute('class'),'hablando')
        await page.evaluate(()=>window.locucion.dispatchEvent(new Event('end')))
        assert.equal(await page.locator('#altavoz').getAttribute('class'),'')
      }
    }
  } finally { await browser.close() }
}
prueba().catch(e=>{ console.error(e); process.exitCode=1 })
