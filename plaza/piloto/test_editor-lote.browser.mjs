// Desde la consola de /piloto/ en el servidor local (requiere escaner.mjs):
// await (await import('./test_editor-lote.browser.mjs')).probarLote()
import { abrirEscaner } from './editor-lote.mjs'

const esperar = async (cond, ms = 4000) => {
  for (const fin = Date.now() + ms; Date.now() < fin; await new Promise(r => setTimeout(r, 50)))
    if (cond()) return
  throw Error('Tiempo agotado')
}
const afirmar = (ok, texto) => { if (!ok) throw Error(texto) }

export async function probarLote() {
  const lienzo = Object.assign(document.createElement('canvas'), { width: 300, height: 200 })
  const ctx = lienzo.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 300, 200)
  ctx.fillStyle = '#c00'; ctx.fillRect(50, 50, 40, 40)
  const png = await new Promise(r => lienzo.toBlob(r, 'image/png'))
  const publicadas = []
  window.__xss = 0
  abrirEscaner({ piezas: [] }, async d => { publicadas.push(d); return true })
  const d = document.querySelector('dialog.lote')
  try {
    const subir = f => {
      const t = new DataTransfer()
      t.items.add(new File([f], 'p.png', { type: 'image/png' }))
      d.querySelector('input[type=file]').files = t.files
      d.querySelector('input[type=file]').dispatchEvent(new Event('change'))
    }
    subir(png); subir(png)
    await esperar(() => !d.querySelector('canvas').hidden)
    if (!d.querySelector('fieldset')) d.querySelector('[name=agregar]').click()
    const nombre = d.querySelector('fieldset input')
    nombre.value = '<img src=x onerror="window.__xss=1">'
    nombre.dispatchEvent(new Event('input'))
    d.querySelector('fieldset input[type=number]').value = '12.5'
    d.querySelector('fieldset input[type=number]').dispatchEvent(new Event('input'))
    afirmar(!d.querySelector('form img') && !window.__xss, 'Los datos del usuario no deben interpretarse como HTML')
    d.querySelector('form').requestSubmit()
    afirmar(!publicadas.length && !d.querySelector('section').hidden, 'Debe pedir revisión antes de publicar')
    afirmar(d.querySelector('[name=publicar]').disabled, 'Publicar exige confirmar la revisión')
    const c = d.querySelector('[name=confirmo]')
    c.checked = true; c.dispatchEvent(new Event('change'))
    d.querySelector('[name=publicar]').click()
    await esperar(() => publicadas.length)
    const [{ foto, items }] = publicadas
    afirmar(typeof foto === 'string' && items[0].precio === 1250 && items[0].marca.every(Number.isInteger), 'Lote mal formado')
    await esperar(() => !d.isConnected)
  } finally { d.remove() }
}
