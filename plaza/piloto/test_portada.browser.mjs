export async function entradaSinCuenta() {
  const portada = document.querySelector('.portada')
  const ensayo = portada.querySelector('a[href="/fila/?ejemplo=rapido"]')
  if (!ensayo || !ensayo.textContent.includes('sin cuenta')) throw Error('La portada no ofrece el ensayo sin registro')
  const caja = ensayo.getBoundingClientRect()
  const barra = document.getElementById('barra').getBoundingClientRect()
  if (caja.height < 44 || caja.bottom > (barra.top > 100 ? barra.top : innerHeight))
    throw Error('El ensayo no se alcanza en la primera pantalla')
  if (!portada.textContent.includes('sin cobros') || !portada.querySelector('img').naturalWidth)
    throw Error('Falta identificar o ilustrar el ejemplo')
  if (!document.querySelector('#demo a[href="/impacto/"]') || !document.querySelector('#registro'))
    throw Error('Faltan la medición y el acceso de registro')
  for(const ruta of ['/#mapa','/piloto/lona.html','/entregas/']){
    const enlace=portada.querySelector('a[href="'+ruta+'"]')
    if(!enlace || enlace.offsetHeight<44) throw Error('Falta acceso directo a '+ruta)
  }
  const previa = new URL(document.querySelector('meta[property="og:image"]').content)
  const foto = await fetch(previa.pathname)
  if (!foto.ok || foto.headers.get('Content-Type') !== 'image/jpeg') throw Error('Falta la portada para compartir')
}
