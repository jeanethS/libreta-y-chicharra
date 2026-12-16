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

function mediana(pts) {
  const n = pts.length
  return [0,1,2].map(c => pts.map(p => p[c]).sort((a,b)=>a-b)[n>>1])
}

// Primer plano conectado y acotado a la marca. Si no hay pieza, no inventa color.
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
  const parecido = (p,s)=>p.every((v,i)=>Math.abs(v-s[i])<=48)
  const lado = Math.min(w,h), alcance = Math.min(160,Math.floor(lado/2))
  const x0=Math.max(0,x-alcance), x1=Math.min(w-1,x+alcance)
  const y0=Math.max(0,y-alcance), y1=Math.min(h-1,y+alcance)
  const mask = new Uint32Array(w*h)
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]]
  let serial = 0
  function crecer(seeds, sem) {
    const id = ++serial, q = []
    for (const [a,b] of seeds) {
      if (a<x0||b<y0||a>x1||b>y1||mask[b*w+a]) continue
      mask[b*w+a] = id
      q.push(a,b)
    }
    const pts = []
    let dist = 1e9, dentro = false
    for (let qi=0; qi<q.length && pts.length<2e4; qi+=2) {
      const cx=q[qi], cy=q[qi+1]
      pts.push(pixel(cx,cy))
      dist = Math.min(dist, Math.abs(cx-x)+Math.abs(cy-y))
      dentro = dentro || (cx===x && cy===y)
      for (const [da,db] of dirs) {
        const na=cx+da, nb=cy+db
        if (na<x0||nb<y0||na>x1||nb>y1||mask[nb*w+na]) continue
        const np = pixel(na,nb)
        if (!contrasta(np) || !parecido(np,sem)) continue
        mask[nb*w+na] = id
        q.push(na,nb)
      }
    }
    return {pts,dist,dentro,id}
  }
  const cerca = []
  for (let dy=-4; dy<=4; dy++) for (let dx=-4; dx<=4; dx++) {
    if (dx*dx+dy*dy>16) continue
    const a=x+dx, b=y+dy
    if (a>=0&&b>=0&&a<w&&b<h && contrasta(pixel(a,b))) cerca.push([a,b])
  }
  let mejor = null
  if (cerca.length) {
    const sem = mediana(cerca.map(([a,b])=>pixel(a,b)))
    const comp = crecer(cerca.filter(([a,b])=>parecido(pixel(a,b),sem)), sem)
    if (comp.pts.length) mejor = comp
  }
  const sirve = c => c && (c.dentro || c.pts.length>=8)
  if (!sirve(mejor)) {
    for (let b=y0; b<=y1 && !mejor?.dentro; b++) for (let a=x0; a<=x1 && !mejor?.dentro; a++) {
      if (mask[b*w+a] || !contrasta(pixel(a,b))) continue
      const comp = crecer([[a,b]], pixel(a,b))
      if (!sirve(comp)) continue
      if (comp.dentro || !sirve(mejor) || comp.dist<mejor.dist || (comp.dist===mejor.dist && comp.pts.length>mejor.pts.length)) mejor = comp
    }
  }
  // Un aro más ancho que la ventana se busca solo por sus cuatro lados.
  function aroGrande() {
    const medio = Math.floor(lado/2)
    if (medio<=alcance) return null
    const lados = []
    for (const [dx,dy] of dirs) {
      for (let d=1; d<=medio; d++) {
        const a=x+dx*d, b=y+dy*d
        if (a<0||b<0||a>=w||b>=h) return null
        const p = pixel(a,b)
        if (contrasta(p)) { lados.push({d,p}); break }
      }
    }
    if (lados.length!==4) return null
    const sem = mediana(lados.map(l=>l.p))
    return lados.every(l=>parecido(l.p,sem)) ? {color:tono(sem),radios:lados.map(l=>l.d)} : null
  }
  const formar = (color,radios) => {
    if (Math.max(...radios)>3*Math.min(...radios)) return {color}
    const radio = radios.reduce((s,d)=>s+d,0)/4
    return {color,forma:radio>lado*.18?'collar':'anillo'}
  }
  if (!sirve(mejor)) {
    const grande = aroGrande()
    return grande ? formar(grande.color,grande.radios) : {}
  }
  const color = tono(mediana(mejor.pts))
  if (mejor.dentro) return {color}
  let encierra = 0
  for (const [dx,dy] of dirs) {
    const a=x+dx, b=y+dy
    if (a>=0&&b>=0&&a<w&&b<h && mask[b*w+a]===mejor.id) encierra++
  }
  if (contrasta(pixel(x,y)) && encierra===4) return {color}
  const radios = []
  for (const [dx,dy] of dirs) {
    let hit = 0
    for (let d=1; d<=alcance; d++) {
      const a=x+dx*d, b=y+dy*d
      if (a<0||b<0||a>=w||b>=h) break
      if (mask[b*w+a]===mejor.id) { hit = d; break }
    }
    if (!hit) {
      const grande = aroGrande()
      return grande ? formar(grande.color,grande.radios) : {color}
    }
    radios.push(hit)
  }
  return formar(color,radios)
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
