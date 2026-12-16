// Requiere Playwright y Chrome: node --test plaza/piloto/mapa.carga.test-browser.mjs
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const require=createRequire(import.meta.url)
const { chromium }=require('playwright')
const plaza=fileURLToPath(new URL('../',import.meta.url))
let server, browser, base

before(async()=>{
  server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory',plaza],{stdio:['ignore','pipe','pipe']})
  const address=await new Promise((resolve,reject)=>{
    server.stdout.once('data',data=>resolve(String(data)))
    server.once('error',reject)
    server.once('exit',code=>reject(Error(`Servidor terminó: ${code}`)))
  })
  base=`http://127.0.0.1:${address.match(/port (\d+)/)[1]}`
  browser=await chromium.launch({headless:true,channel:'chrome'})
})
after(async()=>{ await browser?.close(); server?.kill() })

async function comprobar(page,opciones){
  return page.evaluate(opciones=>import('/piloto/test_mapa.browser.mjs').then(m=>m.comprobarPanel(opciones)),opciones)
}

test('espera una imagen válida que tarda más de tres segundos',async()=>{
  const page=await browser.newPage()
  try{
    await page.goto(base)
    await page.route('**/publica/anillo-sol.webp',async route=>{
      await delay(4250)
      await route.continue()
    })
    await comprobar(page)
  }finally{ await page.close() }
})

test('identifica una imagen inválida',async()=>{
  const page=await browser.newPage()
  try{
    await page.goto(base)
    await page.route('**/publica/anillo-sol.webp',route=>route.fulfill({status:200,contentType:'image/webp',body:'inválida'}))
    await assert.rejects(comprobar(page),/imagen|image/i)
  }finally{ await page.close() }
})

for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
  test(`conserva el diseño y el foco a ${viewport.width}px`,async()=>{
    const page=await browser.newPage({viewport})
    try{ await page.goto(base); await comprobar(page) }
    finally{ await page.close() }
  })
}

test('informa cuando se agota la espera',async()=>{
  const page=await browser.newPage()
  try{
    await page.goto(base)
    await page.route('**/publica/anillo-sol.webp',async route=>{
      await delay(1500)
      await route.abort().catch(()=>{})
    })
    await assert.rejects(comprobar(page,{plazo:500}),/Tiempo agotado.*abierto=true.*marcas=0/)
  }finally{ await page.close() }
})

test('identifica una ruta ausente',async()=>{
  const page=await browser.newPage()
  try{
    await page.goto(base)
    await page.locator('#demo a[href="/#mapa"]').evaluate(a=>a.remove())
    await assert.rejects(comprobar(page),/ruta del mapa/)
  }finally{ await page.close() }
})
