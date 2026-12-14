import { plano } from './medir.mjs'

// Cada pieza se compara con el borde de su propia celda para tolerar cambios de luz.
function ocupacion({borde,centro}) {
  if (borde.length<16 || centro.length<64) throw Error('Acerca la cámara e incluye las cuatro esquinas.')
  const fondo=[0,1,2].map(i=>borde.map(c=>c[i]).sort((a,b)=>a-b)[Math.floor(borde.length/2)])
  const umbral=Math.max(34,Math.max(...fondo)*.23)
  let cantidad=0
  for (const pixel of centro) {
    if (pixel.some((v,i)=>Math.abs(v-fondo[i])>umbral)) cantidad++
  }
  return cantidad/centro.length
}

export function leerLona({width,height,data}, puntos) {
  if (puntos.length!==4 || puntos.some(([x,y])=>!(x>=0 && y>=0 && x<=width && y<=height)))
    throw Error('Marca las cuatro esquinas de la hoja.')
  const ubicar=plano(puntos,3,2)
  const celdas=Array.from({length:6},()=>({borde:[],centro:[]}))
  const paso=Math.max(1,Math.floor(Math.min(width,height)/320))
  for (let y=0;y<height;y+=paso) for (let x=0;x<width;x+=paso) {
    const [u,v]=ubicar([x,y])
    if (!(u>=0 && u<3 && v>=0 && v<2)) continue
    const d=Math.max(Math.abs(u%1-.5),Math.abs(v%1-.5))
    if (d>.45 || (d>.34 && d<.39)) continue
    const celda=celdas[Math.floor(v)*3+Math.floor(u)]
    const i=4*(y*width+x)
    const zona=d>.34 ? celda.borde : celda.centro
    zona.push([data[i],data[i+1],data[i+2]])
  }
  return celdas.map(ocupacion)
}

export function validarBase(base) {
  const falta=base.slice(0,5).findIndex(v=>v<.055)
  if (falta>=0) throw Error('No distingo la pieza '+(falta+1)+'. Céntrala y usa un fondo de otro color.')
  if (base[5]>.08) throw Error('Deja libre la esquina inferior derecha y evita las sombras.')
}

export function comparar(base,actual) {
  validarBase(base)
  if (actual[5]>.08) throw Error('El espacio vacío cambió. Revisa las marcas y la luz.')
  return [1,2,3,4,5].filter(n=>actual[n-1]<Math.min(.08,base[n-1]*.3))
}

export function evaluar(alertas,retiradas) {
  const falsas=alertas.filter(n=>!retiradas.includes(n))
  const omitidas=retiradas.filter(n=>!alertas.includes(n))
  return {aciertos:alertas.length-falsas.length,falsas,omitidas}
}
