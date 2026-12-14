// Batería sintética para revisarMarcas. La verdad de cada escena se conoce por construcción.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const SEMILLA = 20261213
const ANCHO = 720, ALTO = 500
const PAPEL = [255, 253, 245], TINTA = [66, 19, 45], MESA = [128, 92, 62]
const BLANCO = [244, 242, 236]
const COLORES = [[168, 40, 44], [30, 70, 150], [28, 28, 30], [34, 110, 70], [150, 100, 30], [45, 45, 50]]
const TODAS = [1, 2, 3, 4, 5]
// Mismas proporciones que la hoja de ejemplo de la página, en fracciones de celda.
// --cruz=brazo,grosor cambia la escala para verificar otro tamaño. La batería congelada usa .17,.035.
let BRAZO = .17, GROSOR = .035
const PIEZA = .33

const BASE = [[70, 55], [650, 55], [650, 442], [70, 442]]
const LADO = [[105, 75], [640, 40], [690, 455], [45, 415]]
const FUERTE = [[190, 90], [545, 55], [700, 465], [25, 430]]
const GIRADA = [[95, 40], [670, 95], [625, 470], [50, 415]]

function azar(semilla) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Homografía del cuadrado unitario al cuadrilátero (Heckbert) y su inversa.
function homografia([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3
  const dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1]
}

function inversa([a, b, c, d, e, f, g, h, i]) {
  return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]
}

export function proyectar([a, b, c, d, e, f, g, h, i], x, y) {
  const w = g * x + h * y + i
  return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]
}

const centro = n => [(n - 1) % 3 + .5, Math.floor((n - 1) / 3) + .5]

function desenfocar(data, radio) {
  const paso = (origen, dx, dy) => {
    const salida = new Uint8ClampedArray(origen.length)
    const largo = dx ? ANCHO : ALTO, filas = dx ? ALTO : ANCHO
    const salto = dx ? 4 : ANCHO * 4
    for (let f = 0; f < filas; f++) {
      const inicio = dx ? f * ANCHO * 4 : f * 4
      for (let c = 0; c < 4; c++) {
        let suma = 0
        const leer = k => origen[inicio + Math.min(largo - 1, Math.max(0, k)) * salto + c]
        for (let k = -radio; k <= radio; k++) suma += leer(k)
        for (let k = 0; k < largo; k++) {
          salida[inicio + k * salto + c] = suma / (2 * radio + 1)
          suma += leer(k + radio + 1) - leer(k - radio)
        }
      }
    }
    return salida
  }
  return paso(paso(data, 1, 0), 0, 1)
}

/**
 * foto: { piezas, claras, papeles, moradas, esquinas, luz, sombra, gradiente,
 *         desenfoque, ruido, sinCruces, sinControl, movidas }
 */
export function pintar(foto, semilla) {
  const {
    piezas = [], claras = false, papeles = [], esquinas = BASE, luz = 1, sombra = 0,
    gradiente = 0, desenfoque = 0, ruido = 3, sinCruces = [], movidas = false,
  } = foto
  const r = azar(semilla)
  const aHoja = inversa(homografia(esquinas))
  const corrimiento = TODAS.map(() => movidas ? [(r() - .5) * .08, (r() - .5) * .08] : [0, 0])
  let data = new Uint8ClampedArray(ANCHO * ALTO * 4)
  for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) {
    const [s, t] = proyectar(aHoja, x + .5, y + .5)
    const u = s * 3, v = t * 2
    let color = MESA
    if (u >= 0 && u < 3 && v >= 0 && v < 2) {
      color = PAPEL
      const n = 1 + Math.floor(u) + 3 * Math.floor(v)
      const du = u % 1 - .5, dv = v % 1 - .5
      const enCruz = (Math.abs(du) <= BRAZO && Math.abs(dv) <= GROSOR) ||
        (Math.abs(dv) <= BRAZO && Math.abs(du) <= GROSOR)
      if (enCruz && !sinCruces.includes(n)) color = TINTA
      if (piezas.includes(n)) {
        const [mx, my] = corrimiento[n - 1] ?? [0, 0]
        if (Math.hypot(du - mx, dv - my) <= PIEZA) color = claras ? BLANCO : COLORES[n - 1]
      }
      if (papeles.includes(n) && Math.abs(du) <= .3 && Math.abs(dv) <= .3) color = BLANCO
    }
    let k = luz * (1 - gradiente * x / ANCHO)
    if (sombra && x + .35 * y < ANCHO * .62) k *= 1 - sombra
    const i = 4 * (y * ANCHO + x)
    const grano = (r() - .5) * 2 * ruido
    data[i] = color[0] * k + grano
    data[i + 1] = color[1] * k + grano
    data[i + 2] = color[2] * k + grano
    data[i + 3] = 255
  }
  if (desenfoque) data = desenfocar(data, desenfoque)
  // La persona marca las esquinas con un error de hasta 3 px.
  const puntos = esquinas.map(([x, y]) => [x + (r() - .5) * 6, y + (r() - .5) * 6])
  return { width: ANCHO, height: ALTO, data, puntos }
}

// descubiertas: verdad. tolera: celdas donde una duda es aceptable.
const escena = (nombre, clase, actual, descubiertas, extra = {}) =>
  ({ nombre, clase, vacia: {}, llena: { piezas: TODAS }, actual, descubiertas, tolera: [], ...extra })
const sin = (...quitadas) => TODAS.filter(n => !quitadas.includes(n))
const invalida = (nombre, cambios) =>
  ({ ...escena(nombre, 'error', { piezas: sin(2) }, []), ...cambios })

export const ESCENAS = [
  escena('sin cambio', 'limpia', { piezas: TODAS }, []),
  escena('sin cambio, menos luz', 'limpia', { piezas: TODAS, luz: .72 }, []),
  escena('sin cambio, piezas movidas un poco', 'limpia', { piezas: TODAS, movidas: true }, []),
  escena('retiro de la 2', 'limpia', { piezas: sin(2) }, [2]),
  escena('retiro múltiple 1, 3 y 5', 'limpia', { piezas: sin(1, 3, 5) }, [1, 3, 5]),
  escena('retiro de las cinco', 'limpia', { piezas: [] }, TODAS),
  escena('sombra sin cambio', 'limpia', { piezas: TODAS, sombra: .35 }, []),
  escena('sombra con retiro 1 y 4', 'limpia', { piezas: sin(1, 4), sombra: .35 }, [1, 4]),
  escena('gradiente con retiro 3', 'limpia', { piezas: sin(3), gradiente: .3 }, [3]),
  escena('otra perspectiva, sin cambio', 'limpia', { piezas: TODAS, esquinas: LADO }, []),
  escena('otra perspectiva, retiro 2 y 5', 'limpia', { piezas: sin(2, 5), esquinas: GIRADA }, [2, 5]),
  escena('tres perspectivas distintas, retiro 4', 'limpia', { piezas: sin(4), esquinas: GIRADA }, [4],
    { vacia: { esquinas: LADO } }),
  escena('grano alto con retiro 5', 'limpia', { piezas: sin(5), ruido: 14 }, [5]),
  escena('desenfoque leve con retiro 3', 'limpia', { piezas: sin(3), desenfoque: 2 }, [3]),
  escena('papel claro en lugar de la 2', 'limpia', { piezas: sin(2), papeles: [2] }, [], { tolera: [2] }),
  escena('papel claro en la 2 y retiro 4', 'limpia', { piezas: sin(2, 4), papeles: [2] }, [4], { tolera: [2] }),
  escena('piezas claras, sin cambio', 'degradada', { piezas: TODAS, claras: true }, [],
    { llena: { piezas: TODAS, claras: true } }),
  escena('sombra fuerte con retiro 2', 'degradada', { piezas: sin(2), sombra: .65 }, [2]),
  escena('desenfoque fuerte con retiro 3', 'degradada', { piezas: sin(3), desenfoque: 12 }, [3]),
  escena('perspectiva extrema con retiro 1', 'degradada', { piezas: sin(1), esquinas: FUERTE }, [1]),
  invalida('control tapado en la actual', { actual: { piezas: [1, 3, 4, 5, 6] } }),
  invalida('papel claro sobre el control', { actual: { piezas: sin(2), papeles: [6] } }),
  invalida('control tapado en la vacía', { vacia: { piezas: [6] } }),
  invalida('control tapado en la llena', { llena: { piezas: [...TODAS, 6] } }),
  invalida('vacía sin las cruces 1 a 5', { vacia: { sinCruces: TODAS } }),
  invalida('llena igual a la vacía', { llena: {} }),
  invalida('llena con la cruz 3 a la vista', { llena: { piezas: sin(3) } }),
  invalida('faltan esquinas', { puntos: p => p.slice(0, 3) }),
  invalida('esquinas cruzadas', { puntos: p => [p[0], p[2], p[1], p[3]] }),
]

export function armar(e, indice) {
  const [vacia, llena, actual] = [e.vacia, e.llena, e.actual]
    .map((foto, k) => pintar(foto, SEMILLA + indice * 3 + k))
  if (e.puntos) actual.puntos = e.puntos(actual.puntos)
  return { vacia, llena, actual }
}

const huella = fotos => {
  const h = createHash('sha256')
  for (const f of Object.values(fotos)) h.update(f.data).update(JSON.stringify(f.puntos))
  return h.digest('hex')
}

function formaInvalida(salida) {
  const { descubiertas: d, dudosas: q } = salida ?? {}
  for (const lista of [d, q]) {
    if (!Array.isArray(lista)) return 'faltan las listas descubiertas y dudosas'
    if (lista.some(n => !TODAS.includes(n))) return 'número fuera de 1 a 5'
    if (new Set(lista).size !== lista.length) return 'número repetido'
  }
  return d.some(n => q.includes(n)) ? 'las listas se traslapan' : null
}

const cero = () => ({ aciertos: 0, falsas: 0, omisiones: 0, abstenciones: 0, correctasSinCambio: 0 })

export function correr(motor, escenas = ESCENAS) {
  const total = cero(), filas = [], fallas = []
  escenas.forEach((e, indice) => {
    const fotos = armar(e, ESCENAS.indexOf(e) < 0 ? indice : ESCENAS.indexOf(e))
    const antes = huella(fotos)
    const fila = { escena: e.nombre, clase: e.clase, ...cero(), nota: '' }
    const falla = motivo => { fila.nota = motivo; fallas.push(e.nombre + ': ' + motivo) }
    let salida, error
    try { salida = motor(fotos.vacia, fotos.llena, fotos.actual, e) } catch (x) { error = x }
    filas.push(fila)
    if (huella(fotos) !== antes) falla('modificó las fotos de entrada')
    // Un TypeError o RangeError es un fallo del motor, no un rechazo intencional.
    if (error && (error?.constructor !== Error || !error.message)) return falla('excepción: ' + error?.message)
    if (e.clase === 'error') {
      if (!error) return falla('aceptó una calibración o control inválido')
      fila.nota = error.message
      return
    }
    if (error) {
      fila.abstenciones = 5
      total.abstenciones += 5
      fila.nota = 'Error: ' + error.message
      if (e.clase === 'limpia') fallas.push(e.nombre + ': rechazó una escena limpia')
      return
    }
    const mal = formaInvalida(salida)
    if (mal) return falla(mal)
    for (const n of TODAS) {
      const retirada = e.descubiertas.includes(n)
      const clave = salida.dudosas.includes(n) ? 'abstenciones'
        : salida.descubiertas.includes(n) ? (retirada ? 'aciertos' : 'falsas')
          : retirada ? 'omisiones' : 'correctasSinCambio'
      fila[clave]++
      total[clave]++
      if (e.clase !== 'limpia') {
        if (clave === 'falsas') fallas.push(`${e.nombre}: falsa alerta en ${n}`)
      } else if (clave === 'falsas' || clave === 'omisiones' || (clave === 'abstenciones' && !e.tolera.includes(n))) {
        fallas.push(`${e.nombre}: ${clave} en ${n}`)
      }
    }
  })
  return { total, filas, fallas }
}

// Verifica el generador sin motor: cruces visibles donde se espera y fotos repetibles.
function autoprueba() {
  const problemas = []
  // Invocado por una ruta con enlace simbólico (como /var en macOS) no debe salir callado.
  const carpeta = mkdtempSync(join(tmpdir(), 'lona-ruta-'))
  symlinkSync(fileURLToPath(new URL('.', import.meta.url)), join(carpeta, 'enlace'))
  const sonda = spawnSync(process.execPath, [join(carpeta, 'enlace', 'ensayo_cruces.mjs'), '--sonda'], { encoding: 'utf8' })
  if (sonda.stdout.trim() !== 'sonda') problemas.push('por una ruta con enlace simbólico no se ejecuta')
  rmSync(carpeta, { recursive: true })
  const vacia = pintar({ ruido: 0 }, 1)
  const h = homografia(BASE)
  const oscuro = (foto, u, v) => {
    const [x, y] = proyectar(h, u / 3, v / 2).map(Math.round)
    return foto.data[4 * (y * ANCHO + x) + 1] < 120
  }
  for (let n = 1; n <= 6; n++) {
    const [u, v] = centro(n)
    if (!oscuro(vacia, u, v)) problemas.push('falta la cruz ' + n)
    if (oscuro(vacia, u + .12, v + .12)) problemas.push('la cruz ' + n + ' es un bloque')
  }
  if (huella({ a: pintar({ piezas: TODAS }, 7) }) !== huella({ a: pintar({ piezas: TODAS }, 7) }))
    problemas.push('la semilla no repite la foto')

  const juicios = ESCENAS.filter(e => e.clase !== 'error').length * 5
  const oraculo = (a, b, c, e) => {
    if (e.clase === 'error') throw Error('Calibración inválida.')
    return { descubiertas: [...e.descubiertas], dudosas: [] }
  }
  const dobles = [
    ['oráculo', oraculo, r => !r.fallas.length && r.total.aciertos + r.total.correctasSinCambio === juicios],
    ['siempre vacío', () => ({ descubiertas: [], dudosas: [] }), r => r.total.omisiones > 0 && r.total.falsas === 0 && r.fallas.length > 0],
    ['siempre alerta', () => ({ descubiertas: TODAS, dudosas: [] }), r => r.total.falsas > 0 && r.total.omisiones === 0 && r.fallas.length > 0],
    ['siempre duda', () => ({ descubiertas: [], dudosas: TODAS }), r => r.total.abstenciones === juicios && r.fallas.length > 0],
    ['rompe', () => { throw new TypeError('x') }, r => r.fallas.length === ESCENAS.length],
  ]
  for (const [nombre, doble, espera] of dobles)
    if (!espera(correr(doble))) problemas.push('el doble "' + nombre + '" no dio lo esperado')
  return problemas
}

// Flujo de cruces.html en Chrome sin ventana, con perfil temporal y fotos sintéticas.
async function movil(raiz) {
  const tipos = { '.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css' }
  const servidor = createServer(async (q, r) => {
    try {
      const ruta = join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname))
      const cuerpo = await readFile(ruta)
      r.writeHead(200, { 'content-type': tipos[extname(ruta)] ?? 'application/octet-stream' }).end(cuerpo)
    } catch { r.writeHead(404).end() }
  }).listen(0, '127.0.0.1')
  await new Promise(ok => servidor.once('listening', ok))
  const perfil = await mkdtemp(join(tmpdir(), 'lona-chrome-'))
  const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + perfil, '--no-first-run', 'about:blank'])
  process.once('exit', () => chrome.kill())
  const dentroDe = (promesa, que, ms = 20000) => new Promise((ok, mal) => {
    const reloj = setTimeout(() => mal(Error('Se agotó el tiempo: ' + que)), ms)
    promesa.then(ok, mal).finally(() => clearTimeout(reloj))
  })
  const puerto = await dentroDe(new Promise((ok, mal) => {
    let log = ''
    chrome.once('error', mal)
    chrome.stderr.on('data', d => { log += d; const m = log.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]) })
  }), 'Chrome no abrió')
  const hoja = (await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json()).find(t => t.type === 'page')
  const ws = new WebSocket(hoja.webSocketDebuggerUrl)
  await dentroDe(new Promise(ok => ws.onopen = ok), 'no conecté con Chrome')
  let id = 0
  const pendientes = new Map(), errores = []
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.text)
    pendientes.get(m.id)?.(m); pendientes.delete(m.id)
  }
  const cdp = (method, params = {}) => dentroDe(new Promise((ok, mal) => {
    pendientes.set(++id, m => m.error ? mal(Error(m.error.message)) : ok(m.result))
    ws.send(JSON.stringify({ id, method, params }))
  }), method)
  const js = async expression => (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value
  // Sondea la condición hasta que se cumpla; nunca espera un tiempo fijo.
  async function hasta(condicion, que, ms = 10000) {
    const limite = Date.now() + ms
    while (!await js(condicion)) {
      if (Date.now() > limite) throw Error('Nunca ocurrió: ' + que)
      await new Promise(ok => setTimeout(ok, 25))
    }
  }

  await cdp('Runtime.enable')
  await cdp('Page.enable')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true })
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true })

  // Fotos derivadas de la hoja guía que dibuja la propia página.
  async function fotos(nombre, brazo, quedan = [2,4,5]) {
    const urls = await js(`(() => {
      const guia = document.getElementById('vista')
      const hacer = tapadas => {
        const c = document.createElement('canvas'); c.width = 680; c.height = 480
        const g = c.getContext('2d')
        g.fillStyle = '#805c3e'; g.fillRect(0,0,680,480); g.translate(40,40)
        if (${brazo}) {
          g.fillStyle = '#fffdf5'; g.fillRect(0,0,600,400); g.fillStyle = '#42132d'
          for (let i = 0; i < 6; i++) {
            const x = 100+200*(i%3), y = i<3?100:300, b = ${brazo || 0}*200
            g.fillRect(x-b, y-11, 2*b, 22); g.fillRect(x-11, y-b, 22, 2*b)
          }
        } else g.drawImage(guia, 0, 0)
        const color = ['#a8282c','#1e4696','#1c1c1e','#226e46','#966420','#2d2d32']
        for (const n of tapadas) {
          g.fillStyle = color[n-1]; g.beginPath()
          g.arc(100+200*((n-1)%3), n<4?100:300, 72, 0, 7); g.fill()
        }
        return c.toDataURL('image/png')
      }
      return [hacer([]), hacer([1,2,3,4,5]), hacer(${JSON.stringify(quedan)})]
    })()`)
    const rutas = []
    for (const [i, url] of urls.entries()) {
      const ruta = join(perfil, `${nombre}-${i}.png`)
      await writeFile(ruta, Buffer.from(url.split(',')[1], 'base64'))
      rutas.push(ruta)
    }
    return rutas
  }

  // Estado de la página: paso (0 vacía, 1 llena, 2 actual, 3 resultado), alerta y resultado por pieza.
  const estado = () => js(`(() => {
    const el = i => document.getElementById(i)
    const piezas = i => [...el(i).querySelectorAll('li')].flatMap(li => li.textContent.match(/[1-5]/g) ?? []).map(Number)
    return { paso: el('progreso').value, alerta: el('alerta').textContent, resultado: !el('resultado').hidden,
      descubiertas: piezas('descubiertas'), dudosas: piezas('dudosas'),
      desborde: document.documentElement.scrollWidth > innerWidth } })()`)

  async function subir(ruta) {
    const { root } = await cdp('DOM.getDocument')
    const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '#galeria' })
    await cdp('DOM.setFileInputFiles', { nodeId, files: [ruta] })
    await hasta(`!document.getElementById('marcado').hidden`, 'la foto cargada')
    for (const [fx, fy] of [[0,0],[1,0],[1,1],[0,1]]) {
      const antes = await js(`document.getElementById('estado').textContent`)
      const p = await js(`(() => { const v = document.getElementById('vista'); v.scrollIntoView({block:'center'})
        const r = v.getBoundingClientRect()
        const x = (40 + 600*${fx}) / v.width, y = (40 + 400*${fy}) / v.height
        return [r.x + v.clientLeft + x*v.clientWidth, r.y + v.clientTop + y*v.clientHeight] })()`)
      for (const type of ['mousePressed', 'mouseReleased'])
        await cdp('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 })
      await hasta(`document.getElementById('estado').textContent !== ${JSON.stringify(antes)}`, 'la esquina marcada')
    }
    await hasta(`!document.getElementById('usar').hidden`, 'las cuatro esquinas')
    await js(`document.getElementById('usar').click()`)
    await hasta(`document.getElementById('marcado').hidden`, 'la foto procesada')
    return estado()
  }

  let bien = true
  const capturas = process.env.CAPTURAS ?? await mkdtemp(join(tmpdir(), 'lona-capturas-'))
  const exacto = e => e.paso === 3 && e.resultado && !e.alerta && !e.desborde &&
    String(e.descubiertas) === '1,3' && !e.dudosas.length
  try {
    const casos = [['hoja guía de la app', 0], ['cruz de brazo 0.28', .28], ['hoja guía, control tapado', 0, true]]
    for (const [indice, [nombre, brazo, control]] of casos.entries()) {
      await cdp('Page.navigate', { url: `http://127.0.0.1:${servidor.address().port}/piloto/cruces.html?caso=${indice}` })
      await hasta(`location.search === '?caso=${indice}' && document.readyState === 'complete' &&
        document.getElementById('guia').textContent !== ''`, 'la página montada')
      console.log('== ' + nombre + (control ? ' (se espera rechazo y luego 1 y 3)' : ' (retiradas reales: 1 y 3)'))
      const buenas = await fotos('buena', brazo)
      const tapadas = control ? await fotos('control', brazo, [2,4,5,6]) : null
      const guion = control ? [...buenas.slice(0, 2), tapadas[2], buenas[2]] : buenas
      const vistos = []
      for (const ruta of guion) {
        vistos.push(await subir(ruta))
        console.log('foto', vistos.length, JSON.stringify(vistos.at(-1)))
        // Una alerta solo se tolera en la foto con el control tapado.
        if (vistos.at(-1).alerta && !(control && vistos.length === 3)) break
      }
      const rechazo = vistos[2]
      const pasa = vistos.length === guion.length && vistos[0].paso === 1 && vistos[1].paso === 2 &&
        exacto(vistos.at(-1)) && (!control || (rechazo.paso === 2 && !rechazo.resultado && rechazo.alerta !== ''))
      console.log(pasa ? 'PASA' : 'FALLA')
      bien &&= pasa
      const captura = await cdp('Page.captureScreenshot', { captureBeyondViewport: true })
      const destino = join(capturas, nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\W+/g, '-') + '.png')
      await writeFile(destino, Buffer.from(captura.data, 'base64'))
      console.log('captura', destino)
    }
    console.log('excepciones de página:', errores.length)
  } finally {
    ws.close(); chrome.kill(); servidor.close()
  }
  return bien && !errores.length
}

async function main(argumento, carpeta) {
  const cruz = argumento?.match(/^--cruz=([\d.]+),([\d.]+)$/)
  if (cruz) {
    [BRAZO, GROSOR] = [Number(cruz[1]), Number(cruz[2])]
    console.log('Escala de diagnóstico: brazo ' + BRAZO + ', grosor ' + GROSOR)
    argumento = carpeta
  }
  if (argumento === '--sonda') return console.log('sonda')
  if (argumento === '--movil') {
    process.exitCode = await movil(resolve(carpeta)) ? 0 : 1
    return
  }
  if (argumento === '--autoprueba') {
    const problemas = autoprueba()
    console.log(problemas.length ? problemas.join('\n') : `Autoprueba correcta: ${ESCENAS.length} escenas, 5 dobles.`)
    process.exitCode = problemas.length ? 1 : 0
    return
  }
  const ruta = resolve(argumento ?? new URL('../marcas.mjs', import.meta.url).pathname)
  const { revisarMarcas } = await import(pathToFileURL(ruta))
  if (typeof revisarMarcas !== 'function') throw Error('El motor no exporta revisarMarcas.')
  const { total, filas, fallas } = correr(revisarMarcas)
  console.log(`Semilla ${SEMILLA}. Motor ${ruta}`)
  console.table(filas)
  console.log('Totales por cruz:', total)
  console.log('Escenas inválidas rechazadas:', filas.filter(f => f.clase === 'error' && !fallas.some(x => x.startsWith(f.escena + ':'))).length,
    'de', filas.filter(f => f.clase === 'error').length)
  console.log(fallas.length ? 'FALLA\n' + fallas.join('\n') : 'PASA')
  process.exitCode = fallas.length ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href)
  await main(process.argv[2], process.argv[3])
