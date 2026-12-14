import { filtrar, estado } from './catalogo.mjs'
import { imagen } from '../piloto/visual.mjs'
import { firma, distancia } from './similitud.mjs'

const piezas = filtrar('', false, true).flatMap(puesto => puesto.piezas.map(p => ({ ...p, puesto })))

// Disponibles primero; dentro de cada grupo, la firma más cercana.
export function ordenar(lista, firmas, referencia) {
  return lista.map((p, i) => [p, distancia(referencia, firmas[i])])
    .sort(([a, x], [b, y]) => (b.estado === 'Disponible') - (a.estado === 'Disponible') || x - y)
    .map(([p]) => p)
}

function huella(fuente) {
  const lienzo = document.createElement('canvas')
  lienzo.width = 64
  lienzo.height = 80
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(fuente, 0, 0, 64, 80)
  return firma(ctx.getImageData(0, 0, 64, 80))
}

const tarjeta = p => `<a href="#/p/${p.puesto.id}/${p.id}">
  <div class="foto"><img src="${p.foto}" alt="" width="880" height="1100"></div><strong>${p.nombre}</strong>
  <span class="precio">$${(p.precio / 100).toFixed(p.precio % 100 ? 2 : 0)} <small>MXN</small></span>
  <span class="referencia">${p.puesto.nombre} <span class="estado${p.estado === 'Disponible' ? ' libre' : ''}">${estado(p, navigator.onLine)}</span></span></a>`

function iniciar() {
  const seccion = document.querySelector('#bazar')
  const [buscar, compartir, entrada, aviso, lista, panel, campo, copiar, qr, estadoQr] =
    ['buscar', 'compartir', 'foto', 'aviso', 'resultados', 'enlace', 'url', 'copiar', 'qr', 'estado-enlace']
      .map(id => seccion.querySelector('#bazar-' + id))
  // Se calculan una vez, con las mismas imágenes que muestra el catálogo.
  let firmas
  const catalogo = () => firmas ??= Promise.all(piezas.map(async p => {
    const img = new Image()
    img.src = p.foto
    await img.decode()
    return huella(img)
  })).catch(e => { firmas = undefined; throw e })

  if (!location.hash && new URLSearchParams(location.search).get('buscar') === 'foto') {
    buscar.focus({preventScroll:true})
    seccion.scrollIntoView({block:'center'})
  }
  buscar.onclick = () => entrada.click()
  entrada.onchange = async () => {
    const archivo = entrada.files[0]
    if (!archivo) return
    buscar.disabled = true
    lista.replaceChildren()
    aviso.textContent = 'Comparando en este dispositivo…'
    try {
      const referencia = huella(await imagen(archivo))
      lista.innerHTML = ordenar(piezas, await catalogo(), referencia).map(tarjeta).join('')
      aviso.textContent = 'Orden aproximado por color y composición. Las piezas disponibles van primero.'
    } catch (e) {
      aviso.textContent = e.name === 'Error' ? e.message : 'No se pudo leer la foto. Prueba con otra.'
    }
    entrada.value = ''
    buscar.disabled = false
  }

  compartir.onclick = async () => {
    panel.hidden = !panel.hidden
    compartir.setAttribute('aria-expanded', !panel.hidden)
    if (panel.hidden) return
    panel.scrollIntoView({block:"nearest"})
    if (qr.src) return
    campo.value = location.origin + location.pathname
    try {
      const { qrcode } = await import('../piloto/qrcode.mjs')
      const codigo = qrcode(0, 'M')
      codigo.addData(campo.value)
      codigo.make()
      qr.src = codigo.createDataURL(8)
      qr.hidden = false
    } catch { estadoQr.textContent = 'QR no disponible. Puedes copiar el enlace.' }
  }
  copiar.onclick = async () => {
    try {
      await navigator.clipboard.writeText(campo.value)
      estadoQr.textContent = 'Enlace copiado.'
    } catch {
      campo.select()
      estadoQr.textContent = 'Copia el enlace seleccionado.'
    }
  }
}

if (globalThis.document) iniciar()
