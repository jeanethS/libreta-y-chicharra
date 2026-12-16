// Revisión visual local del paquete combinado: desborde, recursos rotos y navegación.
// Uso: node scripts/revisar-vistas.cjs PAQUETE [chicharra/static]
// Sin red (lo que no es 127.0.0.1 se responde vacío), sin enviar nada: solo GET, nunca se hace clic.
const { createServer } = require('node:http')
const { readFile } = require('node:fs/promises')
const { extname, join, resolve, sep } = require('node:path')

const TIPOS = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript',
  '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png',
  '.jpg':'image/jpeg', '.ico':'image/x-icon', '.mp4':'video/mp4', '.glb':'model/gltf-binary' }
const VISTAS = ['/piloto/panel.html', '/#mapa', '/piloto/panel.html#apartados', '/piloto/panel.html#inventario',
  '/piloto/lidar.html', '/entregas/', '/piloto/lona.html', '/publica/', '/publica/estudio.html',
  '/', '/tarjetas/', '/fila/', '/red/', '/demo/']
// Mismas rutas que chicharra/server.py: /nombre sirve static/nombre.html.
const ESTATICAS = ['/guia', '/privacidad', '/gracias', '/bocina', '/calculadora']
const PANTALLAS = { móvil: { width: 390, height: 844 }, escritorio: { width: 1280, height: 800 } }

function servir(raiz, estaticos) {
  const permitidas = [raiz, estaticos].filter(Boolean).map(d => resolve(d) + sep)
  return createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      const ruta = url === '/bolsita/' ? '/index.html' : url
      const base = estaticos && ESTATICAS.includes(ruta) ? join(estaticos, ruta.slice(1) + '.html')
        : join(raiz, ruta.endsWith('/') ? ruta + 'index.html' : ruta)
      const archivo = resolve(base)
      if (!permitidas.some(d => archivo.startsWith(d))) throw Error('fuera del paquete')
      const contenido = await readFile(archivo)
      res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] || 'application/octet-stream' })
      res.end(contenido)
    } catch { res.writeHead(404).end('no existe') }
  })
}

// Se ejecuta en la página: qué se sale del ancho y qué imágenes no cargaron.
function inspeccionar() {
  const ancho = innerWidth
  const nombre = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList[0] ? '.' + e.classList[0] : '')
  const fuera = [...document.body.querySelectorAll('*')]
    .filter(e => e.getBoundingClientRect().right > ancho + 1 && getComputedStyle(e).position !== 'fixed')
    .slice(0, 3).map(nombre)
  const rotas = [...document.images].filter(i => i.currentSrc && i.complete && !i.naturalWidth).map(i => i.currentSrc)
  return { desborde: document.documentElement.scrollWidth - ancho, fuera, rotas }
}

async function revisarVista(browser, base, ruta, pantalla, enlacesVistos) {
  const problemas = []
  const page = await browser.newPage({ viewport: PANTALLAS[pantalla] })
  try {
    await page.addInitScript(() => addEventListener('submit', e => e.preventDefault(), true))
    page.on('pageerror', e => problemas.push('error de página: ' + e.message))
    page.on('response', r => { if (r.status() >= 400) problemas.push(r.status() + ' ' + r.url()) })
    await page.route('**/*', route => {
      const url = route.request().url(), method = route.request().method()
      if (method !== 'GET' && method !== 'HEAD') { problemas.push('envío bloqueado: ' + method + ' ' + url); return route.abort() }
      if (url.startsWith(base+'bocina/eventos?')) return route.fulfill({json:{ultimo:0,pregones:[]}})
      return url.startsWith(base) ? route.continue() : route.fulfill({ json: { puestos: [], pedidos: [] } })
    })
    await page.goto(base + ruta.slice(1), { waitUntil: 'networkidle' })
    const { desborde, fuera, rotas } = await page.evaluate(inspeccionar)
    if (desborde > 1) problemas.push(`desborde horizontal de ${desborde}px (${fuera.join(', ')})`)
    rotas.forEach(src => problemas.push('imagen rota: ' + src))
    const ancla = new URL(base + ruta.slice(1)).hash
    if (ancla && !await page.locator(ancla + ',a[aria-current="page"][href="' + ancla + '"]').first().isVisible()) problemas.push(`el ancla ${ancla} no existe o está oculta`)
    const enlaces = await page.$$eval('a[href]', as => as.map(a => a.href))
    for (const href of new Set(enlaces)) {
      const destino = new URL(href)
      if (!href.startsWith(base)) continue
      const mismaPagina = destino.pathname === new URL(page.url()).pathname
      if (destino.hash && mismaPagina) {
        if (!await page.evaluate(async hash => {
          if (location.pathname === '/publica/' && hash.startsWith('#/')) return hash === '#/' || !!(await import('/publica/catalogo.mjs')).resolver(hash)
          if (location.pathname === '/piloto/panel.html') return ['#resumen','#inventario','#apartados'].includes(hash)
          return !!document.getElementById(decodeURIComponent(hash.slice(1)))
        }, destino.hash)) problemas.push('enlace a ancla inexistente: ' + destino.hash)
      } else if (!enlacesVistos.has(destino.pathname)) {
        const respuesta = await page.request.get(href)
        const status = respuesta.status()
        await respuesta.dispose()
        enlacesVistos.set(destino.pathname, status)
      }
      if (enlacesVistos.get(destino.pathname) >= 400) problemas.push(`enlace roto: ${destino.pathname} (${enlacesVistos.get(destino.pathname)})`)
    }
  } catch (e) { problemas.push('no cargó: ' + e.message) } finally { await page.close() }
  return [...new Set(problemas)]
}

// Devuelve una lista de "pantalla ruta: problema". Vacía si todo está bien.
async function revisar(raiz, estaticos) {
  const { chromium } = require('playwright')
  const server = servir(raiz, estaticos)
  await new Promise(ok => server.listen(0, '127.0.0.1', ok))
  const base = `http://127.0.0.1:${server.address().port}/`
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const fallas = []
  try {
    const rutas = estaticos ? [...VISTAS, ...ESTATICAS] : VISTAS
    for (const pantalla of Object.keys(PANTALLAS)) {
      const enlacesVistos = new Map()
      for (const ruta of rutas) {
        const problemas = await revisarVista(browser, base, ruta, pantalla, enlacesVistos)
        console.log(problemas.length ? 'FALLA' : 'ok   ', pantalla.padEnd(10), ruta)
        problemas.forEach(p => { console.log('       ' + p); fallas.push(`${pantalla} ${ruta}: ${p}`) })
      }
    }
    if (!estaticos) console.log('Sin directorio static: se omiten', ESTATICAS.join(' '))
  } finally { await browser.close(); server.close() }
  return fallas
}

module.exports = { revisar }
if (require.main === module) {
  if (!process.argv[2]) { console.error('Uso: node scripts/revisar-vistas.cjs PAQUETE [chicharra/static]'); process.exit(2) }
  revisar(process.argv[2], process.argv[3])
    .then(f => { console.log(f.length ? `\n${f.length} problema(s)` : '\nSin problemas'); process.exitCode = f.length ? 1 : 0 })
    .catch(e => { console.error(e); process.exitCode = 1 })
}
