export async function comprobarVolumen(){
  const dialogo=document.querySelector('#mapa')
  const foto=dialogo.querySelector('#plana')
  const canvas=dialogo.querySelector('canvas')
  const espera=async condicion=>{
    for(let i=0;i<150 && !condicion();i++) await new Promise(r=>setTimeout(r,30))
    if(!condicion()) throw Error('No se pudo cargar el puesto')
  }
  const gl=document.createElement('canvas').getContext('webgl2')
  document.querySelector('#demo a[href="/#mapa"]').click()
  try{
    await espera(()=>dialogo.querySelectorAll('li').length===3)
    if(gl) await espera(()=>canvas.dataset.vista==='volumen')
    const pin=dialogo.querySelector('.maqueta span')
    const origen=pin.style.left
    const giro=dialogo.querySelector('input[type=range]')
    giro.value='45'
    giro.dispatchEvent(new Event('input'))
    if(pin.style.left===origen) throw Error('El pin no acompaña a la pieza')
    if(gl){
      giro.value='180'
      giro.dispatchEvent(new Event('input'))
      if(!pin.hidden) throw Error('El dorso muestra las marcas del frente')
    }
    foto.click()
    if(!giro.disabled || canvas.dataset.vista!=='foto') throw Error('Falta la vista de edición')
    dialogo.querySelector('#centrar').click()
    if(pin.style.left!==origen) throw Error('Restablecer desplazó el pin')
  }finally{ dialogo.close() }
  await new Promise(resolve=>dialogo.addEventListener('close',resolve,{once:true}))
  const img=new Image()
  img.src='/publica/collar-luna.webp'
  const {abrirMapa}=await import('./mapa.mjs')
  abrirMapa(img,{id:'casa',marcas:{F2:[5000,7500]},piezas:[{id:'F2',nombre:'Collar'}]})
  try{
    await espera(()=>dialogo.querySelector('.maqueta a') && (!gl || canvas.dataset.vista==='volumen'))
    const enlace=dialogo.querySelector('.maqueta a')
    if(enlace.hash!=='#casa-F2' || enlace.getAttribute('aria-label')!=='Collar') throw Error('Falta el enlace de la pieza')
    const corte=dialogo.querySelectorAll('input[type=range]')[2]
    const y=enlace.style.top
    corte.value='90'
    corte.dispatchEvent(new Event('input'))
    if(enlace.style.top===y) throw Error('La marca debe seguir el ajuste de la mesa')
  }finally{ dialogo.close() }
}

export async function comprobarLona(){
  const lienzo=document.createElement('canvas')
  lienzo.width=1200
  lienzo.height=840
  const {crearPuesto}=await import('./puesto3d.mjs')
  const puesto=crearPuesto(lienzo,null,true,()=>{})
  if(!puesto) return
  try{
    puesto.dibujar(0,20,50)
    const {data}=lienzo.getContext('2d').getImageData(0,0,1200,300)
    let tela=0, teja=0
    for(let i=0;i<data.length;i+=4){
      const [r,g,b,a]=data.subarray(i,i+4)
      if(a<200) continue
      if(r>180 && r-g<45 && g-b<75) tela++
      else if(r>140 && r-g>60) teja++
    }
    if(tela<5000) throw Error('Falta la lona marfil sobre el puesto')
    if(teja>tela/20) throw Error('El techo sigue siendo de teja')
  }finally{ puesto.cerrar() }
}
