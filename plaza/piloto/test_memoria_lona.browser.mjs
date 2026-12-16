export async function probarMemoria(){
  const marco=document.createElement('iframe')
  const clave='plaza.lona.v1'
  const anterior=localStorage.getItem(clave)
  const $=id=>marco.contentDocument.getElementById(id)
  const abrir=()=>new Promise(resolve=>{
    marco.onload=resolve
    marco.src='/piloto/lona.html'
  })
  const corregir=()=>{
    $('ejemplo').click()
    $('evaluar').click()
    $('afinar').click()
    $('aplicar-afinado').click()
  }
  try{
    localStorage.removeItem(clave)
    const carga=abrir()
    document.body.append(marco)
    await carga
    if(!$('recordar-lona') || $('recordar-lona').checked) throw Error('Falta opción de memoria desactivada')
    corregir()
    if(!$('nota-afinado').textContent.includes('otra comparación')) throw Error('Falta explicar que aún no hay validación')
    if(localStorage.getItem(clave)!==null) throw Error('Guardó sin autorización')
    $('recordar-lona').click()
    if(JSON.parse(localStorage.getItem(clave))[0]!==1) throw Error('No guardó la primera corrección')
    await abrir()
    if(!$('recordar-lona').checked) throw Error('Olvidó la preferencia')
    corregir()
    if($('nota-afinado').textContent.includes('otra comparación')) throw Error('Ya hay datos para validar')
    if(JSON.parse(localStorage.getItem(clave))[0]!==2) throw Error('Perdió los conteos')
    await abrir()
    localStorage.removeItem(clave)
    const w=marco.contentWindow
    w.dispatchEvent(new w.PageTransitionEvent('pageshow',{persisted:true}))
    if($('recordar-lona').checked) throw Error('Se reactivó un ajuste borrado durante la suspensión')
    $('recordar-lona').click()
    $('borrar-lona').click()
    if(localStorage.getItem(clave)!==null || $('recordar-lona').checked) throw Error('No olvidó la calibración')
    Object.defineProperty(marco.contentWindow,'localStorage',{get(){throw Error('Denegado')}})
    $('recordar-lona').click()
    if($('recordar-lona').checked || !$('memoria-lona').textContent.includes('sesión')) throw Error('No volvió a modo de sesión')
    corregir()
    if(!$('nota-afinado').textContent) throw Error('Se perdió la calibración en memoria')
  }finally{
    marco.remove()
    if(anterior===null) localStorage.removeItem(clave)
    else localStorage.setItem(clave,anterior)
  }
}
