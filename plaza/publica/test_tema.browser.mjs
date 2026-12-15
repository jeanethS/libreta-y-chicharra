// Ejecutar sobre el paquete local de preparar.sh, con la API de prueba.
export async function probarTema() {
  const marco = document.createElement('iframe')
  marco.style.cssText='position:fixed;inset:0;height:820px;opacity:0;pointer-events:none'
  document.body.append(marco)
  try {
    for (const ancho of [320,1280]) {
      marco.width = ancho
      for (const ruta of ['/publica/estudio.html','/','/publica/','/fila/','/tarjetas/','/entregas/','/red/','/impacto/','/piloto/lona.html','/demo/']) {
        await new Promise(resolve=>{ marco.onload=resolve; marco.src=ruta })
        const d = marco.contentDocument
        await d.fonts.ready
        const estilo = selector=>marco.contentWindow.getComputedStyle(d.querySelector(selector))
        if (!estilo('body').fontFamily.includes('Instrument') || !estilo('h1').fontFamily.includes('Fraunces') ||
            estilo(':root').getPropertyValue('--vino').trim()!=='#123e32' || d.documentElement.scrollWidth>ancho)
          throw Error('Revisa el tema de '+ruta+' a '+ancho+' px')
      }
    }
  } finally { marco.remove() }
}
