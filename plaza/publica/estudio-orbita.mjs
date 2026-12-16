import * as T from '/piloto/three.module.js'

export function orbita(lienzo, reducido) {
  const gl = lienzo.getContext('webgl2', { alpha:true, antialias:true })
  if (!gl) return
  const render = new T.WebGLRenderer({canvas:lienzo, context:gl, alpha:true})
  const escena = new T.Scene(), camara = new T.OrthographicCamera(-3,3,2,-2,.1,40)
  const lampara = new T.Group(), objetos = new T.Group()
  escena.add(lampara, objetos, new T.HemisphereLight(0xfff4df,0xffcda2,1.72))
  camara.position.set(0,.35,9)
  camara.lookAt(0,0,0)
  const sol = new T.DirectionalLight(0xffefd3,2.5)
  sol.position.set(-4,5,4)
  escena.add(sol)
  function pieza(grupo, geo, color, x,y,z, extras={}) {
    const m = new T.Mesh(geo,new T.MeshStandardMaterial({color,...extras}))
    m.position.set(x,y,z)
    grupo.add(m)
    return m
  }
  const torno = puntos => new T.LatheGeometry(puntos.map(([x,y])=>new T.Vector2(x,y)),72)
  const aro = (r,w)=>new T.TorusGeometry(r,w,12,80)
  pieza(lampara,torno([[0,-1.26],[.49,-1.26],[.52,-1.22],[.32,-.18],[.33,-.08],[.42,.02],[0,.02]]),0xbc5c2e,0,0,0)
  pieza(lampara,aro(.48,.02),0x683925,0,-1.25,0).rotation.x=Math.PI/2
  pieza(lampara,new T.SphereGeometry(.31,32,24),0xfff6b5,0,.26,0,{emissive:0xffed96})
  const luz=new T.PointLight(0xffaf33,3.6,3)
  luz.position.set(0,.32,0)
  lampara.add(luz)
  const vidrio=pieza(lampara,new T.SphereGeometry(1.15,64,32,0,Math.PI*2,0,Math.PI/2),
    0xc26614,0,.04,0,{transparent:true,opacity:.42,roughness:.11,side:T.DoubleSide,depthWrite:false})
  vidrio.scale.y=.89
  const brillo=document.createElement('canvas')
  brillo.width=brillo.height=128
  const ctx=brillo.getContext('2d')
  const halo=ctx.createRadialGradient(64,64,0,64,64,64)
  halo.addColorStop(0,'#fffbd6')
  halo.addColorStop(.33,'#fff0a7ce')
  halo.addColorStop(.41,'#ffca4d61')
  halo.addColorStop(1,'#ffb43c00')
  ctx.fillStyle=halo
  ctx.fillRect(0,0,128,128)
  const foco=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(brillo),depthWrite:false,blending:T.AdditiveBlending}))
  foco.position.set(0,.26,0)
  foco.scale.setScalar(1.62)
  foco.renderOrder=1
  lampara.add(foco)
  const reflejo=pieza(lampara,new T.SphereGeometry(1.156,16,16,.5,.48,.7,.42),0xfff9d4,0,.04,0,{transparent:true,opacity:.31})
  reflejo.scale.y=.89
  pieza(lampara,aro(1.13,.034),0xa8531b,0,.04,0).rotation.x=Math.PI/2
  pieza(lampara,new T.SphereGeometry(.065),0xf9bd50,.05,-.8,.445)
  const oro=0xd39d40
  const luna=new T.Shape()
  luna.moveTo(0,.28)
  luna.bezierCurveTo(-.54,.2,-.23,-.52,.26,-.11)
  luna.bezierCurveTo(-.03,-.19,-.18,.1,0,.28)
  pieza(objetos,new T.ExtrudeGeometry(luna,{depth:.055,bevelSize:.018,bevelThickness:.02}),oro,-1.67,.75,.4)
  for (const lado of [-1,1]) pieza(objetos,new T.CylinderGeometry(.009,.009,2),oro,-1.68+lado*.49,1.96,.4).rotation.z=-lado*.49
  for(let i=0;i<6;i++){
    const gema=pieza(objetos,new T.OctahedronGeometry(.22),i%2?0x775097:0xb795cf,-2+i*.085,-.53+Math.sin(i)*.14,i%3*.15,{flatShading:true})
    gema.scale.y=1.8
    gema.rotation.z=.65-i*.23
  }
  const taza=torno([[0,-.25],[.21,-.25],[.32,-.15],[.36,.22],[.32,.22],[.27,-.13],[0,-.2]])
  pieza(objetos,taza,0xcd9863,1.7,.82,-.2).rotation.set(.4,.15,-.43)
  pieza(objetos,taza,0xf0d19c,1.87,-.59,.2).rotation.set(1,.12,.3)
  pieza(objetos,aro(1.3,.008),oro,0,-.55,0).rotation.x=1.43
  const grados=T.MathUtils.degToRad
  let giro=0, inicio, cuadro
  function pintar(){
    cuadro=0
    if(!lienzo.isConnected || !lienzo.clientHeight || gl.isContextLost())return
    const ancho=lienzo.clientWidth, alto=lienzo.clientHeight, escala=Math.min(devicePixelRatio,2)
    if(lienzo.width!==Math.floor(ancho*escala)||lienzo.height!==Math.floor(alto*escala))render.setSize(ancho*escala,alto*escala,false)
    camara.right=Math.max(2.52,1.69*ancho/alto)
    camara.left=-camara.right
    camara.top=camara.right*alto/ancho
    camara.bottom=-camara.top
    camara.updateProjectionMatrix()
    const desplazamiento=reducido.matches?0:Math.min(scrollY/alto,1)
    lampara.rotation.set(.12,grados(giro)+desplazamiento*1.6,-.09,'ZXY')
    objetos.rotation.z=-desplazamiento*.35
    objetos.position.y=desplazamiento*.28
    render.render(escena,camara)
  }
  function girar(valor){
    giro=Math.round((valor%360+360)%360)
    lienzo.setAttribute('aria-valuenow',giro)
    pintar()
  }
  lienzo.onpointerdown=e=>{
    if(!e.isPrimary)return
    e.stopPropagation()
    lienzo.setPointerCapture(e.pointerId)
    inicio={x:e.clientX,giro}
  }
  lienzo.onpointermove=e=>{
    if(inicio && lienzo.hasPointerCapture(e.pointerId))girar(inicio.giro+(e.clientX-inicio.x)*1.5)
  }
  lienzo.onlostpointercapture=()=>{inicio=null}
  lienzo.onkeydown=e=>{
    const paso={ArrowRight:15,ArrowLeft:-15,ArrowUp:15,ArrowDown:-15,Home:-giro,End:359-giro}[e.key]
    if(paso!==undefined){e.preventDefault();girar(giro+paso)}
  }
  const ajustar=()=>{if(!cuadro)cuadro=requestAnimationFrame(pintar)}
  const medidas=new ResizeObserver(ajustar)
  medidas.observe(lienzo)
  lienzo.addEventListener('webglcontextlost',()=>lienzo.hidden=true)
  lienzo.addEventListener('webglcontextrestored',()=>{lienzo.hidden=false;pintar()})
  window.addEventListener('scroll',()=>{if(!reducido.matches && scrollY<innerHeight)ajustar()},{passive:true})
  reducido.addEventListener('change',ajustar)
  lienzo.hidden=false
  pintar()
}
