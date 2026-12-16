import * as T from '/piloto/three.module.js'

function tejido(ctx,alertas,conFoto){
  ctx.clearRect(0,0,1200,800)
  if(!conFoto){
    ctx.fillStyle='#eedcbb'
    ctx.fillRect(0,0,1200,800)
    for(let i=0;i<1200;i+=4){
      ctx.fillStyle='#77502938'
      ctx.fillRect(i,0,1,800)
      ctx.fillRect(0,i,1200,1)
      ctx.fillStyle='#fffbee88'
      ctx.fillRect(i+1,0,2,800)
      ctx.fillRect(0,i+1,1200,2)
    }
  }
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='bold 46px system-ui'
  for(let i=0;i<6;i++){
    const x=(i%3)*400, y=i<3?0:400, revisar=alertas.includes(i+1)
    ctx.save()
    ctx.translate(x,y)
    ctx.beginPath()
    ctx.roundRect(15,15,370,370,20)
    if(revisar){
      ctx.fillStyle='#df733d4a'
      ctx.fill()
    }
    ctx.strokeStyle=revisar?'#ac4526':'#856141'
    ctx.lineWidth=revisar?9:3
    ctx.setLineDash([14,8])
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(63,63,44,0,Math.PI*2)
    ctx.fillStyle=revisar?'#9b381c':'#113d31'
    ctx.fill()
    ctx.fillStyle='#fff'
    ctx.fillText(i+1,63,65)
    if(revisar || i===5){
      ctx.fillStyle='#fffaed'
      ctx.fillRect(80,162,240,76)
      ctx.fillStyle=revisar?'#9b381c':'#113d31'
      ctx.fillText(revisar?'Revisar':'Libre',200,202)
    }
    ctx.restore()
  }
}

// Las áreas opuestas dan los pesos proyectivos de las cuatro esquinas.
function ajustar(geometria,foto,puntos){
  const pesos=puntos.map((_,i)=>{
    const [[a,b],[c,d],[e,f]] = puntos.filter((_,j)=>j!==i)
    return 1/Math.abs((c-a)*(f-b)-(d-b)*(e-a))
  })
  const {position,uv}=geometria.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)/3+.5, y=.5-position.getY(i)/2
    const factores=[(1-x)*(1-y),x*(1-y),x*y,(1-x)*y]
    let u=0,v=0,w=0
    factores.forEach((factor,j)=>{
      const peso=factor*pesos[j]
      u+=puntos[j][0]*peso
      v+=puntos[j][1]*peso
      w+=peso
    })
    uv.setXY(i,u/w/foto.width,1-v/w/foto.height)
  }
  uv.needsUpdate=true
}

export function crearMesa(canvas,giro){
  if(!canvas.getContext('webgl2',{alpha:true,antialias:true})) return null
  const render=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  render.setSize(1104,800,false)
  render.shadowMap.enabled=true
  render.shadowMap.autoUpdate=false
  const escena=new T.Scene(), camara=new T.OrthographicCamera(-2,2,1.45,-1.45,.1,20)
  camara.position.set(0,-4,6)
  camara.lookAt(0,0,0)
  const sol=new T.DirectionalLight(0xfff3dc,1.7)
  sol.position.set(-2,3,5)
  sol.castShadow=true
  Object.assign(sol.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:1,far:10})
  sol.shadow.mapSize.set(1024,1024)
  sol.shadow.bias=-.0003
  sol.shadow.normalBias=.004
  const mesa=new T.Group()
  escena.add(mesa,sol,new T.HemisphereLight(0xfff8ea,0xeee0db,1.63))
  const material=color=>new T.MeshPhongMaterial({color,specular:0xdfc9ae,shininess:45})
  const oro=material(0xb8873c), lino=new T.MeshLambertMaterial({color:0xc6a579})
  function objeto(grupo,geo,mat,x=0,y=0,z=0){
    const forma=new T.Mesh(geo,mat)
    forma.position.set(x,y,z)
    forma.castShadow=true
    forma.receiveShadow=true
    grupo.add(forma)
    return forma
  }
  const caja=(x,y,z)=>new T.BoxGeometry(x,y,z)
  const aro=(r,t)=>new T.TorusGeometry(r,t,12,48)
  objeto(mesa,caja(3.13,2.13,.065),lino,0,0,-.043)
  for(const lado of [-1,1]){
    const hilos=new T.InstancedMesh(caja(.085,.01,.014),lino,140)
    for(let i=0;i<140;i++) hilos.setMatrixAt(i,new T.Matrix4().makeTranslation(lado*(1.59+.009*Math.sin(i)),i*.015-1.04,-.031))
    mesa.add(hilos)
    for(const y of [-1,1]) objeto(mesa,aro(.024,.009),oro,lado*1.504,y*1.005,.002)
  }
  const papel=document.createElement('canvas')
  papel.width=1200
  papel.height=800
  const textura=new T.CanvasTexture(papel)
  textura.colorSpace=T.SRGBColorSpace
  const guia=objeto(mesa,new T.PlaneGeometry(3,2),new T.MeshLambertMaterial({map:textura,transparent:true}))
  guia.castShadow=false
  const impresa=objeto(mesa,new T.PlaneGeometry(3,2,36,24),new T.MeshBasicMaterial(),0,0,-.005)
  impresa.castShadow=false
  const piezas=Array.from({length:5},(_,i)=>{
    const grupo=new T.Group()
    grupo.position.set(i%3-1,i<3 ? .5:-.5,.008)
    mesa.add(grupo)
    return grupo
  })
  const [flor,anillo,llave,dado,corazon]=piezas
  const esfera=new T.SphereGeometry(1,24,16)
  const rosa=material(0xc75767)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    const petalo=objeto(flor,esfera,rosa,.171*Math.cos(a),.171*Math.sin(a),.058)
    petalo.scale.set(.14,.083,.057)
    petalo.rotation.z=a
  }
  objeto(flor,esfera,oro,0,0,.097).scale.set(.105,.105,.078)
  objeto(anillo,aro(.228,.037),oro,0,0,.041)
  objeto(anillo,aro(.088,.017),oro,0,-.22,.095)
  objeto(anillo,new T.IcosahedronGeometry(.09),material(0x157058),0,-.22,.103)
  llave.rotation.z=-.65
  objeto(llave,aro(.112,.032),oro,0,.2,.039)
  objeto(llave,caja(.069,.42,.06),oro,0,-.115,.038)
  for(const y of [-.193,-.29]) objeto(llave,caja(.128,.056,.057),oro,.07,y,.036)
  dado.rotation.z=.23
  dado.position.x+=.053
  const cubo=new T.Shape()
  cubo.moveTo(-.16,-.16)
  cubo.lineTo(.16,-.16); cubo.lineTo(.16,.16); cubo.lineTo(-.16,.16)
  const relieve=(forma,depth)=>new T.ExtrudeGeometry(forma,{depth,bevelThickness:.035,bevelSize:.033,bevelSegments:5})
  objeto(dado,relieve(cubo,.31),material(0xfbf1e0),0,0,.035)
  const punto=new T.CircleGeometry(.029,16), tinta=new T.MeshBasicMaterial({color:0x21292a})
  for(const x of [-.092,.092]) for(const y of [-.092,.092]) objeto(dado,punto,tinta,x,y,.382)
  for(const x of [-.105,0,.105]) objeto(dado,punto,tinta,x,-.195,.19+x).rotation.x=Math.PI/2
  objeto(dado,punto,tinta,.195,0,.19).rotation.y=Math.PI/2
  const forma=new T.Shape()
  forma.moveTo(0,-.26)
  forma.bezierCurveTo(-.48,.1,-.19,.35,0,.15)
  forma.bezierCurveTo(.19,.35,.48,.1,0,-.26)
  objeto(corazon,relieve(forma,.055),oro,0,0,.035)
  corazon.rotation.z=.22
  corazon.rotation.x=.07

  function dibujar(){
    mesa.rotation.z=Number(giro.value)*Math.PI/180
    const angulo=Math.abs(mesa.rotation.z)
    camara.zoom=Math.min(1.11,1.44/(.84*(1.09*Math.cos(angulo)+1.66*Math.sin(angulo))+.08))
    camara.updateProjectionMatrix()
    render.shadowMap.needsUpdate=true
    render.render(escena,camara)
  }
  giro.oninput=dibujar
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    const inicio=Number(giro.value)
    canvas.onpointermove=m=>{
      if(!canvas.hasPointerCapture(m.pointerId))return
      giro.value=inicio+(m.clientX-e.clientX)*130/canvas.clientWidth
      dibujar()
    }
  }
  return ({alertas,foto,puntos})=>{
    piezas.forEach((p,i)=>p.visible=!foto&&!alertas.includes(i+1))
    impresa.visible=!!foto
    if(foto){
      ajustar(impresa.geometry,foto,puntos)
      impresa.material.map?.dispose()
      impresa.material.map=new T.CanvasTexture(foto)
      impresa.material.map.colorSpace=T.SRGBColorSpace
      impresa.material.needsUpdate=true
    }
    tejido(papel.getContext('2d'),alertas,!!foto)
    textura.needsUpdate=true
    dibujar()
  }
}
