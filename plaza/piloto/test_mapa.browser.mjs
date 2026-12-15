// Ejecutar en la portada de Plaza.
export async function comprobarPanel(){
  const panel=document.querySelector('#mapa')
  const abrir=document.querySelector('#demo a[href="/#mapa"]')
  abrir.click()
  try{
    for(let i=0;i<100 && panel.querySelectorAll('li').length!==3;i++)
      await new Promise(resolve=>setTimeout(resolve,30))
    if(!panel.open || panel.querySelectorAll('li').length!==3) throw Error('El ejemplo no abrió')
    if(panel.scrollWidth>panel.clientWidth) throw Error('Mapa más ancho que el panel')
    if(innerWidth>=1080 && innerHeight>=768 && panel.scrollHeight>panel.clientHeight+1)
      throw Error('Los ajustes requieren desplazamiento')
    panel.querySelector('input[type=file]').focus()
    if(!panel.querySelector('.subir:focus-within')) throw Error('Selector de foto sin foco')
  }finally{ panel.close() }
}
