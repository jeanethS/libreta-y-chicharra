// Desde la consola de /publica/ en el servidor local:
// await (await import('./test_bazar.browser.mjs')).probarBazar()
// Sin /piloto/qrcode.mjs (solo existe tras preparar.sh) el QR cae a su aviso y la prueba lo acepta.
const afirmar = (ok, texto) => { if (!ok) throw Error(texto) }
const esperar = async cond => { for (let i = 0; i < 80 && !cond(); i++) await new Promise(r => setTimeout(r, 50)); afirmar(cond(), 'Tiempo agotado') }

export async function probarBazar() {
  const marco = document.createElement('iframe')
  marco.style.cssText = 'position:fixed;inset:0;width:430px;height:932px;border:0;opacity:0;pointer-events:none'
  document.body.append(marco)
  try {
    await new Promise(resolve => { marco.onload = resolve; marco.src = './' })
    const v = marco.contentWindow, doc = marco.contentDocument, $ = s => doc.querySelector(s)
    const entrada = $('#bazar-foto'), aviso = $('#bazar-aviso')
    await esperar(() => !$('#bazar').hidden && $('.piezas a img'))

    // Cualquier salida de red desde aquí es una foto de consulta que se subió.
    const red = []
    const fetchReal = v.fetch.bind(v)
    v.fetch = (...a) => (red.push('fetch'), fetchReal(...a))
    v.XMLHttpRequest.prototype.send = () => red.push('xhr')
    v.Navigator.prototype.sendBeacon = () => (red.push('beacon'), false)

    const png = lienzo => new Promise(r => lienzo.toBlob(r, 'image/png'))
    const subir = archivo => {
      const t = new v.DataTransfer()
      t.items.add(archivo)
      entrada.files = t.files
      entrada.dispatchEvent(new v.Event('change'))
    }
    const tarjetas = () => [...$('#bazar-resultados').querySelectorAll('a')]
    const buscar = async blob => {
      subir(new v.File([blob], 'consulta.png', { type: 'image/png' }))
      await esperar(() => tarjetas().length === 4)
      afirmar(!entrada.files.length, 'La foto de consulta no debe quedar en el input')
      return tarjetas()
    }
    const deCatalogo = async href => {
      const img = $(`#contenido a[href="${href}"] img`)
      await img.decode()
      const lienzo = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
      lienzo.getContext('2d').drawImage(img, 0, 0)
      return png(lienzo)
    }

    // El botón abre el selector de fotos (se sustituye click para no abrir el diálogo nativo).
    let clics = 0
    entrada.click = () => clics++
    $('#bazar-buscar').click()
    afirmar(clics === 1, 'Buscar por foto debe abrir el selector de archivos')

    // Foto sintética lisa: salen las 4 piezas ficticias, disponibles primero.
    const lisa = Object.assign(document.createElement('canvas'), { width: 200, height: 250 })
    Object.assign(lisa.getContext('2d'), { fillStyle: '#7a3fb0' }).fillRect(0, 0, 200, 250)
    const orden = await buscar(await png(lisa))
    afirmar(orden.slice(0, 2).every(a => a.querySelector('.libre')) && !orden.slice(2).some(a => a.querySelector('.libre')),
      'Las piezas disponibles deben ir primero')
    afirmar(/aproximado/.test(aviso.textContent), 'El aviso debe decir que el parecido es aproximado')
    afirmar(!/\bIA\b|inteligencia artificial|precisi|exact|reconoc/i.test($('#bazar').textContent), 'El bazar no debe afirmar IA ni precisión')
    afirmar(/ficticios/.test($('#bazar').textContent) && /no se sube/.test($('#bazar').textContent), 'Debe decir que los puestos son ficticios y que la foto no se sube')

    // Foto con la imagen de una pieza del catálogo: esa pieza queda primera de su grupo.
    afirmar((await buscar(await deCatalogo('#/p/aurora/F1')))[0].hash === '#/p/aurora/F1', 'Cuarzo morado debe ser el más parecido a su propia foto')
    const noLibres = (await buscar(await deCatalogo('#/p/sol/F2'))).filter(a => !a.querySelector('.libre'))
    afirmar(noLibres[0].hash === '#/p/sol/F2', 'Entre las no disponibles, Cuarzo violeta debe ir antes que Collar de luna')

    // Un archivo que no es imagen se rechaza con aviso y sin resultados.
    subir(new v.File(['hola'], 'nota.txt', { type: 'text/plain' }))
    await esperar(() => /JPG, PNG o WebP/.test(aviso.textContent))
    afirmar(!tarjetas().length, 'Un archivo no válido no debe dejar resultados')

    // Ficha desde un resultado, y regreso al bazar.
    const [ficha] = await buscar(await png(lisa))
    const nombre = ficha.querySelector('strong').textContent
    const cambio = hash => new Promise(resolve => v.addEventListener('hashchange', () => resolve(v.location.hash), { once: true }))
    let hash = cambio()
    ficha.click()
    afirmar(await hash === ficha.hash && $('article') && doc.title.startsWith(nombre) && $('#bazar').hidden, 'La tarjeta debe abrir su ficha y ocultar el bazar')
    hash = cambio()
    $('#volver').click()
    await hash
    afirmar(!$('#bazar').hidden, 'Volver debe mostrar el bazar')

    // QR y enlace: el enlace es el del bazar sin hash; el QR existe o se avisa que no está disponible.
    const compartir = $('#bazar-compartir'), estado = $('#bazar-estado-enlace')
    compartir.click()
    await esperar(() => !$('#bazar-qr').hidden || estado.textContent)
    afirmar(!$('#bazar-enlace').hidden && compartir.getAttribute('aria-expanded') === 'true', 'El panel de enlace debe abrirse')
    afirmar($('#bazar-url').value === v.location.href.split('#')[0] && /^https?:/.test($('#bazar-url').value), 'El enlace debe ser el del bazar sin hash')
    afirmar($('#bazar-qr').hidden ? /QR no disponible/.test(estado.textContent) : $('#bazar-qr').src.startsWith('data:image/'), 'Sin QR debe avisar; con QR debe ser una imagen local')
    $('#bazar-copiar').click()
    await esperar(() => /Enlace copiado|Copia el enlace/.test(estado.textContent))
    compartir.click()
    afirmar($('#bazar-enlace').hidden && compartir.getAttribute('aria-expanded') === 'false', 'El panel de enlace debe cerrarse')

    afirmar(!red.length, 'El bazar no debe usar la red: ' + red)
  } finally {
    marco.remove()
  }
}
