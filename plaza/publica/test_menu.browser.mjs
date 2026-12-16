// Ejecutar sobre el paquete local de preparar.sh, con la API de prueba.
const puesto=['/piloto/panel.html','/piloto/panel.html#apartados','/piloto/panel.html#inventario','/piloto/lidar.html']

export async function probarMenu() {
  const marco = document.createElement('iframe')
  marco.style.cssText='position:fixed;inset:0;border:0;height:820px;opacity:0;pointer-events:none'
  document.body.append(marco)
  try {
    for (const ancho of [320,1280]) {
      marco.width = ancho
      for (const ruta of ['/','/publica/','/fila/']) {
        await new Promise(resolve=>{ marco.onload=resolve; marco.src=ruta })
        const d = marco.contentDocument, w = marco.contentWindow
        const barra=d.querySelector('#barra'), menu=d.querySelector('#atajos')
        if (barra?.children.length!==5) throw Error('La barra debe tener 5 controles en '+ruta)
        if (!menu.getAttribute('aria-label')) throw Error('El menú Más no tiene nombre en '+ruta)
        const mas=barra.querySelector('button[popovertarget="atajos"]')
        mas.focus()
        mas.click()
        if (!menu.matches(':popover-open')) throw Error('Más no abre en '+ruta)
        const visible=url=>menu.querySelector('a[href="'+url+'"]')?.getClientRects().length
        if (ruta==='/fila/') {
          if (!visible('/piloto/panel.html')) throw Error('Fila debe abrir Puesto')
          menu.querySelector('button[data-vista="cliente"]').click()
        }
        if (!visible('/bolsita/') || visible('/piloto/panel.html')) throw Error('Se mezclaron las herramientas de Cliente y Puesto')
        menu.querySelector('button[data-vista="puesto"]').click()
        if (visible('/bolsita/')) throw Error('La bolsita se quedó en Puesto')
        for (const url of puesto) {
          const enlace=menu.querySelector(`a[href="${url}"]`)
          if (!enlace?.textContent.trim()) throw Error('Falta '+url+' en Más')
          const caja=enlace.getBoundingClientRect()
          if (caja.height<44 || caja.right>ancho) throw Error('Enlace '+url+' sin área táctil a '+ancho+' px')
        }
        const caja=menu.getBoundingClientRect()
        if (caja.left<0 || caja.right>ancho) throw Error('El menú se sale a '+ancho+' px')
        if (ancho===320 && caja.bottom>barra.getBoundingClientRect().top+1) throw Error('El menú tapa la barra')
        menu.addEventListener("click",evento=>evento.preventDefault(),{once:true})
        menu.querySelector('[data-grupo="puesto"] a').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))
        if (menu.matches(':popover-open')) throw Error('El menú sigue abierto tras elegir en '+ruta)
        if (ruta==='/') {
          d.querySelector('#panel').innerHTML='<form id="puesto"></form>'
          mas.click()
          if (!visible('/#vender')) throw Error('Falta acceso al puesto de la vendedora')
          menu.hidePopover()
          d.querySelector('#panel').replaceChildren()
          mas.click()
          if (ruta==='/fila/') {
          if (!visible('/piloto/panel.html')) throw Error('Fila debe abrir Puesto')
          menu.querySelector('button[data-vista="cliente"]').click()
        }
        if (!visible('/bolsita/')) throw Error('Se conservó la vista de venta al salir')
        }
        const activo=barra.querySelector('[aria-current]')
        if (activo && w.getComputedStyle(activo).borderRadius!=='100px') throw Error('La sección activa no es píldora en '+ruta)
        if (d.documentElement.scrollWidth>ancho) throw Error('Desborde horizontal en '+ruta)
      }
    }
  } finally { marco.remove() }
}
