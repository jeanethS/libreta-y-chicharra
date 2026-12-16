// Ejecutar en la portada de Plaza.
export async function comprobarPanel({ plazo=12000 }={}){
  const panel=document.querySelector('#mapa')
  const abrir=document.querySelector('#demo a[href="/#mapa"]')
  if(!panel || !abrir) throw Error('Falta el panel o la ruta del mapa')
  const salida=panel.querySelector('output')
  const lista=panel.querySelector('ol')
  let observer, timer
  try{
    await new Promise((resolve,reject)=>{
      let cambios=0
      observer=new MutationObserver(registros=>{
        cambios+=registros.filter(r=>r.target===salida).length
        if(panel.open && lista.children.length===3) resolve()
        else if(cambios>=2) reject(Error(`Error al cargar la imagen o preparar el mapa: ${salida.textContent}`))
      })
      observer.observe(salida,{childList:true})
      observer.observe(lista,{childList:true})
      timer=setTimeout(()=>reject(Error(`Tiempo agotado al abrir el mapa: abierto=${panel.open}, marcas=${lista.children.length}, ruta=${location.pathname}${location.hash}`)),plazo)
      abrir.click()
    })
    if(panel.scrollWidth>panel.clientWidth) throw Error('Mapa más ancho que el panel')
    if(innerWidth>=1080 && innerHeight>=768 && panel.scrollHeight>panel.clientHeight+1)
      throw Error('Los ajustes requieren desplazamiento')
    panel.querySelector('input[type=file]').focus()
    if(!panel.querySelector('.subir:focus-within')) throw Error('Selector de foto sin foco')
  }finally{ clearTimeout(timer); observer?.disconnect(); if(panel.open) panel.close() }
}
