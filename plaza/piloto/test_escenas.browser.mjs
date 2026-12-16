const pausa=()=>new Promise(r=>setTimeout(r,50))
async function esperar(condicion,mensaje){
  for(let i=0;i<100;i++){
    if(condicion()) return
    await pausa()
  }
  throw Error(mensaje)
}

export async function probarEscenas(){
  if(!document.createElement('canvas').getContext('webgl2')) return
  for(const [ruta,selector,control] of [
    ['/entregas/','#maqueta canvas','#der'],
    ['/piloto/lona.html','#espacio','#girarLona']
  ]){
    const marco=document.createElement('iframe')
    marco.src=ruta
    try{
      await new Promise(resolve=>{marco.onload=resolve;document.body.append(marco)})
      const w=marco.contentWindow, d=w.document, canvas=d.querySelector(selector)
      await esperar(()=>canvas&&!canvas.hidden,'Sin escena en '+ruta)
      const gl=canvas.getContext('webgl2')
      let cuadros=0, borrados=0
      const limpiar=gl.clear.bind(gl), borrar=gl.deleteBuffer.bind(gl)
      gl.clear=(...args)=>{cuadros++;limpiar(...args)}
      gl.deleteBuffer=(...args)=>{borrados++;borrar(...args)}
      const girar=()=>{
        const boton=d.querySelector(control)
        if(boton.tagName==='INPUT') boton.dispatchEvent(new w.Event('input'))
        else boton.click()
      }
      girar()
      if(!cuadros) throw Error('Giro sin dibujar en '+ruta)
      Object.defineProperty(d,'hidden',{value:true,configurable:true})
      cuadros=0
      girar()
      if(cuadros) throw Error('Dibujo con pestaña oculta en '+ruta)
      delete d.hidden
      d.dispatchEvent(new w.Event('visibilitychange'))
      if(!cuadros) throw Error('Pestaña en blanco al volver en '+ruta)
      const pagina=(tipo,persisted)=>w.dispatchEvent(new w.PageTransitionEvent(tipo,{persisted}))
      pagina('pagehide',true)
      cuadros=0
      girar()
      if(cuadros||borrados) throw Error('Trabajo en caché de navegación en '+ruta)
      pagina('pageshow',true)
      if(!cuadros) throw Error('No reanudó en '+ruta)
      const perdida=gl.getExtension('WEBGL_lose_context')
      if(perdida){
        perdida.loseContext()
        await esperar(()=>canvas.hidden,'Falta respaldo en '+ruta)
        await pausa()
        perdida.restoreContext()
        await esperar(()=>!canvas.hidden,'No recuperó el contexto en '+ruta)
        cuadros=0
        girar()
        if(!cuadros) throw Error('Giro inactivo tras recuperar '+ruta)
      }
      cuadros=borrados=0
      pagina('pagehide',false)
      girar()
      if(cuadros||!borrados) throw Error('Recursos sin liberar en '+ruta)
    }finally{marco.remove()}
  }
}
