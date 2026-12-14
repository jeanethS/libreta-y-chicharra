// Desde la consola de /piloto/ en el servidor local:
// await (await import('./test_escaner.browser.mjs')).probarEscaner()
import { detectar } from './escaner.mjs'
import { abrirEscaner } from './editor-lote.mjs'
const afirmar = (ok, texto) => { if (!ok) throw Error(texto) }
const esperar = async cond => { for (let i = 0; i < 80 && !cond(); i++) await new Promise(r => setTimeout(r, 50)); afirmar(cond(), 'Tiempo agotado') }
const evento = (n, tipo, init) => n.dispatchEvent(init ? new KeyboardEvent(tipo, init) : new Event(tipo, { bubbles: true }))
export async function probarEscaner() {
  const lienzo = Object.assign(document.createElement('canvas'), { width: 300, height: 200 }), ctx = lienzo.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 300, 200)
  ctx.fillStyle = '#c00'; ctx.fillRect(50, 50, 40, 40)
  ctx.fillStyle = '#00c'; ctx.fillRect(200, 100, 40, 40)
  async function abrir(publicar) {
    abrirEscaner({ piezas: [] }, publicar)
    const d = document.querySelector('dialog.lote'), f = d.querySelector('input[type=file]'), t = new DataTransfer()
    t.items.add(new File([await new Promise(r => lienzo.toBlob(r, 'image/png'))], 'p.png', { type: 'image/png' }))
    f.files = t.files; evento(f, 'change')
    await esperar(() => d.querySelectorAll('fieldset').length === 2); return d
  }
  function revisar(d, c = d.querySelector('[name=confirmo]')) {
    for (const [s, v] of [['fieldset input', 'Pieza de prueba'], ['fieldset input[type=number]', '10']]) { const n = d.querySelector(s); n.value = v; evento(n, 'input') }
    d.querySelector('form').requestSubmit(); c.checked = true; evento(c, 'change')
    d.querySelector('[name=publicar]').click()
  }
  const pares = detectar(ctx.getImageData(0, 0, 300, 200)), antes = window.fetch, lotes = []
  afirmar(pares.length === 2 && pares.flat().every(v => Number.isInteger(v) && v >= 0 && v <= 10000) && Math.abs(pares[0][0] - 2333) < 100 && Math.abs(pares[1][1] - 6000) < 100, 'Pares enteros 0..10000 sobre las dos piezas')
  let red = 0, d = await abrir(null)
  window.fetch = (...a) => (red++, antes(...a))
  try {
    afirmar(d.querySelector('[name=publicar]').textContent === 'Probar sin guardar', 'Sin titular dice Probar sin guardar')
    d.querySelector('fieldset:last-child button:last-child').click()
    revisar(d)
    await esperar(() => /No se guardó nada/.test(d.querySelector('output').textContent))
    afirmar(d.isConnected && !red, 'La demo no guarda ni usa la red')
    d.remove(); d = await abrir(async l => (lotes.push(l), true))
    d.querySelector('fieldset button').click() // elige la pieza 1
    evento(d.querySelector('canvas'), 'keydown', { key: 'ArrowRight' })
    d.querySelector('fieldset:last-child button:last-child').click() // quita la pieza 2
    revisar(d)
    await esperar(() => lotes.length)
    afirmar(lotes[0].items.length === 1 && lotes[0].items[0].marca.join() === [pares[0][0] + 200, pares[0][1]].join(), 'Marca corregida movida y pieza quitada fuera del lote')
  } finally { window.fetch = antes; d.remove() }
}
