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
    const imagen = await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1])
    const emitido = {texto:'QR del puesto por $35.00. Vale por un cobro y vence en 10 minutos.',imagen}
    await page.route('**/*', async ruta => {
      const req = ruta.request()
      const path = new URL(req.url()).pathname
      if (path === '/calculadora' || path === '/bocina')
        return ruta.fulfill({body:readFileSync('chicharra/static'+path+'.html'),contentType:'text/html; charset=utf-8'})
      if (path === '/bocina/eventos') return ruta.fulfill({json:{ultimo:0,pregones:[]}})
      if (path !== '/mensaje') return ruta.abort()
      solicitudes.push(req.postDataJSON().texto)
      if (solicitudes.at(-1) === 'confirmar 789ABC') return ruta.fulfill({status:429,json:{error:'Espera un minuto.'}})
      if (solicitudes.at(-1) === 'confirmar 456ABC') return ruta.abort()
      if (solicitudes.at(-1) === 'confirmar 123ABC') return ruta.fulfill({json:emitido})
      if (solicitudes.at(-1) === 'cobra 1') return ruta.fulfill({status:503,json:{error:'Revisa el estado antes de volver a cobrar.'}})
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
        const ayuda = page.locator('.audio')
        const acceso = ayuda.locator('a, summary')
        await acceso.focus()
        await page.keyboard.press('Enter')
        assert.equal(await ayuda.locator('details[open]').count(),1,
          'La calculadora debe explicar el acceso sin abrir una bocina sin clave')
        assert.equal(page.context().pages().length,1)
        assert.equal(await page.inputValue('#token'),'prueba')
        await page.keyboard.press('Enter')
        assert.equal(await ayuda.locator('details[open]').count(),0)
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

        await page.fill('#monto','35.00')
        await page.click('#cobro button[type=submit]')
        await page.fill('#codigo','123ABC')
        await page.click('#confirmacion button')
        await page.waitForSelector('#qr')
        const originales = ['cobra 35.0','cobra 1','cobra 35.00','confirmar 123ABC']
        for (const editar of [
          () => page.click('#limpiar'),
          () => tecla('2'),
          () => tecla('Borrar último carácter'),
          () => page.fill('#monto','12')
        ]) {
          await editar()
          assert.equal(await page.isVisible('#qr'),true,'editar el siguiente monto ocultó el QR emitido')
          assert.equal(await page.getAttribute('#qr','src'),'data:image/png;base64,'+imagen)
          assert.equal(await page.textContent('#respuesta'),emitido.texto)
          assert.equal(await page.isVisible('#confirmacion'),false)
          assert.deepEqual(solicitudes,originales)
        }
        await page.fill('#token','otro-puesto')
        assert.equal(await page.isVisible('#qr'),false)
        assert.equal(await page.textContent('#respuesta'),'')
        assert.deepEqual(solicitudes,originales)
        await page.click('#cobro button[type=submit]')
        await page.fill('#codigo','456ABC')
        await page.click('#confirmacion button')
        await page.waitForFunction(() => !document.getElementById('monto').readOnly)
        assert.match(await page.textContent('#respuesta'), /movimientos.*antes de volver a cobrar/i)
        assert.equal(await page.isVisible('#confirmacion'),false)
        originales.push('cobra 12','confirmar 456ABC')
        assert.deepEqual(solicitudes,originales)
        await page.click('#cobro button[type=submit]')
        await page.fill('#codigo','789ABC')
        await page.click('#confirmacion button')
        await page.waitForFunction(() => !document.getElementById('monto').readOnly)
        assert.equal(await page.textContent('#respuesta'),'Espera un minuto.')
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
