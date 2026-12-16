import * as T from '/piloto/three.module.js'
import {muestrear, relieve, aviso} from './relieve.mjs'

const pi=Math.PI
const rad=T.MathUtils.degToRad
const oro=0xf7bd54, nogal=0x775437, marfil=0xf3eee4
const poste=0x755338, tabla=0x986e48, lino=0xe6dbc7, perla=0xf6f0e4
const gemas=[0x298f77,0x995bc6,0xc197ee,perla]

function textura(pintar,ancho=768,alto=256){
  const tela=document.createElement('canvas')
  tela.width=ancho
  tela.height=alto
  pintar(tela.getContext('2d'),ancho,alto)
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
  c.fillStyle='#f0cfa6'
  c.fillRect(0,0,768,256)
  for(let y=0;y<256;y+=2){
    c.strokeStyle=`rgba(${96+y*7%40},${48+y*3%22},22,${.1+.16*Math.sin(y*.31)**2})`
    c.beginPath()
    for(let x=0;x<780;x+=8){
      const d=(x-470)**2/3+(y-120)**2, nudo=d<4000 ? 26*(1-d/4000)*Math.sign(y-120) : 0
      c.lineTo(x,y+Math.sin(x/56+y*.07)*4+Math.sin(x+y)+nudo)
    }
    c.stroke()
  }
  c.fillStyle='#5a2f1488'
  c.beginPath()
  c.ellipse(470,120,22,7,0,0,pi*2)
  c.fill()
}

function lienzo(c,w,h){
  c.fillStyle='#fbf3e4'
  c.fillRect(0,0,w,h)
  for(let i=0;i<Math.max(w,h);i+=3){
    c.fillStyle=`rgba(130,100,64,${.03+.05*Math.sin(i*1.7)**2})`
    c.fillRect(i,0,1,h)
    c.fillRect(0,i,w,1)
  }
}

function cenefa(c,w,h){
  lienzo(c,w,h)
  c.fillStyle=c.strokeStyle='#2e2a25'
  c.textAlign='center'
  c.font='600 120px Georgia'
  c.fillText('CASA LUNA',w/2,h*.44)
  c.font='600 40px Georgia'
  c.fillText('J O Y E R Í A    ·    P L A Z A',w/2,h*.66)
  c.globalAlpha=.5
  c.lineWidth=3
  c.setLineDash([18,12])
  c.strokeRect(24,14,w-48,h*.78)
}

function halo(c,w,h){
  const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
  g.addColorStop(0,'rgba(64,38,20,.55)')
  g.addColorStop(.55,'rgba(64,38,20,.25)')
  g.addColorStop(1,'rgba(64,38,20,0)')
  c.fillStyle=g
  c.fillRect(0,0,w,h)
}

// mover(u,s) recibe la posición en la tela (0..1, de izquierda a derecha y de arriba abajo) y devuelve [x,y,z]
function lona(ancho,alto,cols,filas,mover){
  const forma=new T.PlaneGeometry(ancho,alto,cols,filas), p=forma.attributes.position
  for(let i=0;i<p.count;i++) p.setXYZ(i,...mover(p.getX(i)/ancho+.5,.5-p.getY(i)/alto))
  forma.computeVertexNormals()
  return forma
}

export function crearPuesto(canvas,foto,ejemplo,fallo){
  const visor=document.createElement('canvas')
  const gl=visor.getContext('webgl2',{antialias:true,alpha:true})
  if(!gl) return
  const render=new T.WebGLRenderer({canvas:visor,context:gl,alpha:true,antialias:true})
  render.setSize(canvas.width,canvas.height,false)
  const cubo=new T.BoxGeometry(), materiales=new Map()
  const estudio=new T.Scene(), pmrem=new T.PMREMGenerator(render)
  estudio.background=new T.Color(0xb39a84)
  for(const [x,y,z,w,h,d,c] of [[0,8,0,10,.2,10,0xffffff],[-8,3,5,.2,5,7,0xffe7c4],[8,4,-4,.2,4,6,0xfff8ee],[0,-6,0,14,.2,14,0x4a3424]]){
    const m=new T.Mesh(cubo,new T.MeshBasicMaterial({color:c}))
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    materiales.set(m.material,m.material)
    estudio.add(m)
  }
  const reflejo=pmrem.fromScene(estudio,.02)
  pmrem.dispose()
  render.shadowMap.enabled=true
  render.shadowMap.autoUpdate=false
  render.shadowMap.needsUpdate=true
  visor.addEventListener('webglcontextlost',fallo)
  const escena=new T.Scene()
  const camara=new T.OrthographicCamera(-4.5,4.5,3.15,-3.15,.1,50)
  camara.zoom=.79
  camara.updateProjectionMatrix()
  const luz=new T.DirectionalLight(0xfff7ee,1.82)
  luz.position.set(2,13,3)
  luz.castShadow=true
  luz.shadow.mapSize.set(2048,2048)
  luz.shadow.normalBias=.015
  luz.shadow.radius=3
  Object.assign(luz.shadow.camera,{left:-7,right:7,top:7,bottom:-7})
  luz.shadow.camera.updateProjectionMatrix()
  escena.add(new T.HemisphereLight(0xfffbf1,0xfff4ea,1.99),luz)
  const madera=textura(vetas), vertical=madera.clone(), tejido=textura(lienzo,512,512), sombra=textura(halo,256,256)
  vertical.center.set(.5,.5)
  vertical.rotation=pi/2
  const mapas=new Map([[nogal,madera],[tabla,madera],[poste,vertical],[marfil,tejido],[lino,tejido]])
  materiales.set(sombra,new T.MeshBasicMaterial({map:sombra,transparent:true,depthWrite:false}))
  function objeto(forma,color,x,y,z){
    if(!materiales.has(color)){
      const mapa=color.isTexture?color:mapas.get(color)||null, veta=mapa===madera||mapa===vertical, gema=gemas.includes(color)
      materiales.set(color,new T.MeshStandardMaterial({
        color:color.isTexture?0xffffff:color,map:mapa,bumpMap:veta?mapa:null,bumpScale:1.5,side:T.DoubleSide,
        envMap:color===oro||gema?reflejo.texture:null,envMapIntensity:1.4,
        roughness:color===oro ? .26 : gema ? .14 : veta ? .62 : .93,metalness:color===oro ? 1 : 0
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
  const aro=(r,g,...pos)=>objeto(new T.TorusGeometry(r,g,16,64),oro,...pos)
  const suelo=objeto(new T.PlaneGeometry(16,16),marfil,0,-.18,0)
  suelo.rotation.x=-pi/2
  suelo.material=new T.ShadowMaterial({opacity:.12})
  suelo.castShadow=false
  for(const [w,d,y] of [[9,6.4,-.17],[5.6,3.5,.016]]){
    const m=objeto(new T.PlaneGeometry(w,d),sombra,0,y,0)
    m.rotation.x=-pi/2
    m.castShadow=false
  }
  caja(poste,0,-.11,0,6.36,.12,4.4)
  for(let j=-5;j<=5;j++) caja(j%2?tabla:nogal,0,-.04,j*.39,6.2,.1,.38)
  caja(nogal,0,.5,0,4.65,.96,2.61)
  for(let i=-8;i<=8;i++) caja(poste,i*.27,.5,1.32,.26,.91,.06)
  caja(nogal,0,1,0,4.9,.14,2.82)
  caja(oro,0,.87,1.37,4.7,.035,.04)
  for(const x of [-2.52,2.52]){
    for(const z of [-1.46,1.38]){
      const h=4.12-(z+1.65)*.136
      caja(poste,x,h/2,z,.16,h,.16)
      caja(oro,x,.21,z,.2,.3,.2)
    }
    caja(nogal,x,3.82,-.04,.14,.14,3).rotation.x=.136
  }
  caja(nogal,0,3.62,1.38,5.2,.12,.12)
  caja(nogal,0,4.01,-1.46,5.2,.12,.12)
  for(const lado of [-1,1]){
    for(let i=-4;i<=4;i++) caja(poste,lado*2.33,.5,i*.29,.07,.91,.279)
    caja(nogal,lado*2.33,.15,1.35,.1,.17,.1)
  }
  let pared,mesa,altura=null,ultimoCorte
  if(ejemplo){
    caja(lino,0,2.3,-1.39,4.7,2.51,.1)
    for(let i=-5;i<=5;i++) caja(poste,.42*i,2.3,-1.46,.41,2.54,.12)
    caja(0x113d30,0,2.18,-1.55,3.28,1.36,.08)
    const rotulo=textura(letrero)
    caja(rotulo,0,2.18,-1.61,3.12,1.1,.06).rotation.y=pi
    objeto(lona(5.6,1,64,24,(u,s)=>[(u-.5)*5.6,4.21-s*.45+Math.sin(s*pi)*(.025*Math.cos(32*u)-.12*Math.sin(u*pi)),(s-.5)*3.32]),marfil,0,0,0)
    const caida=(u,s,n)=>s*.74+Math.max(0,s-.75)*4*(.1+.1*Math.abs(Math.sin(u*pi*n)))
    const vuelo=(u,s,n)=>s*(.1*Math.sin(u*pi)+.025*Math.sin(u*pi*n*2))
    const frente=textura(cenefa,1536,256)
    for(const lado of [-1,1]){
      objeto(lona(5.6,1,42,10,(u,s)=>[(u-.5)*5.6,(lado>0?3.76:4.21)-caida(u,s,7),lado*(1.66+vuelo(u,s,7))]),lado>0?frente:marfil,0,0,0)
      objeto(lona(3.3,1,24,10,(u,s)=>[lado*(2.8+vuelo(u,s,4)),4.21-u*.45-caida(u,s,4),(u-.5)*3.3]),marfil,0,0,0)
    }
    caja(oro,3.06,3.45,1.38,1.1,.055,.055)
    for(const lado of [-1,1]) caja(oro,3.2+lado*.2,3.24,1.38,.024,.41,.024)
    caja(nogal,3.2,2.76,1.38,.65,.78,.1)
    caja(0xf6dcb3,3.2,2.76,1.441,.58,.69,.035)
    aro(.16,.03,3.2,2.76,1.49)
    objeto(new T.IcosahedronGeometry(.09),0x298f77,3.2,2.94,1.49)
    objeto(new T.CylinderGeometry(.23,.17,.37,20),0xca7040,2.75,.215,1.85)
    for(let i=0;i<11;i++){
      const rama=objeto(new T.SphereGeometry(1,10,8),i%2?0x4c7956:0x7c9151,2.75,.41,1.85)
      rama.scale.set(.06,.31,.08)
      rama.rotation.order='YXZ'
      rama.rotation.set(.15+i*.1,i*2.4,0)
    }
    caja(lino,0,1.079,.08,4.7,.016,2.68)
    objeto(lona(4.7,1,40,3,(u,s)=>[(u-.5)*4.7,1.086-s*.17-Math.max(0,s-.5)*.1*Math.abs(Math.sin(u*pi*9)),1.425+s*.025*(1+Math.sin(u*pi*18))]),lino,0,0,0)
    for(let i=-1;i<=1;i++){
      caja(tabla,i*1.5,1.13,.72,1.19,.11,1.14)
      caja(marfil,i*1.5,1.22,.72,1.23,.12,1.18)
    }
    for(const [x,z,h] of [[-1.79,.77,.41],[-1.35,.65,.65],[-1.57,.59,.89],[-1.33,.89,.33]]){
      objeto(new T.CylinderGeometry(.143,.178,h,6),0x995bc6,x,1.28+h/2,z)
      objeto(new T.ConeGeometry(.145,.21,6),0xc197ee,x,1.38+h,z)
    }
    const cuenta=new T.SphereGeometry(.042,16,12)
    for(let i=0;i<13;i++) objeto(cuenta,perla,-1.5+(i-6)*.085,1.322,1.18-.0035*(i-6)**2)
    objeto(new T.CylinderGeometry(.35,.5,.78,48),marfil,0,1.68,.57)
    aro(.45,.023,0,1.87,.66).rotation.x=-1.04
    aro(.038,.012,0,1.615,1.087)
    const luna=new T.Shape()
    luna.absarc(0,0,.17,.92,pi*2-.92)
    luna.absarc(.115,0,.135,-pi/2,pi/2,true)
    objeto(new T.ExtrudeGeometry(luna,{depth:.035,bevelThickness:.01,bevelSize:.01,bevelSegments:4,curveSegments:24}),oro,0,1.47,1.105)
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
    try{
      const mini=document.createElement('canvas')
      mini.width=32
      mini.height=24
      const g=mini.getContext('2d',{willReadFrequently:true})
      g.drawImage(foto,0,0,32,24)
      altura=muestrear(g.getImageData(0,0,32,24))
    }catch{altura=null}
    const recorte=()=>{
      const t=new T.CanvasTexture(foto)
      t.colorSpace=T.SRGBColorSpace
      t.anisotropy=4
      return objeto(new T.PlaneGeometry(4.6,2.6,altura?31:1,altura?23:1),t,0,0,0)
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
      if(altura && ultimoCorte!==f){
        ultimoCorte=f
        const subir=(malla,esPared)=>{
          const pos=malla.geometry.attributes.position
          for(let i=0;i<pos.count;i++){
            const vg=pos.getY(i)/2.6+.5
            const s=esPared?f*(1-vg):1-(1-f)*vg
            pos.setZ(i, relieve(altura, pos.getX(i)/4.6+.5, s)*.14)
          }
          pos.needsUpdate=true
          malla.geometry.computeVertexNormals()
        }
        subir(pared,true)
        subir(mesa,false)
        render.shadowMap.needsUpdate=true
      }
    }
    const r=rad(giro), a=rad(angulo)
    camara.position.set(-12*Math.sin(r)*Math.cos(a),2+12*Math.sin(a),12*Math.cos(r)*Math.cos(a))
    camara.lookAt(0,2,0)
    render.render(escena,camara)
    const ctx=canvas.getContext('2d')
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(visor,0,0)
    if(altura){
      ctx.font='600 22px sans-serif'
      ctx.fillStyle='#123e32'
      ctx.fillText(aviso, 24, canvas.height-28)
    }
    return (u,v)=>{
      const y=v/10000, p=new T.Vector3((u/10000-.5)*4.6,1.08,-1.3)
      if(y<f || f===1) p.y+=2.6*(1-y/f)
      else p.z+=2.6*(y-f)/(1-f)
      if(ejemplo && v===7500) p.set(p.x,.74,1.48)
      if(altura){
        const h=relieve(altura, u/10000, y)*.14
        if(y<f || f===1) p.z+=h
        else p.y+=h
      }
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
    reflejo.dispose()
    luz.shadow.dispose()
    render.dispose()
    render.forceContextLoss()
  }
  return {dibujar,cerrar}
}
