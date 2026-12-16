export async function probarPanel(){
  const marco=document.createElement('iframe')
  marco.width=320
  document.body.append(marco)
  try{
    await new Promise(resolve=>{ marco.onload=resolve; marco.src='/piloto/panel.html' })
    const d=marco.contentDocument, $=selector=>d.querySelector(selector)
    const ir=async vista=>{
      await new Promise(resolve=>{
        marco.contentWindow.addEventListener('hashchange',resolve,{once:true})
        $('nav a[href="#'+vista+'"]').click()
      })
      await d.fonts.ready
      if(d.documentElement.scrollWidth>320) throw Error('Se desborda '+vista)
    }
    if(!$('.metricas') || !$('.demo')) throw Error('Falta el tablero de prueba')
    await ir('apartados')
    $('[data-confirmar="0"]').click()
    if(!$('[data-entregar="0"]')) throw Error('No se confirmó el apartado')
    $('[data-liberar="1"]').click()
    await ir('inventario')
    if(!$('[data-apartar="1"]') || $('[data-apartar="0"]')) throw Error('Disponibilidad incorrecta')
    $('[data-apartar="1"]').click()
    await ir('resumen')
    if(!$('.metricas').textContent.includes('3Apartados activos')) throw Error('El resumen no refleja el apartado')
  }finally{marco.remove()}
}

export async function probarAtajosDeVenta(){
  const {mostrarVenta}=await import('./venta.mjs')
  const guia=document.createElement('div')
  const puesto={id:'casa',nombre:'Luna',piezas:[{disponibles:2}]}
  const datos={vende:true,pedidos:[{puesto:'casa',id:'P1',estado:'solicitado'}]}
  mostrarVenta(guia,true,datos,puesto)
  guia.querySelector('[data-apartados]').click()
  mostrarVenta(guia,true,datos,puesto)
  if(guia.dataset.vista!=='apartados') throw Error('La sincronización cerró los apartados')
  guia.querySelector('[data-inventario]').click()
  if(guia.dataset.vista!=='inventario') throw Error('Falta el acceso al inventario')
}
