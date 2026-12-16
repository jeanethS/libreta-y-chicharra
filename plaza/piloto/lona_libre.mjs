import { plano } from './medir.mjs'

const lado=32
const canales=[0,1,2]

// La misma cuadrícula sobre las dos lonas, aunque cambie la perspectiva.
export function muestrear({width,height,data},puntos){
  const ubicar=plano(puntos,lado,lado)
  const zonas=Array.from({length:lado*lado},()=>[0,0,0,0,0,0])
  const paso=Math.max(1,Math.floor(Math.min(width,height)/320))
  for(let y=0;y<height;y+=paso) for(let x=0;x<width;x+=paso){
    const [u,v]=ubicar([x,y])
    if(!(u>=0 && v>=0 && u<lado && v<lado)) continue
    const zona=zonas[Math.floor(v)*lado+Math.floor(u)]
    const p=4*(y*width+x)
    for(const c of canales) zona[c]+=data[p+c]
    zona[3]+=x/width
    zona[4]+=y/height
    zona[5]++
  }
  return zonas.map(([r,g,b,x,y,n])=>{
    if(!n) throw Error('Acerca la cámara para que se vea toda la lona con más detalle.')
    return [r/n,g/n,b/n,x/n,y/n]
  })
}

export function cambios(antes,despues){
  // Descontar la variación de luz compartida por la mayoría de la foto.
  const ajuste=canales.map(c=>{
    const delta=antes.map((p,i)=>despues[i][c]-p[c]).sort((a,b)=>a-b)
    return delta[Math.floor(delta.length/2)]
  })
  const distintos=antes.map((p,i)=>canales.some(c=>Math.abs(despues[i][c]-p[c]-ajuste[c])>44))
  if(distintos.filter(Boolean).length>distintos.length*.45) return null
  const zonas=[]
  for(let y=1;y<lado-1;y++) for(let x=1;x<lado-1;x++){
    const i=y*lado+x
    if(!distintos[i]) continue
    // Ignorar líneas finas por pequeños desplazamientos de las marcas.
    let vecinos=0
    for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++) if(distintos[i+j*lado+k]) vecinos++
    if(vecinos>=6) zonas.push(despues[i].slice(3))
  }
  return zonas
}
