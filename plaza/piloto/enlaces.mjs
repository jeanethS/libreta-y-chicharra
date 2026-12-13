export const ruta = (p,x) => '/p/'+p.id+'/'+(x ? x.id+'/' : '')
export const patron = /^\/p\/([a-f0-9]{24})(?:\/(F[1-9]\d?))?\/?$/

export function ficha(path,puestos) {
  const m=patron.exec(path)
  if (!m) return null
  const puesto=puestos.find(p=>p.id===m[1])
  if (!puesto) return null
  const pieza=puesto.piezas.find(x=>x.id===m[2])
  return m[2] && !pieza ? null : {puesto,pieza}
}

export function anuncio(p,x) {
  if (!x) return p.nombre+' · Consulta mi catálogo en Plaza Chicharra.'
  const estado=x.disponibles ? 'Para solicitarla abre la ficha y toca “Mío”. Espera mi confirmación.' : 'Agotada por ahora. Consulta otras piezas del puesto.'
  return p.nombre+' · '+x.id+' · '+x.nombre+' · $'+(x.precio/100).toFixed(2)+' MXN\n'+estado
}

export async function compartir(p,x) {
  const panel=document.querySelector('#compartir')
  const url=location.origin+ruta(p,x)
  const texto=anuncio(p,x)+'\n'+url
  const campo=panel.querySelector('textarea')
  const imagen=panel.querySelector('img')
  const descargar=panel.querySelector('[download]')
  const aviso=panel.querySelector('output')
  campo.value=texto
  imagen.hidden=descargar.hidden=true
  aviso.textContent=''
  panel.querySelector('#whatsapp').href='https://wa.me/?text='+encodeURIComponent(texto)
  panel.querySelector('#copiar').onclick=async()=>{
    try {
      await navigator.clipboard.writeText(texto)
      aviso.textContent='Texto y enlace copiados.'
    } catch {
      campo.focus()
      campo.select()
      aviso.textContent='Copia el texto seleccionado.'
    }
  }
  panel.showModal()
  try {
    const {qrcode}=await import('/piloto/qrcode.mjs')
    if (!panel.open || campo.value!==texto) return
    const qr=qrcode(0,'M')
    qr.addData(url)
    qr.make()
    imagen.src=descargar.href=qr.createDataURL(8)
    descargar.download='chicharra-'+p.id+(x?'-'+x.id:'')+'.gif'
    imagen.hidden=descargar.hidden=false
  } catch { aviso.textContent='QR no disponible. Puedes copiar el enlace.' }
}
