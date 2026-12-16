import { imagen as leerFoto } from './visual.mjs'

// Busca el cambio de color horizontal más fuerte en la zona central.
export function corte({width:w,height:h,data}) {
  let mejor=18, fila=50
  for(let y=Math.max(1,Math.ceil(h*.2));y<h*.8;y++){
    let suma=0
    for(let x=0;x<w;x++){
      const i=4*(y*w+x)
      for(let c=i;c<i+3;c++) suma+=Math.abs(data[c]-data[c-4*w])
    }
    if(suma/(3*w)>mejor){
      mejor=suma/(3*w)
      fila=Math.round(y*100/h)
    }
  }
  return fila
}

export function proyectar(w,h,porcentaje,giro,inclinacion){
  const r=Math.PI/180, a=giro*r, b=inclinacion*r, borde=h*porcentaje/100
  function rotar(x,y,z){
    return [x*Math.cos(a)+z*Math.sin(a),
      y*Math.cos(b)+(z*Math.cos(a)-x*Math.sin(a))*Math.sin(b)]
  }
  const pared=(x,y)=>rotar(x,y-borde,0)
  const mesa=(x,y)=>rotar(x,0,y-borde)
  const punto=(x,y)=>(y<porcentaje*100?pared:mesa)(w*x/10000,h*y/10000)
  return {pared,mesa,punto,borde}
}

function dibujar(canvas,foto,modelo,plana){
  const {pared,mesa,borde,punto}=modelo
  const {width:w,height:h}=foto
  const ctx=canvas.getContext('2d')
  ctx.resetTransform()
  ctx.clearRect(0,0,canvas.width,canvas.height)
  const ubicar=plana?(x,y)=>[x*w/10000,y*h/10000]:punto
  const esquinas=[0,10000].flatMap(x=>[0,borde/h*10000,10000].map(y=>ubicar(x,y)))
  const xs=esquinas.map(p=>p[0]), ys=esquinas.map(p=>p[1])
  const izq=Math.min(...xs), arriba=Math.min(...ys)
  const ancho=Math.max(...xs)-izq, alto=Math.max(...ys)-arriba
  const escala=Math.min(1020/ancho,640/alto)
  const dx=600-escala*(izq+ancho/2), dy=450-escala*(arriba+alto/2)
  function cara(proyeccion,inicio,fin){
    if(fin<=inicio) return
    const [x,y]=proyeccion(0,inicio)
    const [u,v]=proyeccion(1,inicio), [s,t]=proyeccion(0,inicio+1)
    ctx.setTransform(escala*(u-x),escala*(v-y),escala*(s-x),escala*(t-y),dx+x*escala,dy+y*escala)
    ctx.drawImage(foto,0,inicio,w,fin-inicio,0,0,w,fin-inicio)
  }
  if(plana){
    cara((x,y)=>[x,y],0,h)
    ctx.strokeStyle='#ffef91'
    ctx.lineWidth=5/escala
    ctx.beginPath()
    ctx.moveTo(0,borde)
    ctx.lineTo(w,borde)
    ctx.stroke()
  }else{
    ctx.setTransform(escala,0,0,escala,dx,dy)
    const base=[mesa(0,borde),mesa(w,borde),mesa(w,h),mesa(0,h)]
    for(let i=0;i<4;i++){
      const [x,y]=base[i], [u,v]=base[(i+1)%4]
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(u,v)
      ctx.lineTo(u,v+24/escala)
      ctx.lineTo(x,y+24/escala)
      ctx.closePath()
      ctx.fillStyle=i%2?'#123e32':'#557567'
      ctx.fill()
    }
    cara(pared,0,borde)
    cara(mesa,borde,h)
  }
  return (x,y)=>{
    const [u,v]=ubicar(x,y)
    return [(dx+escala*u)/12,(dy+escala*v)/8.4]
  }
}

async function ejemplo(){
  const foto=document.createElement('canvas')
  foto.width=960
  foto.height=720
  const ctx=foto.getContext('2d')
  ctx.fillStyle='#123e32'
  ctx.fillRect(0,0,960,360)
  ctx.fillStyle='#fbf2de'
  ctx.fillRect(0,360,960,360)
  ctx.textAlign='center'
  ctx.font='64px Georgia'
  ctx.fillText('Casa Luna',480,115)
  ctx.font='24px sans-serif'
  ctx.fillText('J O Y E R Í A    ·    P L A Z A',480,170)
  for(let x=0;x<960;x+=80){
    ctx.fillStyle=x%160?'#eac188':'#fdf3de'
    ctx.fillRect(x,235,80,125)
  }
  await Promise.all(['cuarzo-morado','collar-luna','anillo-sol'].map(async (nombre,i)=>{
    const img=new Image()
    img.src='/publica/'+nombre+'.webp'
    await img.decode()
    const lado=Math.min(img.width,img.height)
    ctx.drawImage(img,(img.width-lado)/2,(img.height-lado)/2,lado,lado,40+i*320,420,240,240)
  }))
  return foto
}

export function abrirMapa(imagen,puesto){
  const d=document.querySelector('#mapa')
  const canvas=d.querySelector('canvas'), salida=d.querySelector('output')
  const [giro,angulo,limite]=d.querySelectorAll('[type=range]')
  const rango=+giro.max
  const archivo=d.querySelector('input')
  const cambiar=d.querySelector('#plana')
  const lista=d.querySelector('ol')
  let foto, volumen, demo, marcas=[], inicial, plana=false, arrastre, carga=0
  function pintar(){
    if(!foto) return
    const maximo=volumen && demo ? 180 : rango
    giro.min=-maximo
    giro.max=maximo
    const modelo=proyectar(foto.width,foto.height,+limite.value,+giro.value,+angulo.value)
    const vista=!plana && volumen
    canvas.dataset.vista=plana?'foto':vista?'volumen':'proyección'
    const ubicar=vista ? volumen.dibujar(+giro.value,+angulo.value,+limite.value)
      : dibujar(canvas,foto,modelo,plana)
    cambiar.textContent=plana?'Ver mapa 3D':'Ver foto'
    giro.disabled=angulo.disabled=plana
    limite.disabled=!!volumen && demo
    for(const [i,m] of marcas.entries()){
      const [x,y]=ubicar(...m.xy)
      const pin=canvas.parentElement.children[i+1]
      pin.hidden=!!vista && demo && Math.abs(giro.value)>90
      pin.style.left=x+'%'
      pin.style.top=y+'%'
    }
  }
  function marcar(m){
    marcas.push(m)
    const pin=document.createElement(m.href?'a':'span')
    pin.textContent=marcas.length
    pin.setAttribute('aria-label',m.nombre)
    const li=document.createElement('li')
    const texto=pin.cloneNode()
    texto.textContent=m.nombre
    if(m.href){
      pin.href=texto.href=m.href
      pin.onclick=texto.onclick=()=>d.close()
    }
    li.append(texto)
    lista.append(li)
    canvas.parentElement.append(pin)
  }
  function restablecer(){
    giro.value=giro.defaultValue
    angulo.value=angulo.defaultValue
    limite.value=inicial
    plana=false
    pintar()
  }
  async function cargar(origen){
    const turno=++carga
    salida.textContent='Preparando mapa…'
    try{
      const nueva=await origen()
      if(turno!==carga || !d.open) return
      const ctx=nueva.getContext('2d')
      inicial=corte(ctx.getImageData(0,0,nueva.width,nueva.height))
      volumen?.cerrar()
      volumen=null
      demo=origen===ejemplo
      foto=nueva
      marcas=[]
      lista.replaceChildren()
      canvas.parentElement.replaceChildren(canvas)
      if(origen===ejemplo){
        inicial=50
        ;['Cuarzo','Collar','Anillo'].forEach((nombre,i)=>marcar({nombre,xy:[(i+.5)*10000/3,7500]}))
      }else if(origen===publicada){
        for(const [id,xy] of Object.entries(puesto.marcas)){
          marcar({nombre:puesto.piezas.find(p=>p.id===id)?.nombre||id,xy,href:'#'+puesto.id+'-'+id})
        }
      }
      salida.textContent=(origen===ejemplo?'Ejemplo · ':'')+'Arrastra para girar. En «Ver foto» toca una zona para nombrarla.'
      restablecer()
      const sinVolumen=()=>{
        volumen?.cerrar()
        volumen=null
        pintar()
      }
      try{
        const {crearPuesto}=await import('./puesto3d.mjs')
        if(foto!==nueva || !d.open) return
        volumen=crearPuesto(canvas,nueva,demo,sinVolumen)
        pintar()
      }catch{sinVolumen()}
    }catch{
      if(turno===carga) salida.textContent='No se pudo abrir la imagen. Elige JPG, PNG o WebP de hasta 12 MB.'
    }
  }
  async function publicada(){
    await imagen.decode()
    const copia=document.createElement('canvas')
    copia.width=imagen.naturalWidth
    copia.height=imagen.naturalHeight
    copia.getContext('2d').drawImage(imagen,0,0)
    return copia
  }
  archivo.value=''
  archivo.onchange=()=>{
    const file=archivo.files[0]
    if(file) cargar(()=>leerFoto(file))
  }
  d.querySelector('button').onclick=()=>d.close()
  d.querySelector('#centrar').onclick=restablecer
  cambiar.onclick=()=>{ plana=!plana; pintar() }
  for(const control of [giro,angulo,limite]) control.oninput=pintar
  canvas.onpointerdown=e=>{
    if(!foto || !e.isPrimary || e.button!==0) return
    if(plana){
      const escala=Math.min(1020/foto.width,640/foto.height)
      const x=.5+(e.offsetX*1200/canvas.clientWidth-600)/(escala*foto.width)
      const y=.5+(e.offsetY*840/canvas.clientHeight-450)/(escala*foto.height)
      if(x<0 || x>1 || y<0 || y>1) return
      const nombre=prompt('Nombre de la zona, por ejemplo Caja')?.trim().slice(0,40)
      if(nombre) marcar({nombre,xy:[x*10000,y*10000]})
      pintar()
      return
    }
    canvas.setPointerCapture(e.pointerId)
    arrastre={x:e.clientX,y:e.clientY,g:+giro.value,a:+angulo.value}
  }
  canvas.onpointermove=e=>{
    if(!arrastre || !canvas.hasPointerCapture(e.pointerId)) return
    const rumbo=arrastre.g+(e.clientX-arrastre.x)*.45
    giro.value=+giro.max===180 ? rumbo-360*Math.floor((rumbo+180)/360) : rumbo
    angulo.value=arrastre.a-(e.clientY-arrastre.y)*.35
    pintar()
  }
  canvas.onlostpointercapture=()=>{arrastre=null}
  d.onclose=()=>{
    carga++
    foto=null
    volumen?.cerrar()
    volumen=null
    giro.min=-rango
    giro.max=rango
    delete canvas.dataset.vista
    canvas.getContext('2d').reset()
    canvas.parentElement.replaceChildren(canvas)
    lista.replaceChildren()
    archivo.value=''
    if(location.hash==='#mapa') history.replaceState(null,'',location.pathname+location.search)
  }
  d.showModal()
  cargar(imagen?publicada:ejemplo)
}
