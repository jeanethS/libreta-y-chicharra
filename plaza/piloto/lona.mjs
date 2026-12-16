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

export const referenciaOcupada=lectura=>lectura[5]>.08
export const piezaIndistinta=base=>base.slice(0,5).findIndex(v=>v<.055)

export function validarBase(base) {
  const falta=piezaIndistinta(base)
  if (falta>=0) throw Error('No distingo la pieza '+(falta+1)+'. Céntrala y usa un fondo de otro color.')
  if (referenciaOcupada(base)) throw Error('Deja libre la esquina inferior derecha y evita las sombras.')
}

export const FACTOR_FIJO=.3
const BANDA=[.25,.275,.3,.325,.35,.375,.4]
const vacio=()=>({ok:0,fa:0,om:0})
const costo=c=>2*c.fa+c.om

export function comparar(base,actual,factor=FACTOR_FIJO) {
  validarBase(base)
  if (referenciaOcupada(actual)) throw Error('El espacio vacío cambió. Revisa las marcas y la luz.')
  const f=BANDA.includes(factor)?factor:FACTOR_FIJO
  return [1,2,3,4,5].filter(n=>actual[n-1]<Math.min(.08,base[n-1]*f))
}

export function evaluar(alertas,retiradas) {
  const falsas=alertas.filter(n=>!retiradas.includes(n))
  const omitidas=retiradas.filter(n=>!alertas.includes(n))
  return {aciertos:alertas.length-falsas.length,falsas,omitidas}
}

function piezaFuera(base,actual,i,factor) {
  return actual[i]<Math.min(.08,base[i]*factor)
}

export function crearCalibracion() {
  return {factor:FACTOR_FIJO,aplicado:false,n:0,train:BANDA.map(vacio),test:BANDA.map(vacio)}
}

// Conteos por umbral. La lectura de la foto no se conserva.
export function anotarCorreccion(cal,base,actual,retiradas) {
  const lado=cal.n%2===0?cal.train:cal.test
  cal.n++
  for (let k=0;k<BANDA.length;k++) {
    const c=lado[k]
    for (let i=0;i<5;i++) {
      const alerta=piezaFuera(base,actual,i,BANDA[k])
      const retirada=retiradas.includes(i+1)
      if (alerta&&retirada) c.ok++
      else if (alerta) c.fa++
      else if (retirada) c.om++
    }
  }
  return elegirFactor(cal)
}

function elegirFactor(cal) {
  const fijo=BANDA.indexOf(FACTOR_FIJO)
  let mejor=fijo
  if (cal.n>=2) mejor=BANDA.reduce((a,_,i)=>
    costo(cal.train[i])<costo(cal.train[a])||
    (costo(cal.train[i])===costo(cal.train[a])&&Math.abs(BANDA[i]-FACTOR_FIJO)<Math.abs(BANDA[a]-FACTOR_FIJO))?i:a,fijo)
  const mejora=cal.n>=2&&mejor!==fijo&&costo(cal.test[mejor])<costo(cal.test[fijo])
  cal.factor=mejora?BANDA[mejor]:FACTOR_FIJO
  cal.aplicado=mejora
  return {factor:cal.factor,aplicado:cal.aplicado}
}

export function reiniciarCalibracion(cal) {
  const limpio=crearCalibracion()
  cal.factor=limpio.factor
  cal.aplicado=false
  cal.n=0
  cal.train=limpio.train
  cal.test=limpio.test
  return {factor:FACTOR_FIJO,aplicado:false}
}

export function exportarCalibracion({n,train,test}) {
  const conteos=grupo=>grupo.map(({ok,fa,om})=>[ok,fa,om])
  return JSON.stringify([n,conteos(train),conteos(test)])
}

function leerGrupo(grupo,lecturas) {
  if(!Array.isArray(grupo) || grupo.length!==BANDA.length) return null
  const conteos=[]
  for(const fila of grupo){
    if(!Array.isArray(fila) || fila.length!==3 ||
       !fila.every(v=>Number.isSafeInteger(v) && v>=0)) return null
    const [ok,fa,om]=fila
    if(ok+fa+om>5*lecturas) return null
    const previo=conteos.at(-1)
    // Al subir el umbral se detectan más huecos sobre las mismas piezas.
    if(previo && (ok+om!==previo.ok+previo.om || ok<previo.ok || fa<previo.fa)) return null
    conteos.push({ok,fa,om})
  }
  return conteos
}

export function leerCalibracion(texto) {
  if(typeof texto!=='string' || texto.length>1024) return null
  let datos
  try{ datos=JSON.parse(texto) }catch{ return null }
  if(!Array.isArray(datos) || datos.length!==3) return null
  const [n,a,b]=datos
  if(!Number.isSafeInteger(n) || n<0 || n>Number.MAX_SAFE_INTEGER/10) return null
  const train=leerGrupo(a,Math.ceil(n/2)), test=leerGrupo(b,Math.floor(n/2))
  if(!train || !test) return null
  const cal={n,train,test}
  elegirFactor(cal)
  return cal
}
