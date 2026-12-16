import * as T from '/piloto/three.module.js'

const azar=n=>Math.abs(Math.sin(n*12.9898)*43758.5453)%1

function costura(ctx,x,y,w,h,r){
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
  ctx.setLineDash([17,11])
  ctx.lineWidth=4
  ctx.lineCap='round'
  ctx.strokeStyle='#fff3d8'
  ctx.shadowColor='#4d321b99'
  ctx.shadowOffsetX=1.5
  ctx.shadowOffsetY=2.5
  ctx.shadowBlur=2
  ctx.stroke()
  ctx.restore()
}

// La guía mide 3.3 x 2.3: un dobladillo de 60 px rodea los seis espacios de la hoja.
export function tejido(ctx,alertas,conFoto){
  ctx.clearRect(0,0,1320,920)
  ctx.lineWidth=34
  ctx.strokeStyle='#6b4a2a1c'
  ctx.strokeRect(17,17,1286,886)
  costura(ctx,30,30,1260,860,22)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(let i=0;i<6;i++){
    const revisar=alertas.includes(i+1), hueco=new Path2D()
    hueco.roundRect(24,24,352,352,22)
    ctx.save()
    ctx.translate(60+(i%3)*400,60+(i<3?0:400))
    if(revisar){
      ctx.fillStyle='#df733d4a'
      ctx.fill(hueco)
      ctx.strokeStyle='#ac4526'
      ctx.lineWidth=9
      ctx.setLineDash([14,8])
      ctx.stroke(hueco)
      ctx.setLineDash([])
    }else{
      if(!conFoto){
        ctx.fillStyle='#7a55321c'
        ctx.fill(hueco)
        ctx.save()
        ctx.clip(hueco)
        const marco=new Path2D()
        marco.rect(-40,-40,480,480)
        marco.addPath(hueco)
        ctx.fillStyle='#000'
        ctx.shadowColor='#3b22105c'
        ctx.shadowBlur=18
        ctx.shadowOffsetX=ctx.shadowOffsetY=6
        ctx.fill(marco,'evenodd')
        ctx.restore()
      }
      costura(ctx,38,38,324,324,16)
    }
    ctx.beginPath()
    ctx.arc(72,72,36,0,Math.PI*2)
    ctx.fillStyle=revisar?'#9b381c':'#173f33'
    ctx.shadowColor='#2b1a0d66'
    ctx.shadowOffsetY=3
    ctx.shadowBlur=5
    ctx.fill()
    ctx.shadowColor='transparent'
    ctx.strokeStyle='#f6e7c780'
    ctx.lineWidth=3
    ctx.stroke()
    ctx.font='bold 40px system-ui'
    ctx.fillStyle='#fff'
    ctx.fillText(i+1,72,74)
    if(revisar || (i===5 && conFoto)){
      ctx.fillStyle='#fffaed'
      ctx.fillRect(80,162,240,76)
      ctx.fillStyle=revisar?'#9b381c':'#113d31'
      ctx.font='bold 46px system-ui'
      ctx.fillText(revisar?'Revisar':'Libre',200,202)
    }else if(i===5){
      ctx.translate(200,205)
      ctx.rotate(-.3)
      ctx.font='italic bold 96px Georgia,serif'
      ctx.fillStyle='#f8ecd2'
      ctx.shadowColor='#4d321b88'
      ctx.shadowOffsetX=3
      ctx.shadowOffsetY=4
      ctx.shadowBlur=3
      ctx.fillText('Libre',0,0)
    }
    ctx.restore()
  }
}

function trama(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const g=c.getContext('2d')
  g.fillStyle='#b89a72'
  g.fillRect(0,0,128,128)
  for(let y=0;y<128;y+=8) for(let x=0;x<128;x+=8){
    g.fillStyle=`hsl(36,42%,${70+azar(x*.37+y)*10}%)`
    if((x+y)/8%2) g.fillRect(x,y+1,8,6)
    else g.fillRect(x+1,y,6,8)
  }
  return c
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
  const contexto=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!contexto) return null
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
  Object.assign(sol.shadow.camera,{left:-2.3,right:2.3,top:2.3,bottom:-2.3,near:1,far:10})
  sol.shadow.mapSize.set(1024,1024)
  sol.shadow.bias=-.0003
  sol.shadow.normalBias=.004
  sol.shadow.radius=4
  const mesa=new T.Group()
  escena.add(mesa,sol,new T.HemisphereLight(0xfff8ea,0xeee0db,1.63))
  function reflejos(){
    // Un cuarto de luz sencillo da reflejos al metal sin cargar archivos.
    const pm=new T.PMREMGenerator(render), sala=new T.Scene()
    sala.add(new T.Mesh(new T.SphereGeometry(10,16,8),new T.MeshBasicMaterial({color:0xa8906f,side:T.BackSide})))
    for(const [x,y,z,b] of [[-4,4,7,5],[6,-3,4,2.5],[0,6,-3,1.5]]){
      const panel=new T.Mesh(new T.PlaneGeometry(4,4),new T.MeshBasicMaterial({color:new T.Color(b,b*.93,b*.8),side:T.DoubleSide}))
      panel.position.set(x,y,z)
      panel.lookAt(0,0,0)
      sala.add(panel)
    }
    const mapa=pm.fromScene(sala,.04)
    sala.traverse(o=>{o.geometry?.dispose(); o.material?.dispose()})
    pm.dispose()
    escena.environment=mapa.texture
    return mapa
  }
  const mate=(color,roughness=.5)=>new T.MeshStandardMaterial({color,roughness})
  const oro=new T.MeshStandardMaterial({color:0xe3b25e,metalness:1,roughness:.24})
  const lienzo=new T.CanvasTexture(trama())
  lienzo.wrapS=lienzo.wrapT=T.RepeatWrapping
  lienzo.repeat.set(12,8.4)
  lienzo.colorSpace=T.SRGBColorSpace
  lienzo.anisotropy=render.capabilities.getMaxAnisotropy()
  const lino=new T.MeshLambertMaterial({map:lienzo,bumpMap:lienzo,bumpScale:.6})
  const tinta=new T.MeshBasicMaterial({color:0x21292a})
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
  objeto(mesa,caja(3.3,2.3,.05),lino,0,0,-.036)
  const hilo=new T.CylinderGeometry(.006,.004,1,5), m=new T.Matrix4(), q=new T.Quaternion(), tono=new T.Color()
  for(const lado of [-1,1]){
    const flecos=new T.InstancedMesh(hilo,new T.MeshLambertMaterial(),120)
    for(let i=0;i<120;i++){
      const r=azar(i+lado*7), largo=.09+r*.07, caida=lado*(.15+r*.3)
      q.setFromEuler(new T.Euler(0,caida,Math.PI/2+(r-.5)*.25))
      m.compose(new T.Vector3(lado*(1.645+largo/2),i*.0193-1.15+r*.006,-.04-Math.sin(Math.abs(caida))*largo/2),q,new T.Vector3(1,largo,1))
      flecos.setMatrixAt(i,m)
      flecos.setColorAt(i,tono.setHSL(.1,.36,.62+r*.14))
    }
    flecos.castShadow=true
    mesa.add(flecos)
    for(const y of [-1.06,1.06]){
      objeto(mesa,aro(.03,.012),oro,lado*1.56,y,.006)
      objeto(mesa,new T.CircleGeometry(.03,20),tinta,lado*1.56,y,.001)
    }
  }
  const papel=document.createElement('canvas')
  papel.width=1320
  papel.height=920
  const textura=new T.CanvasTexture(papel)
  textura.colorSpace=T.SRGBColorSpace
  textura.anisotropy=lienzo.anisotropy
  const guia=objeto(mesa,new T.PlaneGeometry(3.3,2.3),new T.MeshLambertMaterial({map:textura,transparent:true}))
  guia.castShadow=false
  const impresa=objeto(mesa,new T.PlaneGeometry(3,2,36,24),new T.MeshBasicMaterial(),0,0,-.005)
  impresa.castShadow=false
  const piezas=Array.from({length:5},(_,i)=>{
    const grupo=new T.Group()
    grupo.position.set(i%3-1,i<3 ? .5:-.5,.008)
    mesa.add(grupo)
    return grupo
  })
  const [flor,luna,llave,dados,corazon]=piezas
  // Sombra de contacto: un halo suave bajo cada pieza, aunque la luz venga de lado.
  const halo=document.createElement('canvas')
  halo.width=halo.height=64
  const h=halo.getContext('2d'), degradado=h.createRadialGradient(32,32,0,32,32,32)
  degradado.addColorStop(0,'#3a2412b0')
  degradado.addColorStop(1,'#3a241200')
  h.fillStyle=degradado
  h.fillRect(0,0,64,64)
  const contacto=new T.MeshBasicMaterial({map:new T.CanvasTexture(halo),transparent:true,depthWrite:false})
  const apoyo=new T.PlaneGeometry(1,1)
  piezas.forEach((p,i)=>{
    const sombra=new T.Mesh(apoyo,contacto)
    sombra.scale.set(...[[.66,.66],[.56,.6],[.5,.7],[.78,.6],[.64,.6]][i],1)
    sombra.position.z=-.006
    sombra.renderOrder=1
    p.add(sombra)
  })
  const esfera=new T.SphereGeometry(1,24,16)
  for(const [n,lejos,alza,z,color,escala,vuelta] of [[10,.17,.3,.05,0xf2a48e,[.15,.085,.028],0],[8,.095,.6,.085,0xe5806f,[.1,.065,.026],.5]]){
    const piel=mate(color,.55)
    for(let i=0;i<n;i++){
      const eje=new T.Group()
      eje.rotation.z=(i+vuelta)*2*Math.PI/n
      flor.add(eje)
      const petalo=objeto(eje,esfera,piel,lejos,0,z)
      petalo.scale.set(...escala)
      petalo.rotation.y=-alza
    }
  }
  objeto(flor,esfera,mate(0xd9973a,.45),0,0,.1).scale.set(.065,.065,.045)
  for(let i=0;i<12;i++) objeto(flor,esfera,oro,.055*Math.cos(i*Math.PI/6),.055*Math.sin(i*Math.PI/6),.125).scale.setScalar(.014)
  const relieve=(forma,depth,bisel=.035)=>new T.ExtrudeGeometry(forma,{depth,bevelThickness:bisel,bevelSize:bisel*.9,bevelSegments:6,curveSegments:24})
  const creciente=new T.Shape()
  creciente.absarc(0,0,.25,1,2*Math.PI-1,false)
  creciente.absarc(.095,0,.215,-1.35,1.35,true)
  objeto(luna,relieve(creciente,.03,.04),oro,.04,0,.04)
  luna.rotation.z=.55
  llave.rotation.z=-.65
  objeto(llave,aro(.1,.026),oro,0,.2,.04)
  for(const [x,y] of [[.045,0],[-.045,0],[0,.045],[0,-.045]]) objeto(llave,aro(.032,.011),oro,x,.2+y,.04)
  objeto(llave,new T.CylinderGeometry(.025,.025,.42,20),oro,0,-.11,.035)
  for(const y of [.06,.025]) objeto(llave,aro(.032,.012),oro,0,y,.035).rotation.x=Math.PI/2
  for(const [y,w] of [[-.2,.11],[-.27,.14]]) objeto(llave,caja(w,.05,.045),oro,w/2,y,.03)
  const cuadro=new T.Shape()
  for(const [x,y,a] of [[.07,-.07,-Math.PI/2],[.07,.07,0],[-.07,.07,Math.PI/2],[-.07,-.07,Math.PI]]) cuadro.absarc(x,y,.03,a,a+Math.PI/2)
  const cubo=relieve(cuadro,.2,.03), marfil=mate(0xf7efe1,.32), punto=new T.CircleGeometry(.021,16)
  const caras={2:[[-1,1],[1,-1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,1],[-1,1],[1,-1]],5:[[-1,-1],[1,1],[-1,1],[1,-1],[0,0]]}
  for(const [x,y,giro,arriba,frente,costado] of [[-.15,.06,.35,5,2,3],[.17,-.08,-.25,3,4,2]]){
    const dado=new T.Group()
    dado.position.set(x,y,0)
    dado.rotation.z=giro
    dados.add(dado)
    objeto(dado,cubo,marfil,0,0,.03)
    caras[arriba].forEach(([a,b])=>objeto(dado,punto,tinta,a*.065,b*.065,.262))
    caras[frente].forEach(([a,b])=>objeto(dado,punto,tinta,a*.065,-.129,.13+b*.065).rotation.x=Math.PI/2)
    caras[costado].forEach(([a,b])=>objeto(dado,punto,tinta,.129,a*.065,.13+b*.065).rotation.y=Math.PI/2)
  }
  const forma=new T.Shape()
  forma.moveTo(0,-.26)
  forma.bezierCurveTo(-.48,.1,-.19,.35,0,.15)
  forma.bezierCurveTo(.19,.35,.48,.1,0,-.26)
  objeto(corazon,relieve(forma,.02,.07),oro,0,0,.075)
  corazon.rotation.z=.22
  corazon.rotation.x=.07

  const vida=new AbortController(), {signal}=vida
  let pausado=false, entorno
  canvas.addEventListener('webglcontextlost',()=>{
    entorno?.dispose()
    entorno=null
    escena.environment=null
  },{signal})
  function dibujar(){
    if(signal.aborted || pausado || document.hidden || contexto.isContextLost()) return
    entorno??=reflejos()
    mesa.rotation.z=Number(giro.value)*Math.PI/180
    const angulo=Math.abs(mesa.rotation.z), c=Math.cos(angulo), s=Math.sin(angulo)
    camara.zoom=Math.min(1.08,1.44/(.84*(1.15*c+1.79*s)+.1),1.95/(1.79*c+1.15*s))
    camara.updateProjectionMatrix()
    render.shadowMap.needsUpdate=true
    render.render(escena,camara)
  }
  function reanudar(){
    if(!canvas.hidden) dibujar()
  }
  document.addEventListener('visibilitychange',reanudar,{signal})
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return
    pausado=false
    reanudar()
  },{signal})
  window.addEventListener('pagehide',e=>{
    pausado=true
    if(e.persisted)return
    vida.abort()
    giro.oninput=canvas.onpointerdown=canvas.onpointermove=null
    const recursos=new Set([sol.shadow])
    escena.traverse(o=>{
      if(o.geometry) recursos.add(o.geometry)
      if(o.material) recursos.add(o.material)
      if(o.material?.map) recursos.add(o.material.map)
    })
    recursos.forEach(r=>r.dispose())
    entorno?.dispose()
    render.dispose()
  },{signal})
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
    if(signal.aborted)return
    piezas.forEach((p,i)=>p.visible=!foto&&!alertas.includes(i+1))
    impresa.visible=!!foto
    if(impresa.material.map && impresa.material.map.image!==foto){
      impresa.material.map.dispose()
      impresa.material.map=null
    }
    if(foto) ajustar(impresa.geometry,foto,puntos)
    if(foto && !impresa.material.map){
      impresa.material.map=new T.CanvasTexture(foto)
      impresa.material.map.colorSpace=T.SRGBColorSpace
      impresa.material.needsUpdate=true
    }
    tejido(papel.getContext('2d'),alertas,!!foto)
    textura.needsUpdate=true
    dibujar()
  }
}
