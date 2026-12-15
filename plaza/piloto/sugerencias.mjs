export function categoriaPorNombre(nombre) {
  const texto = nombre.toLowerCase()
  if (/\b(aretes?|arracadas?|pendientes?)\b/.test(texto)) return 'aretes'
  if (/\b(collar(es)?|gargantillas?)\b/.test(texto)) return 'collar'
  if (/\b(anillos?|sortijas?)\b/.test(texto)) return 'anillo'
  return ''
}

function tono([r,g,b]) {
  const max = Math.max(r,g,b)
  if (max < 50) return 'negro'
  if (max-Math.min(r,g,b) < 25) return max > 215 ? 'blanco' : 'gris'
  if (r===max) {
    if (b > r*.6) return 'rosa'
    if (g > r*.7) return 'amarillo'
    return g > r*.4 ? 'naranja' : 'rojo'
  }
  if (g===max) return b > g*.8 ? 'turquesa' : 'verde'
  return r > b*.55 ? 'morado' : 'azul'
}

// Busca el contorno desde la marca, incluso si el centro del aro es fondo.
function examinar(foto,marca) {
  const {width:w,height:h,data} = foto ?? {}
  if (!Number.isInteger(w) || !Number.isInteger(h) || w<1 || h<1 || data?.length!==4*w*h ||
      !Array.isArray(marca) || marca.length!==2 || !marca.every(v=>Number.isFinite(v) && v>=0 && v<=10000)) return {}
  const x = Math.min(w-1,Math.floor(marca[0]*w/10000))
  const y = Math.min(h-1,Math.floor(marca[1]*h/10000))
  const pixel = (a,b)=>data.subarray(4*(b*w+a),4*(b*w+a)+3)
  const esquinas = [pixel(0,0),pixel(0,h-1),pixel(w-1,0),pixel(w-1,h-1)]
  const fondo = [0,1,2].map(c=>esquinas.map(p=>p[c]).sort((a,b)=>a-b)[2])
  const contrasta = p=>p.some((v,i)=>Math.abs(v-fondo[i])>40)
  const centro = pixel(x,y)
  if (contrasta(centro)) return {color:tono(centro)}

  const lado = Math.min(w,h)
  const bordes = []
  for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    for (let d=1; d<=lado/2; d++) {
      const a=x+dx*d, b=y+dy*d
      if (a<0 || b<0 || a>=w || b>=h) break
      const p = pixel(a,b)
      if (contrasta(p)) { bordes.push({d,p}); break }
    }
  }
  if (bordes.length!==4) return {}
  const radios = bordes.map(b=>b.d)
  if (Math.max(...radios)>3*Math.min(...radios)) return {}
  const radio = radios.reduce((s,d)=>s+d,0)/4
  return {color:tono(bordes[0].p),forma:radio>lado*.18?'collar':'anillo'}
}

export function sugerir(foto,marca,nombre='') {
  const {color,forma} = examinar(foto,marca)
  const categoria = categoriaPorNombre(nombre) || forma || 'otra'
  const tipo = {anillo:'Anillo',collar:'Collar',aretes:'Aretes',otra:'Pieza'}[categoria]
  return {
    categoria, nombre:nombre.trim() || tipo+(color?' tono '+color:''),
    descripcion:color ? (forma?'Forma de aro en tono ':'Tono ')+color+'.' : '',
    origen:'heurística', confianza:'baja'
  }
}

export function contarCorrecciones(items) {
  const cuenta = {sugeridas:0,nombre:0,categoria:0,descripcion:0}
  for (const it of items) {
    if (!it.sugerido) continue
    cuenta.sugeridas++
    for (const k of ['nombre','categoria','descripcion'])
      if (it.editados?.has(k) && it[k].trim()!==it.sugerido[k]) cuenta[k]++
  }
  return cuenta
}
