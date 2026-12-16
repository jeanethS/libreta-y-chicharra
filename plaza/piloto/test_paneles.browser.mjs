export async function probarPaneles(){
  const marco=document.createElement('iframe')
  marco.width=320
  document.body.append(marco)
  const $=selector=>marco.contentDocument.querySelector(selector)
  async function abrir(ruta){
    await new Promise(resolve=>{marco.onload=resolve;marco.src='/'+ruta+'/'})
    await marco.contentDocument.fonts.ready
    if(marco.contentDocument.documentElement.scrollWidth>320) throw Error('Desborde en '+ruta)
  }
  try{
    await abrir('red')
    $('#ofertas button').click()
    if(!$('#ruta').textContent.includes('Lupita')) throw Error('Falta el turno en la ruta')
    $('#revocar').click()
    if($('#ruta').textContent.includes('Lupita')) throw Error('Se conserva una ruta revocada')
    await abrir('tarjetas')
    $('#piezas input').click()
    $('[data-a=confirmar]').click()
    $('[data-a=completar]').click()
    if($('#progreso').value!==1 || !$('#sellos .on')) throw Error('Falta el sello')
    $('[data-a=revertir]').click()
    if($('#progreso').value!==0) throw Error('Avance incorrecto tras revertir')
    await abrir('fila')
    if($('#libres').value!==3 || !$('#captura summary')) throw Error('Falta el saldo de la fila')
    await abrir('demo')
    if(!$('#demo video[controls]') || !$('.muestra a[href="/fila/?ejemplo=rapido"]')) throw Error('Demo sin recorrido')
  }finally{marco.remove()}
}
