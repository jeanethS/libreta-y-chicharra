// Alturas relativas a la foto. El borde queda en cero para coincidir con las anclas planas.
export const aviso='Relieve estimado por la foto, no es una medida.'
const TOPE_C=32, TOPE_F=24

export function muestrear(imagen, cols=TOPE_C, filas=TOPE_F){
  cols=Math.min(TOPE_C, Math.max(2, cols|0))
  filas=Math.min(TOPE_F, Math.max(2, filas|0))
  const {width:w, height:h, data}=imagen
  if(!w || !h || !data || data.length<w*h*4) throw Error('Foto sin pixeles para el relieve')
  const alturas=new Float32Array(cols*filas)
  let min=1, max=0
  for(let j=0;j<filas;j++){
    const y=Math.min(h-1, ((j+.5)/filas*h)|0)
    for(let i=0;i<cols;i++){
      const x=Math.min(w-1, ((i+.5)/cols*w)|0)
      const o=(y*w+x)*4
      const l=(data[o]*.2126+data[o+1]*.7152+data[o+2]*.0722)/255
      alturas[j*cols+i]=l
      if(alturas[j*cols+i]<min) min=alturas[j*cols+i]
      if(alturas[j*cols+i]>max) max=alturas[j*cols+i]
    }
  }
  const span=max-min || 1
  for(let k=0;k<alturas.length;k++) alturas[k]=(alturas[k]-min)/span
  return {cols, filas, alturas}
}

export function relieve(muestra, u, s){
  if(!Number.isFinite(u) || !Number.isFinite(s)) return 0
  u=Math.min(1, Math.max(0, u))
  s=Math.min(1, Math.max(0, s))
  const {cols, filas, alturas}=muestra
  const x=u*(cols-1), y=s*(filas-1)
  const i=x|0, j=y|0
  const i2=Math.min(cols-1, i+1), j2=Math.min(filas-1, j+1)
  const tx=x-i, ty=y-j
  const a=alturas[j*cols+i], b=alturas[j*cols+i2]
  const c=alturas[j2*cols+i], d=alturas[j2*cols+i2]
  const n=(a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty
  return n*Math.min(1, Math.min(u, 1-u, s, 1-s)*6)
}
