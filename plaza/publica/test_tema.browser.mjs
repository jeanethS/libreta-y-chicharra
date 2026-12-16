// Ejecutar sobre el paquete local de preparar.sh, con la API de prueba.
export async function probarTema() {
  const marco = document.createElement('iframe')
  marco.style.cssText='position:fixed;inset:0;border:0;height:820px;opacity:0;pointer-events:none'
  document.body.append(marco)
  try {
    for (const ancho of [320,1280]) {
      marco.width = ancho
      for (const ruta of ['/publica/estudio.html','/','/publica/','/fila/','/tarjetas/','/entregas/','/red/','/impacto/','/piloto/lona.html','/demo/']) {
        await new Promise(resolve=>{ marco.onload=resolve; marco.src=ruta })
        const d = marco.contentDocument
        await d.fonts.ready
        const barra=d.querySelector('#barra')
        if (!barra || barra.children.length!==5) throw Error('Falta navegación en '+ruta)
        const rect=barra.getBoundingClientRect()
        if (ancho===320 && (Math.abs(rect.bottom-d.defaultView.innerHeight)>1 || rect.width<ancho)) throw Error('Barra fuera del borde inferior en '+ruta)
        if (ancho===1280) {
          for (const enlace of barra.children) {
            const texto=d.createRange()
            texto.selectNodeContents(enlace.lastChild)
            if (texto.getClientRects().length!==1) throw Error('Se corta '+enlace.textContent+' en '+ruta)
          }
        }
        if (ruta==='/impacto/') {
          const campo=d.querySelector('select')
          if (campo.offsetHeight>54) throw Error('Selector con flecha en otra línea')
          const form=d.querySelector('form')
          for(const nombre of ['lote','segundos','mensajes']) form.elements[nombre].value='2'
          const antes=d.querySelector('#grupos progress')?.value || 0
          form.requestSubmit()
          if(d.querySelector('#grupos progress')?.value!==antes+1) throw Error('Falta el avance de mediciones')
        }
        if(ancho===1280 && ruta==='/tarjetas/' &&
            d.querySelector('#t3').getBoundingClientRect().top>d.querySelector('#piezas').closest('section').getBoundingClientRect().bottom)
          throw Error('Los movimientos quedaron debajo de la bolsa')
        const mas=barra.querySelector('button')
        mas.click()
        if (!d.querySelector('#atajos:popover-open a[href="/#mapa"]')) throw Error('Falta el mapa en '+ruta)
        for(const seccion of ['fila','tarjetas','entregas','red'])
          if(!d.querySelector(`#barra a[href="/${seccion}/"],#atajos a[href="/${seccion}/"]`)) throw Error('Falta '+seccion)
        mas.click()
        const estilo = selector=>marco.contentWindow.getComputedStyle(d.querySelector(selector))
        if (!estilo('body').fontFamily.includes('Instrument') || !estilo('h1').fontFamily.includes('Fraunces') ||
            estilo(':root').getPropertyValue('--vino').trim()!=='#123e32' || d.documentElement.scrollWidth>ancho)
          throw Error('Revisa el tema de '+ruta+' a '+ancho+' px')
      }
    }
  } finally { marco.remove() }
}
