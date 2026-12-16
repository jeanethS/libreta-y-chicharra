export async function importarDesdeArchivos(){
  const visor=document.createElement('iframe')
  visor.width=320
  visor.height=640
  visor.src=document.querySelector('#mapa a[href="/piloto/lidar.html"]').href
  const listo=new Promise(resolve=>{visor.onload=resolve})
  document.body.append(visor)
  try{
    await listo
    const doc=visor.contentDocument
    const campo=doc.getElementById('obj')
    const estado=doc.getElementById('estado')
    const exportar=doc.getElementById('exportar')
    const problemas=[]
    if(campo.getBoundingClientRect().bottom>doc.getElementById('vista').getBoundingClientRect().top)
      problemas.push('En móvil el selector debe preceder al visor.')
    if(doc.documentElement.scrollWidth>doc.documentElement.clientWidth)
      problemas.push('El visor se desborda en móvil.')
    async function elegir(nombre,texto){
      const datos=new DataTransfer()
      datos.items.add(new File([texto],nombre,{type:'application/octet-stream'}))
      campo.files=datos.files
      await campo.onchange({target:campo})
    }
    const obj='# Chicharra ARKit, metros, eje Y vertical\nv 0 0 0\nv 2 0 0\nv 0 1 0\nf 1 2 3\nv 0 1 1\nf 2 3 4'
    await elegir('puesto.OBJ',obj)
    if(!doc.getElementById('datos').textContent.includes('2.00 × 1.00 × 1.00 m · X, Y, Z · 2 triángulos')||exportar.disabled)
      problemas.push('No cargó la geometría del OBJ.')
    await elegir('incompleto.obj','v 0 0 0')
    if(!estado.textContent.includes('No se aplicó')||campo.value||!exportar.disabled)
      problemas.push('Tras un error se podría descargar el modelo anterior por equivocación.')
    const volver=doc.getElementById('volver')
    if(!volver||volver.hidden)problemas.push('Falta volver al modelo anterior.')
    volver?.click()
    if(exportar.disabled)problemas.push('No se recuperó el modelo anterior.')
    await elegir('archivo.txt',obj)
    if(!exportar.disabled)problemas.push('Se aceptó una extensión distinta de OBJ.')
    await elegir('incompleto.obj',obj)
    if(exportar.disabled||estado.textContent.includes('No se aplicó'))
      problemas.push('No se pudo reintentar con el archivo corregido.')
    if(problemas.length)throw Error(problemas.join(' '))
  }finally{visor.remove()}
}
