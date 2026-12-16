export async function probarBaliza(){
  const marco=document.createElement('iframe')
  marco.width=375
  marco.height=810
  document.body.append(marco)
  try{
    await new Promise(resolve=>{marco.onload=resolve;marco.src='/entregas/'})
    const doc=marco.contentDocument
    const $=id=>doc.getElementById(id)
    if(document.createElement('canvas').getContext('webgl2')){
      for(let i=0;i<120 && $('camara').hidden;i++) await new Promise(r=>setTimeout(r,40))
      if($('camara').hidden) throw Error('Falta el radar 3D')
      $('ampliar').click()
      if($('ampliar').getAttribute('aria-pressed')!=='true') throw Error('El radar no se amplió')
      $('der').click()
    }
    const pin=$('baliza').getBoundingClientRect()
    if(pin.width<44 || pin.height<44 || pin.left<0 || pin.right>375) throw Error('Baliza fuera del mapa')
    $('baliza').click()
    if(doc.activeElement!==$('referencia')) throw Error('La baliza no abre la edición del punto')
  }finally{marco.remove()}
}
