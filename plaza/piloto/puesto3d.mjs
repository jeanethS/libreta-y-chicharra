import * as T from '/piloto/three.module.js'

const pi=Math.PI
const rad=T.MathUtils.degToRad
const oro=0xf7bd54, nogal=0x814626, marfil=0xffedd3

function textura(pintar){
  const tela=document.createElement('canvas')
  tela.width=768
  tela.height=256
  pintar(tela.getContext('2d'))
  const mapa=new T.CanvasTexture(tela)
  mapa.colorSpace=T.SRGBColorSpace
  mapa.anisotropy=4
  return mapa
}

function letrero(c){
  c.fillStyle='#103d30'
  c.fillRect(0,0,768,256)
  c.strokeStyle=c.fillStyle='#ffdf96'
  c.lineWidth=4
  c.strokeRect(14,14,740,228)
  c.textAlign='center'
  c.font='118px Georgia'
  c.fillText('Casa Luna',384,144)
  c.font='bold 34px sans-serif'
  c.fillText('J O Y E R Í A    ·    P L A Z A',384,206)
}

function vetas(c){
  c.fillStyle='#f5dec4'
  c.fillRect(0,0,768,256)
  c.strokeStyle='#74432244'
  for(let y=0;y<256;y+=2){
    c.beginPath()
    for(let x=0;x<780;x+=10) c.lineTo(x,y+Math.sin(x/56+y*.07)*4+Math.sin(x+y))
    c.stroke()
  }
}

export function crearPuesto(canvas,foto,ejemplo,fallo){
  const visor=document.createElement('canvas')
  const gl=visor.getContext('webgl2',{antialias:true,alpha:true})
  if(!gl) return
  const render=new T.WebGLRenderer({canvas:visor,context:gl,alpha:true,antialias:true})
  render.setSize(canvas.width,canvas.height,false)
  render.shadowMap.enabled=true
  render.shadowMap.autoUpdate=false
  render.shadowMap.needsUpdate=true
  visor.addEventListener('webglcontextlost',fallo)
  const escena=new T.Scene()
  const camara=new T.OrthographicCamera(-4.5,4.5,3.15,-3.15,.1,50)
  camara.zoom=.79
  camara.updateProjectionMatrix()
  const luz=new T.DirectionalLight(0xffecd1,2.15)
  luz.position.set(4,9,5)
  luz.castShadow=true
  luz.shadow.mapSize.set(1024,1024)
  luz.shadow.normalBias=.015
  escena.add(new T.HemisphereLight(0xfffbf1,0xffdfb9,1.82),luz)
  const materiales=new Map(), madera=textura(vetas)
  const cubo=new T.BoxGeometry()
  function objeto(forma,color,x,y,z){
    if(!materiales.has(color)){
      materiales.set(color,new T.MeshStandardMaterial({
        color:color.isTexture?0xffffff:color,
        map:color.isTexture?color:color===nogal?madera:null,
        roughness:color===oro ? .23 : .85,metalness:color===oro ? .37 : 0
      }))
    }
    const m=new T.Mesh(forma,materiales.get(color))
    m.position.set(x,y,z)
    m.castShadow=m.receiveShadow=true
    escena.add(m)
    return m
  }
  function caja(color,x,y,z,w,h,d){
    const m=objeto(cubo,color,x,y,z)
    m.scale.set(w,h,d)
    return m
  }
  const aro=(r,g,...pos)=>objeto(new T.TorusGeometry(r,g,12,48),oro,...pos)
  const suelo=objeto(new T.PlaneGeometry(16,16),marfil,0,-.18,0)
  suelo.rotation.x=-pi/2
  suelo.material=new T.ShadowMaterial({opacity:.14})
  suelo.castShadow=false
  caja(nogal,0,-.1,0,5.9,.12,3.92)
  for(let i=-4;i<=4;i++) for(let j=-2;j<=2;j++){
    caja([0xbc7051,0xd78b63,0xd19870][(i+j*2+9)%3],i*.65,-.04,j*.78,.64,.1,.77)
  }
  caja(nogal,0,.5,0,4.65,.96,2.61)
  for(let i=-8;i<=8;i++) caja(nogal,i*.27,.5,1.32,.26,.91,.06)
  caja(marfil,0,1,0,4.9,.14,2.82)
  caja(oro,0,.87,1.37,4.7,.035,.04)
  for(const x of [-2.4,2.4]){
    for(const z of [-1.46,.12]){
      caja(nogal,x,1.86,z,.16,3.7,.16)
      caja(oro,x,.21,z,.2,.3,.2)
    }
    caja(nogal,x,3.56,-.62,.2,.19,2.54)
  }
  for(const lado of [-1,1]){
    for(let i=-4;i<=4;i++) caja(nogal,lado*2.33,.5,i*.29,.07,.91,.279)
    caja(nogal,lado*2.33,.15,1.35,.1,.17,.1)
  }
  let pared,mesa
  if(ejemplo){
    caja(marfil,0,2.3,-1.39,4.7,2.51,.1)
    for(let i=-5;i<=5;i++) caja(nogal,.42*i,2.3,-1.46,.41,2.54,.12)
    caja(0x113d30,0,2.18,-1.55,3.28,1.36,.08)
    const rotulo=textura(letrero)
    caja(rotulo,0,2.18,-1.61,3.12,1.1,.06).rotation.y=pi
    caja(nogal,0,3.5,.45,5.15,.2,.2)
    for(const lado of [-1,1]){
      caja(nogal,0,3.9,-.65+lado*.77,5.6,.13,1.67).rotation.x=lado*.38
      const teja=new T.CylinderGeometry(.14,.14,1.77,12,1,true,0,pi)
      for(let i=-9;i<=9;i++){
        const t=objeto(teja,[0xb65032,0xcb6238,0xd17652][(i+9)%3],i*.29,3.96,-.65+lado*.77)
        t.rotation.set(-pi/2+lado*.38,-pi/2,0)
        t.material.side=T.DoubleSide
      }
      caja(oro,lado*.87,3.23,.57,.032,.55,.032)
    }
    caja(nogal,0,4.25,-.65,5.61,.15,.26)
    caja(oro,2.8,3.49,.44,1.22,.055,.055)
    for(const lado of [-1,1]) caja(oro,3.04+lado*.2,3.27,.44,.024,.41,.024)
    caja(nogal,3.04,2.76,.44,.65,.78,.1)
    caja(0xf6dcb3,3.04,2.76,.501,.58,.69,.035)
    aro(.16,.03,3.04,2.76,.55)
    objeto(new T.IcosahedronGeometry(.09),0x298f77,3.04,2.94,.55)
    objeto(new T.CylinderGeometry(.23,.17,.37,20),0xca7040,2.6,.215,1.42)
    for(let i=0;i<11;i++){
      const rama=objeto(new T.SphereGeometry(1,10,8),i%2?0x4c7956:0x7c9151,2.6,.41,1.42)
      rama.scale.set(.06,.31,.08)
      rama.rotation.order='YXZ'
      rama.rotation.set(.15+i*.1,i*2.4,0)
    }
    caja(nogal,0,2.99,.56,2.53,.91,.12)
    caja(rotulo,0,2.99,.63,2.44,.82,.03)
    for(let i=-1;i<=1;i++){
      caja(0xd1a875,i*1.5,1.13,.72,1.19,.11,1.14)
      caja(marfil,i*1.5,1.22,.72,1.23,.12,1.18)
    }
    for(const [x,z,h] of [[-1.79,.77,.41],[-1.35,.65,.65],[-1.57,.59,.89],[-1.33,.89,.33]]){
      objeto(new T.CylinderGeometry(.143,.178,h,6),0x995bc6,x,1.28+h/2,z)
      objeto(new T.ConeGeometry(.145,.21,6),0xc197ee,x,1.38+h,z)
    }
    objeto(new T.CylinderGeometry(.35,.5,.78,32),marfil,0,1.68,.57)
    aro(.45,.023,0,1.87,.66).rotation.x=-1.04
    const luna=new T.Shape()
    luna.absarc(0,0,.17,.92,pi*2-.92)
    luna.absarc(.115,0,.135,-pi/2,pi/2,true)
    objeto(new T.ExtrudeGeometry(luna,{depth:.035,bevelThickness:.01,bevelSize:.01}),oro,0,1.48,1.105)
    aro(.32,.055,1.5,1.65,.73).rotation.y=.32
    objeto(new T.IcosahedronGeometry(.17),0x298f77,1.5,1.99,.73)
    for(const x of [-1.63,1.63]){
      caja(nogal,x,2.41,-1.29,.94,.055,.12)
      for(const dx of [-.25,0,.25]){
        caja(oro,x+dx,2.15,-1.17,.024,.52,.025)
        aro(.09,.023,x+dx,1.88,-1.17)
      }
    }
  }else{
    const recorte=()=>{
      const t=new T.CanvasTexture(foto)
      t.colorSpace=T.SRGBColorSpace
      t.anisotropy=4
      return objeto(new T.PlaneGeometry(4.6,2.6),t,0,0,0)
    }
    pared=recorte()
    pared.position.set(0,2.38,-1.3)
    mesa=recorte()
    mesa.rotation.x=-pi/2
    mesa.position.y=1.08
  }

  function dibujar(giro,angulo,corte){
    const f=corte/100
    if(!ejemplo){
      pared.visible=f>0
      mesa.visible=f<1
      pared.material.map.offset.y=1-f
      pared.material.map.repeat.y=f
      mesa.material.map.repeat.y=1-f
    }
    const r=rad(giro), a=rad(angulo)
    camara.position.set(-12*Math.sin(r)*Math.cos(a),2+12*Math.sin(a),12*Math.cos(r)*Math.cos(a))
    camara.lookAt(0,2,0)
    render.render(escena,camara)
    const ctx=canvas.getContext('2d')
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(visor,0,0)
    return (u,v)=>{
      const y=v/10000, p=new T.Vector3((u/10000-.5)*4.6,1.08,-1.3)
      if(y<f || f===1) p.y+=2.6*(1-y/f)
      else p.z+=2.6*(y-f)/(1-f)
      if(ejemplo && v===7500) p.set(p.x,.17,1.49)
      p.project(camara)
      return [(1+p.x)*50,(1-p.y)*50]
    }
  }
  function cerrar(){
    visor.removeEventListener('webglcontextlost',fallo)
    const formas=new Set()
    escena.traverse(m=>{if(m.geometry) formas.add(m.geometry)})
    formas.forEach(g=>g.dispose())
    for(const material of [...materiales.values(),suelo.material]){
      material.map?.dispose()
      material.dispose()
    }
    luz.shadow.dispose()
    render.dispose()
    render.forceContextLoss()
  }
  return {dibujar,cerrar}
}
