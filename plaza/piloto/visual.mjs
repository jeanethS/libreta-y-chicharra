export function coordenadas(texto) {
  if (!texto.trim()) return null
  const par = texto.split(',').map(s=>s.trim())
  if (par.length!==2 || par.some((v,i)=>! /^-?\d+(\.\d+)?$/.test(v) || Math.abs(Number(v))>90*(i+1)))
    throw Error('Escribe latitud y longitud del punto público, separadas por una coma.')
  return par.map(v=>Math.round(Number(v)*1e6))
}

export function distancia([lat,lon],{latitude,longitude}) {
  const r = Math.PI/180
  const a = Math.sin((latitude-lat/1e6)*r/2)**2 +
    Math.cos(latitude*r)*Math.cos(lat/1e6*r)*Math.sin((longitude-lon/1e6)*r/2)**2
  return 12742000*Math.asin(Math.sqrt(Math.min(1,a)))
}

export function aviso(metros,error,edad) {
  if (!(error>=0 && error<=75 && edad>=0 && edad<=30000 && Number.isFinite(metros))) return null
  return metros+error<=150 ? 'cerca' : 'en_camino'
}

export function posicion(e,rect) {
  return [Math.round(10000*(e.clientX-rect.left)/rect.width),Math.round(10000*(e.clientY-rect.top)/rect.height)]
}

let activa
export function detener(mensaje='GPS apagado. El último aviso vence en 90 s.') {
  if (!activa) return
  clearInterval(activa.timer)
  activa = null
  document.querySelector('#gps').textContent = mensaje
}

export function verificar(datos) {
  if (!activa) return
  const a = datos.pedidos.find(a=>a.id===activa.id)
  const p = datos.puestos.find(p=>p.id===a?.puesto)
  if (a?.estado!=='confirmado' || a.aviso==='llegue' || p?.punto!==activa.punto ||
      String(p?.geo)!==String(activa.geo)) detener('La cita cambió. Revisa el punto antes de activar GPS.')
}

export function seguir(id,p,enviar) {
  if (activa?.id===id) return detener()
  if (!navigator.geolocation) return alert('GPS no disponible. Usa los avisos manuales.')
  if (!confirm('¿Enviar solo «Cerca» o «Voy en camino» cada 30 segundos durante hasta 30 minutos? Tu ubicación queda en este celular. Al ocultar la página se detiene.')) return
  detener()
  const salida = document.querySelector('#gps')
  const sesion = activa = {id,punto:p.punto,geo:p.geo,fin:Date.now()+1800000}
  const fallo = () => {
    if (activa===sesion) detener('GPS sin señal o sin permiso. Usa los avisos manuales.')
  }
  function leer() {
    if (document.hidden || Date.now()>=sesion.fin) return detener()
    salida.textContent = 'GPS activo · '+id+' · Buscando señal…'
    navigator.geolocation.getCurrentPosition(async ({coords,timestamp})=>{
      if (activa!==sesion || document.hidden || Date.now()>=sesion.fin) return
      const m = distancia(p.geo,coords)
      const estado = aviso(m,coords.accuracy,Date.now()-timestamp)
      if (!estado) return fallo()
      const ok = await enviar(estado)
      if (activa===sesion) salida.textContent = 'GPS activo · '+id+' · '+Math.round(m)+' m · '+(ok?'Aviso enviado':'Sin confirmar')
    },fallo,{enableHighAccuracy:true,timeout:12000,maximumAge:0})
  }
  sesion.timer = setInterval(leer,30000)
  leer()
}

export async function imagen(archivo) {
  if (!archivo || archivo.size>12000000 || !/^image\/(jpeg|png|webp)$/.test(archivo.type))
    throw Error('Usa JPG, PNG o WebP de hasta 12 MB.')
  const original = await createImageBitmap(archivo)
  const lienzo = document.createElement('canvas')
  const escala = Math.min(1,1400/Math.max(original.width,original.height))
  lienzo.width = Math.round(original.width*escala)
  lienzo.height = Math.round(original.height*escala)
  lienzo.getContext('2d',{alpha:false}).drawImage(original,0,0,lienzo.width,lienzo.height)
  original.close()
  return lienzo
}

export function gemelo(p,api) {
  const caja = document.getElementById('foto-'+p.id)
  if (!caja) return
  fetch(api+'?foto='+p.id+'&revision='+p.revision,{cache:'no-store'})
    .then(r=>r.json()).then(({foto})=>{
      if (!foto) throw Error()
      caja.innerHTML = '<img alt="Puesto con piezas marcadas">'
      caja.firstChild.src = 'data:image/webp;base64,'+foto
      for (const [id,[x,y]] of Object.entries(p.marcas)) {
        const a = document.createElement('a')
        a.href = '#'+p.id+'-'+id
        a.textContent = id
        a.style.left = x/100+'%'
        a.style.top = y/100+'%'
        caja.append(a)
      }
    }).catch(()=>{ caja.textContent='Foto no disponible. Consulta la lista.' })
}

export function sinMetadatos(url) {
  if (url.startsWith('data:image/webp;base64,')) {
    const raw = atob(url.split(',')[1])
    const bytes = Uint8Array.from(raw,c=>c.charCodeAt(0))
    const vista = new DataView(bytes.buffer)
    for (let i=12;i+8<=bytes.length;) {
      const n = vista.getUint32(i+4,true)
      const fin = i+8+n+n%2
      if (fin>bytes.length) break
      if (raw.slice(i,i+4)==='VP8 ') {
        vista.setUint32(4,fin-i+4,true)
        return btoa(String.fromCharCode(...bytes.slice(0,12))+raw.slice(i,fin))
      }
      i=fin
    }
  }
  throw Error('Para publicar la foto usa un navegador que exporte WebP.')
}

export function webp(canvas) {
  for (const calidad of [.82,.62,.42,.25]) {
    const foto = sinMetadatos(canvas.toDataURL('image/webp',calidad))
    if (foto.length<=160000) return foto
  }
  throw Error('Prueba con una foto más pequeña o un navegador con WebP.')
}

export function editar(p,publicar) {
  const dialogo = document.querySelector('#editor')
  const selector = dialogo.querySelector('select')
  selector.replaceChildren(...p.piezas.map(x=>new Option(x.id+' · '+x.nombre,x.id)))
  const vista = dialogo.querySelector('canvas')
  const salida = dialogo.querySelector('output')
  const guardar = dialogo.querySelector('#publicar')
  const marcas = {}
  let foto
  dialogo.querySelector('input').value = ''
  guardar.disabled = true
  vista.hidden = true
  salida.textContent = ''
  dialogo.showModal()
  dialogo.querySelector('input').onchange = async e=>{
    guardar.disabled = true
    vista.hidden = true
    for (const k in marcas) delete marcas[k]
    salida.textContent = ''
    try {
      const canvas = await imagen(e.target.files[0])
      foto = webp(canvas)
      vista.width = canvas.width
      vista.height = canvas.height
      vista.hidden = false
      const ctx = vista.getContext('2d')
      ctx.drawImage(canvas,0,0)
      vista.onclick = ev=>{
        marcas[selector.value] = posicion(ev,vista.getBoundingClientRect())
        ctx.drawImage(canvas,0,0)
        ctx.font = 'bold '+Math.ceil(vista.width/25)+'px sans-serif'
        ctx.fillStyle = '#ffea56'
        ctx.lineWidth = Math.max(2,vista.width/180)
        for (const [id,[x,y]] of Object.entries(marcas)) {
          const args = ['•'+id,x*vista.width/10000,y*vista.height/10000]
          ctx.strokeText(...args)
          ctx.fillText(...args)
        }
        salida.textContent = 'Marcadas · '+Object.keys(marcas).join(', ')
        guardar.disabled = false
      }
    } catch (err) { salida.textContent=err.message }
  }
  guardar.onclick = async ()=>{
    if (await publicar({foto,marcas})) dialogo.close()
  }
}
