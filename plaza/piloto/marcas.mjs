import { plano } from './medir.mjs'

// Cada celda se rectifica a una rejilla fija y se compara por correlación,
// que no cambia con la ganancia ni el brillo de la foto.
// Casillas de 1/20 de celda: una cruz fina de la guía queda en más de una casilla.
const G=20, MARGEN=.08, MOVER=3, VECINO=3
const VISIBLE=.8, PARCIAL=.3, CONTROL=.55

function rejilla({width,height,data,puntos},nombre) {
  if (!(width>0 && height>0) || !data || data.length!==width*height*4)
    throw Error('La foto '+nombre+' no es válida.')
  if (!Array.isArray(puntos) || puntos.length!==4 ||
    puntos.some(p=>!Array.isArray(p) || !(p[0]>=0 && p[1]>=0 && p[0]<=width && p[1]<=height)))
    throw Error('Marca las cuatro esquinas de la hoja en la foto '+nombre+'.')
  let ubicar
  try { ubicar=plano(puntos,3,2) } catch {
    throw Error('Marca las cuatro esquinas de la hoja en la foto '+nombre+', en orden.')
  }
  const suma=new Float64Array(6*G*G), cuenta=new Uint32Array(6*G*G)
  const paso=Math.max(1,Math.floor(Math.min(width,height)/360))
  for (let y=0;y<height;y+=paso) for (let x=0;x<width;x+=paso) {
    const [u,v]=ubicar([x+.5,y+.5])
    if (!(u>=0 && u<3 && v>=0 && v<2)) continue
    const fu=(u%1-MARGEN)/(1-2*MARGEN), fv=(v%1-MARGEN)/(1-2*MARGEN)
    if (!(fu>=0 && fu<1 && fv>=0 && fv<1)) continue
    const j=(Math.floor(v)*3+Math.floor(u))*G*G+Math.floor(fv*G)*G+Math.floor(fu*G)
    const i=4*(y*width+x)
    suma[j]+=.299*data[i]+.587*data[i+1]+.114*data[i+2]
    cuenta[j]++
  }
  if (cuenta.some(c=>!c)) throw Error('Acerca la cámara en la foto '+nombre+' e incluye la hoja completa.')
  return Array.from({length:6},(_,n)=>Array.from({length:G*G},(_,k)=>suma[n*G*G+k]/cuenta[n*G*G+k]))
}

function correlacion(a,b) {
  const ma=a.reduce((s,v)=>s+v,0)/a.length, mb=b.reduce((s,v)=>s+v,0)/b.length
  let ab=0, aa=0, bb=0
  for (let i=0;i<a.length;i++) {
    ab+=(a[i]-ma)*(b[i]-mb)
    aa+=(a[i]-ma)**2
    bb+=(b[i]-mb)**2
  }
  // Una celda lisa no tiene forma que comparar.
  return aa/a.length<4 || bb/b.length<4 ? 0 : ab/Math.sqrt(aa*bb)
}

// Mejor correlación moviendo una rejilla hasta tres casillas: absorbe toques imprecisos en las esquinas.
function parecido(a,b) {
  let mejor=-1
  for (let dy=-MOVER;dy<=MOVER;dy++) for (let dx=-MOVER;dx<=MOVER;dx++) {
    const x=[], y=[]
    for (let j=Math.max(0,-dy);j<Math.min(G,G-dy);j++)
      for (let i=Math.max(0,-dx);i<Math.min(G,G-dx);i++) { x.push(a[j*G+i]); y.push(b[(j+dy)*G+i+dx]) }
    mejor=Math.max(mejor,correlacion(x,y))
  }
  return mejor
}

// Papel de referencia: el tono claro alrededor de la cruz de control.
function papel(celdas) {
  const tonos=[...celdas[5]].sort((a,b)=>a-b)
  return Math.max(1,tonos[Math.floor(tonos.length*.9)])
}

// Cruces centradas de varios tamaños: la hoja impresa y la dibujada a mano no miden igual.
// Cada casilla guarda la fracción de papel que cubre, para no perder trazos más finos que ella.
function cruz(brazo,grosor) {
  return Array.from({length:G*G},(_,k)=>{
    let tinta=0
    for (let s=0;s<16;s++) {
      const u=MARGEN+(k%G+(s%4+.5)/4)/G*(1-2*MARGEN)-.5
      const v=MARGEN+(Math.floor(k/G)+(Math.floor(s/4)+.5)/4)/G*(1-2*MARGEN)-.5
      if ((Math.abs(u)<grosor && Math.abs(v)<brazo) || (Math.abs(v)<grosor && Math.abs(u)<brazo)) tinta++
    }
    return 255*(1-tinta/16)
  })
}
// Brazos de al menos 3.5 veces su grosor, para que un punto o una mancha no pasen por cruz.
const plantillas=[.15,.2,.25,.3,.35].flatMap(b=>[.025,.04,.06,.08].filter(g=>b>=3.5*g).map(g=>cruz(b,g)))
const mejor=(celda,lista)=>Math.max(...lista.map(p=>correlacion(celda,p)))
// Tono en un punto de la celda, en coordenadas desde su centro.
const tono=(celda,u,v)=>{
  const x=Math.floor(((u+.5)-MARGEN)/(1-2*MARGEN)*G), y=Math.floor(((v+.5)-MARGEN)/(1-2*MARGEN)*G)
  return celda[Math.min(G-1,Math.max(0,y))*G+Math.min(G-1,Math.max(0,x))]
}
// Una cruz deja tinta sobre los ejes y papel en las diagonales; un punto oscurece ambos.
function brazos(celda) {
  const alto=Math.max(...celda), bajo=Math.min(...celda)
  // Cuenta el brazo más débil: una mancha corrida solo imita uno o dos.
  const lados=[[1,0],[0,1],[-1,0],[0,-1]].map(([a,b])=>[.08,.11,.14].reduce((suma,r)=>
    suma+tono(celda,r*(a-b)*Math.SQRT1_2,r*(a+b)*Math.SQRT1_2)-tono(celda,r*a,r*b),0)/3)
  return alto-bajo<20 ? 0 : Math.min(...lados)/(alto-bajo)
}
// Recorre la celda hasta MOVER casillas, repitiendo la orilla, igual que parecido.
const desplazar=(celda,dx,dy)=>celda.map((_,k)=>celda[
  Math.min(G-1,Math.max(0,Math.floor(k/G)+dy))*G+Math.min(G-1,Math.max(0,k%G+dx))])
// Un toque corrido mueve la cruz fuera del centro; se busca centrada en algún corrimiento.
function esCruz(celda) {
  for (let dy=-MOVER;dy<=MOVER;dy++) for (let dx=-MOVER;dx<=MOVER;dx++) {
    const c=desplazar(celda,dx,dy)
    if (mejor(c,plantillas)>=.5 && brazos(c)>=.12) return true
  }
  return false
}

// Resta el promedio vecino: queda el trazo fino y se va el bulto de un objeto o una sombra.
function forma(celda) {
  return celda.map((t,k)=>{
    const x=k%G, y=Math.floor(k/G)
    let s=0, n=0
    for (let j=Math.max(0,y-VECINO);j<=Math.min(G-1,y+VECINO);j++)
      for (let i=Math.max(0,x-VECINO);i<=Math.min(G-1,x+VECINO);i++) { s+=celda[j*G+i]; n++ }
    return t-s/n
  })
}

export function revisarMarcas(vacia,llena,actual) {
  const [V,L,A]=[[vacia,'vacía'],[llena,'llena'],[actual,'actual']].map(([f,n])=>rejilla(f,n))
  const [v,l,a]=[V,L,A].map(celdas=>celdas.map(forma))
  for (let n=0;n<6;n++) if (!esCruz(V[n]))
    throw Error('Calibración ambigua: no veo la cruz '+(n+1)+' en la foto vacía.')
  for (let n=0;n<5;n++) if (parecido(v[n],l[n])>PARCIAL)
    throw Error('Calibración ambigua: la cruz '+(n+1)+' se ve en la foto llena.')
  if (parecido(v[5],l[5])<CONTROL) throw Error('El control está tapado en la foto llena.')
  if (parecido(v[5],a[5])<CONTROL) throw Error('El control está tapado en la foto actual.')
  const pl=papel(L), pa=papel(A)
  const descubiertas=[], dudosas=[]
  for (let n=0;n<5;n++) {
    const cruz=parecido(v[n],a[n])
    if (cruz>=VISIBLE) { descubiertas.push(n+1); continue }
    const igual=correlacion(L[n],A[n])
    const distancia=L[n].reduce((s,v,i)=>s+Math.abs(v/pl-A[n][i]/pa),0)/L[n].length
    if (cruz>=PARCIAL || (igual<.5 && distancia>=.08)) dudosas.push(n+1)
  }
  return {descubiertas,dudosas}
}
