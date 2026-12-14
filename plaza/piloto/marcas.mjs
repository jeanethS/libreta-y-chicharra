import { plano } from './medir.mjs'

// Cada celda se rectifica a una rejilla fija y se compara por correlación,
// que no cambia con la ganancia ni el brillo de la foto.
const G=16, MARGEN=.08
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

// Mejor correlación moviendo una rejilla hasta dos casillas: absorbe toques imprecisos en las esquinas.
function parecido(a,b) {
  let mejor=-1
  for (let dy=-2;dy<=2;dy++) for (let dx=-2;dx<=2;dx++) {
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

const plantilla=Array.from({length:G*G},(_,k)=>{
  const u=MARGEN+(k%G+.5)/G*(1-2*MARGEN)-.5, v=MARGEN+(Math.floor(k/G)+.5)/G*(1-2*MARGEN)-.5
  return (Math.abs(u)<.08 && Math.abs(v)<.32) || (Math.abs(v)<.08 && Math.abs(u)<.32) ? 0 : 255
})

// Resta el promedio vecino: queda el trazo fino y se va el bulto de un objeto o una sombra.
function forma(celda) {
  return celda.map((t,k)=>{
    const x=k%G, y=Math.floor(k/G)
    let s=0, n=0
    for (let j=Math.max(0,y-2);j<=Math.min(G-1,y+2);j++)
      for (let i=Math.max(0,x-2);i<=Math.min(G-1,x+2);i++) { s+=celda[j*G+i]; n++ }
    return t-s/n
  })
}

export function revisarMarcas(vacia,llena,actual) {
  const [V,L,A]=[[vacia,'vacía'],[llena,'llena'],[actual,'actual']].map(([f,n])=>rejilla(f,n))
  const [v,l,a]=[V,L,A].map(celdas=>celdas.map(forma))
  for (let n=0;n<6;n++) if (correlacion(V[n],plantilla)<.5)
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
