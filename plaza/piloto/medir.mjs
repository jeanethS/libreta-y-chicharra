import { imagen, posicion } from './visual.mjs'

// Coordenadas proyectivas en la base de las esquinas superior izquierda,
// superior derecha e inferior izquierda. La cuarta fija la escala de cada eje.
export function plano(puntos,ancho,alto) {
  const [a,b,c,d] = puntos
  const area = ([x,y],[u,v],[s,t])=>(u-x)*(t-y)-(v-y)*(s-x)
  if (!(ancho>0 && alto>0 && ancho<=500 && alto<=500) ||
    puntos.some((p,i)=>area(p,puntos[(i+1)%4],puntos[(i+2)%4])<100))
    throw Error('Revisa las dimensiones y vuelve a marcar las cuatro esquinas en orden.')
  const k = area(c,b,d), h = area(a,c,d), j = area(a,b,c)
  function transformar(p) {
    const z = -area(p,b,d)/k
    const x = area(a,p,d)/h, y = area(a,b,p)/j
    return [ancho*x/(x+y+z),alto*y/(x+y+z)]
  }
  transformar.limites = [ancho,alto]
  return transformar
}

export function detectar({width,height,data},medir) {
  const [w,h] = medir.limites
  let izq=w, der=0, arriba=h, abajo=0, n=0
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const i=4*(y*width+x)
    if (data[i]+data[i+1]+data[i+2]>330) continue
    const [u,v]=medir([x,y])
    if (!(u>w*.03 && u<w*.97 && v>h*.03 && v<h*.97)) continue
    izq=Math.min(izq,u)
    der=Math.max(der,u)
    arriba=Math.min(arriba,v)
    abajo=Math.max(abajo,v)
    n++
  }
  if (n<40 || der<=izq || abajo<=arriba || der-izq>w*.93 || abajo-arriba>h*.93)
    throw Error('No distinguí la pieza. Ajusta dos extremos o cambia de foto.')
  return [der-izq,abajo-arriba]
}

export function prepararMedicion() {
  const d=document.querySelector('#medir')
  const buscar=s=>d.querySelector(s)
  const canvas=buscar('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true})
  const salida=buscar('output'), usar=buscar('#usar')
  const puntos=[]
  let foto, resultado
  const etiquetas=['superior izquierda','superior derecha','inferior derecha','inferior izquierda']
  function pintar() {
    resultado=''
    usar.disabled=true
    if (!foto) return
    ctx.drawImage(foto,0,0)
    puntos.forEach(([x,y],i)=>{
      ctx.beginPath()
      ctx.arc(x,y,canvas.width*.012,0,2*Math.PI)
      ctx.fillStyle=i<4?'#ffcc28':'#60fffc'
      ctx.fill()
      ctx.stroke()
    })
    if (puntos.length<4) {
      salida.textContent='Toca la esquina '+etiquetas[puntos.length]+'.'
      return
    }
    try {
      const medir=plano(puntos.slice(0,4),Number(buscar('#ancho').value),Number(buscar('#alto').value))
      if (puntos.length===4) {
        const [w,h]=detectar(foto.getContext('2d').getImageData(0,0,foto.width,foto.height),medir)
        resultado=w.toFixed(1)+' × '+h.toFixed(1)+' cm'
      } else if (puntos.length===5) {
        salida.textContent='Marca el segundo extremo de la pieza.'
        return
      } else {
        const [a,b]=puntos.slice(4).map(medir)
        if ([a,b].some(p=>p.some((v,i)=>!(v>=0 && v<=medir.limites[i]))))
          throw Error('Los extremos deben quedar dentro de las marcas.')
        const largo=Math.hypot(a[0]-b[0],a[1]-b[1])
        if (largo<.1) throw Error('Separa los extremos.')
        resultado=largo.toFixed(1)+' cm'
      }
      salida.textContent='Estimación · '+resultado+'. Verifica con cinta antes de publicar.'
      usar.disabled=false
    } catch(error) { salida.textContent=error.message }
  }

  document.addEventListener('click',e=>{
    if (!['abrirMedida','probarMedida'].includes(e.target.id)) return
    usar.hidden=e.target.id==='probarMedida'
    d.showModal()
  })
  d.onclose=()=>{
    foto=null
    canvas.width=0
    canvas.hidden=true
    puntos.length=0
    salida.textContent=''
    buscar('input[type=file]').value=''
    usar.disabled=true
  }
  buscar('input[type=file]').onchange=async e=>{
    puntos.length=0
    foto=null
    usar.disabled=true
    canvas.hidden=true
    const archivo=e.target.files[0]
    try {
      const nueva=await imagen(archivo)
      if (!d.open || e.target.files[0]!==archivo) return
      foto=nueva
      canvas.width=foto.width
      canvas.height=foto.height
      canvas.hidden=false
      pintar()
    } catch (error) { salida.textContent=error.message }
  }
  canvas.onclick=e=>{
    if (puntos.length===6) puntos.length=4
    const [x,y]=posicion(e,canvas.getBoundingClientRect())
    puntos.push([canvas.width*x/10000,canvas.height*y/10000])
    pintar()
  }
  buscar('#deshacer').onclick=()=>{ puntos.pop(); pintar() }
  buscar('#ancho').oninput=buscar('#alto').oninput=pintar
  usar.onclick=()=>{
    const campo=document.querySelector('#pieza [name=nombre]')
    const texto=(campo.value.trim()+' ≈ '+resultado).trim()
    if (texto.length>campo.maxLength) return alert('Acorta el nombre de la pieza antes de agregar la medida.')
    campo.value=texto
    d.close()
    campo.focus()
  }
}
