// Requiere Playwright y Chrome: node --test tests/mapa-carga.mjs
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const require=createRequire(import.meta.url)
const { chromium }=require('playwright')
const plaza=process.env.PLAZA_PAQUETE || fileURLToPath(new URL('../plaza/',import.meta.url))
const prueba=fileURLToPath(new URL('../plaza/piloto/test_mapa.browser.mjs',import.meta.url))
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

async function nuevaPagina(opciones={},bloquearImagen=false){
  const page=await browser.newPage(opciones)
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base) return route.fulfill({json:{puestos:[],pedidos:[]}})
    // Evita que la portada deje la imagen en caché antes de simular la carga.
    if(bloquearImagen && url.pathname==='/publica/anillo-sol.webp') return route.abort()
    if(url.pathname==='/piloto/test_mapa.browser.mjs')
      return route.fulfill({path:prueba,contentType:'text/javascript'})
    return route.continue()
  })
  return page
}

async function comprobar(page,opciones){
  return page.evaluate(opciones=>import('/piloto/test_mapa.browser.mjs').then(m=>m.comprobarPanel(opciones)),opciones)
}

test('espera una imagen válida que tarda más de tres segundos',async()=>{
  const page=await nuevaPagina({},true)
  try{
    await page.goto(base)
    await page.route(`${base}/publica/anillo-sol.webp`,async route=>{
      await delay(4250)
      await route.continue()
    })
    await comprobar(page)
  }finally{ await page.close() }
})

test('identifica una imagen inválida',async()=>{
  const page=await nuevaPagina({},true)
  try{
    await page.goto(base)
    await page.route(`${base}/publica/anillo-sol.webp`,route=>route.fulfill({status:200,contentType:'image/webp',body:'inválida'}))
    await assert.rejects(comprobar(page),/imagen|image/i)
  }finally{ await page.close() }
})

for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
  test(`conserva el diseño y el foco a ${viewport.width}px`,async()=>{
    const page=await nuevaPagina({viewport})
    try{ await page.goto(base); await comprobar(page) }
    finally{ await page.close() }
  })
}

test('informa cuando se agota la espera',async()=>{
  let liberar
  const retenida=new Promise(resolve=>{ liberar=resolve })
  const page=await nuevaPagina({},true)
  try{
    await page.goto(base)
    await page.route(`${base}/publica/anillo-sol.webp`,async route=>{
      await retenida
      await route.abort().catch(()=>{})
    })
    await assert.rejects(comprobar(page,{plazo:500}),/Tiempo agotado.*abierto=true.*marcas=0/)
  }finally{ liberar(); await page.close() }
})

test('identifica una ruta ausente',async()=>{
  const page=await nuevaPagina()
  try{
    await page.goto(base)
    await page.locator('#demo a[href="/#mapa"]').evaluate(a=>a.remove())
    await assert.rejects(comprobar(page),/ruta del mapa/)
  }finally{ await page.close() }
})
