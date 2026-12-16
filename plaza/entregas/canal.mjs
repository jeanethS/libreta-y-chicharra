import * as T from '/piloto/three.module.js'

export function canal(marco, controles) {
  const canvas = marco.querySelector('canvas')
  const context = canvas.getContext('webgl2', { antialias:true, alpha:true })
  if (!context) return
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene()
  const camara = new T.OrthographicCamera(-1,1,1,-1,.1,80)
  const sol = new T.DirectionalLight(0xfff4e2,1.6)
  sol.position.set(-6,12,5)
  sol.castShadow=true
  sol.shadow.mapSize.set(2048,2048)
  Object.assign(sol.shadow.camera,{left:-13,right:13,top:13,bottom:-13}).updateProjectionMatrix()
  sol.shadow.normalBias=.02
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  scene.add(sol, new T.HemisphereLight(0xffffff,0xd8cdb8,1.7))

  const caja = new T.BoxGeometry()
  const copa = new T.IcosahedronGeometry(.5,1)
  const piezas = new Map([[caja,[]],[copa,[]]])
  function bloque(color,x,y,z,w,h,d,angulo=0,forma=caja){
    const matriz = new T.Matrix4().makeRotationX(angulo)
    matriz.scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    piezas.get(forma).push([matriz,new T.Color(color)])
  }
  const azar=n=>{ const s=Math.sin(n*12.9898)*43758.5453; return s-Math.floor(s) }
  const grano=new Uint8Array(64*64*4)
  for(let i=0;i<grano.length;i+=4){ grano.fill(226+29*azar(i),i,i+3); grano[i+3]=255 }
  const papel=new T.DataTexture(grano,64,64)
  papel.colorSpace=T.SRGBColorSpace
  papel.magFilter=papel.minFilter=T.LinearFilter
  papel.needsUpdate=true

  const agua=0x5cc8c0, marfil=0xfffaee, madera=0xb27c4e, hueso=0xfff3dc, bosque=0x2f6f5c, oro=0xe7bf73, barro=0xc9805f
  const colores=[barro,0x409a91,oro,0xd76578,0x6496ba]
  const lotes=[0xebe5d7,0xe2dbca,0xd8d2c2,0xd3dccb,0xe6d6c1]
  bloque(0xeee8da,0,-.25,0,26,.4,18)
  bloque(agua,0,-.03,0,24,.06,4.3)
  for(let i=1;i<90;i++) bloque(0x9fe3dc,9.5*Math.sin(i*11),.005,1.53*Math.sin(i*47),.12+(i%4)*.06,.01,.025)

  function arbol(x,z,h){
    bloque(0x8a6a48,x,.04+h/2,z,.06,h,.06)
    bloque(0xb5d3a8,x,h+.2,z,.46,.46,.46,0,copa)
  }
  for(const lado of [-1,1]){
    const rama=lado>0?-4.2:3.6
    bloque(0xcfc5b0,0,.02,lado*2.2,24,.1,.12)
    bloque(marfil,0,0,lado*2.5,24,.08,.5)
    bloque(marfil,0,0,lado*4.08,24,.08,.5)
    bloque(agua,rama,-.01,lado*4.6,.8,.04,4.5)
    for(let k=0;k<34;k++){
      const x=k*.66-10.9
      if(k%5===4){ bloque(marfil,x,-.005,lado*4.6,.5,.07,4.5); continue }
      if(Math.abs(x-rama)<.75) continue
      for(let r=0;r<6;r++){
        if(r===2) continue
        const z=lado*(2.98+r*.55), n=k*7+r*13+lado*101
        if(azar(n+3)>.86){ bloque(0xcfe0c2,x,.03,z,.56,.06,.48); arbol(x,z,.24); continue }
        const h=.08+azar(n)*.42
        bloque(lotes[Math.floor(azar(n+7)*5)],x,h/2,z,.54,h,.46)
      }
    }
    for(let i=0;i<10;i++){
      const x=(i-4.5)*2.1+lado*.5
      if(Math.abs(x-rama)<.7) continue
      bloque(madera,x,.17,lado*2.52,.52,.26,.3)
      bloque(0x8a5a36,x,.31,lado*2.52,.56,.03,.34)
      for(const j of [-1,1]) bloque(0x7a4e2e,x+j*.24,.46,lado*2.62,.035,.56,.035)
      bloque(i%3?0xd9a46c:hueso,x,.76,lado*2.55,.66,.04,.5,-.2*lado)
      bloque(colores[(i+lado+1)%5],x,.37,lado*2.48,.13,.11,.13,0,copa)
    }
  }

  const barcos=[[-5,-.68,oro],[-2,.95,barro],[3,-.58,0x4c95ce],[6,.74,0xc25374]]
  for(const [x,z,color] of barcos){
    bloque(bosque,x,.09,z,2.42,.15,.72)
    bloque(oro,x,.18,z,2.34,.06,.69)
    for(const lado of [-1,1]){
      bloque(color,x,.23,z+.33*lado,2.32,.1,.07)
      for(const dx of [-.62,.62]) bloque(0x693a1d,x+dx,.52,z+.29*lado,.048,.69,.048)
    }
    bloque(color,x,.87,z,1.57,.1,.86)
    for(let i=-2;i<=2;i++) bloque(hueso,x+i*.31,.926,z,.06,.025,.84)
    bloque(oro,x+.96,.52,z,.08,.22,.76)
    bloque(color,x+.96,.71,z,.12,.44,.56,0,copa)
  }

  for(const [forma,lista] of piezas){
    const material = new T.MeshStandardMaterial({flatShading:true,roughness:.9,map:forma===caja?papel:null})
    const conjunto = new T.InstancedMesh(forma,material,lista.length)
    lista.forEach(([matriz,color],i)=>{ conjunto.setMatrixAt(i,matriz); conjunto.setColorAt(i,color) })
    conjunto.castShadow=conjunto.receiveShadow=true
    scene.add(conjunto)
  }
  const marca = new T.Group(), ondas = new T.Group()
  const tinta = new T.MeshBasicMaterial({color:0x73eabd,transparent:true,opacity:.75,depthWrite:false})
  const velo = new T.MeshBasicMaterial({color:0x73eabd,transparent:true,opacity:.24,depthWrite:false})
  ondas.add(new T.Mesh(new T.CircleGeometry(2.7,96),velo))
  for(const radio of [.38,.8,1.3,1.95,2.66]) ondas.add(new T.Mesh(new T.RingGeometry(radio,radio+.063,96),tinta))
  ondas.rotation.x=-Math.PI/2
  ondas.position.y=.06
  const jade = new T.MeshPhysicalMaterial({color:0x1ca77b,emissive:0x0c7a56,emissiveIntensity:0,roughness:.15,clearcoat:1,transparent:true,opacity:.67,depthWrite:false})
  const perfil = [[0,.17],[.07,.25],[.64,1.4],[.78,1.76],[.8,2],[.74,2.28],[.56,2.54],[.3,2.71],[0,2.77]]
  const gota = new T.Mesh(new T.LatheGeometry(perfil.map(([x,y])=>new T.Vector2(x,y)),48),jade)
  const ojo = new T.Mesh(new T.SphereGeometry(.3,24,16),new T.MeshBasicMaterial({color:0xd8fff1}))
  ojo.position.y=2
  marca.add(ondas,gota,ojo)
  scene.add(marca)
  let giro=.33, zoom=1, version=0
  const vida=new AbortController(), {signal}=vida
  let pausado=false, ancho=0, alto=0
  function dibujar(){
    if(signal.aborted || pausado || document.hidden || canvas.hidden || context.isContextLost()) return
    const w=marco.clientWidth, h=marco.clientHeight
    if(!w||!h)return
    if(w!==ancho || h!==alto){
      renderer.setSize(w,h,false)
      ancho=w
      alto=h
    }
    const mitad=Math.max(4.95,9.5*h/w)/zoom
    camara.top=mitad
    camara.bottom=-mitad
    camara.right=mitad*w/h
    camara.left=-camara.right
    const foco=marca.position.clone().multiplyScalar(zoom>1 ? .65 : .16)
    camara.position.set(Math.sin(giro)*16,11,Math.cos(giro)*16).add(foco)
    camara.lookAt(foco.x,.62,foco.z)
    camara.updateProjectionMatrix()
    renderer.render(scene,camara)
    const p=ojo.getWorldPosition(new T.Vector3()).project(camara)
    const pin=marco.querySelector('a')
    pin.style.left=Math.max(24,Math.min(w-24,(1+p.x)*w/2))+'px'
    pin.style.top=Math.max(22,Math.min(h-22,(1-p.y)*h/2))+'px'
  }
  canvas.hidden=false
  controles.hidden=false
  canvas.addEventListener('webglcontextlost',()=>{ canvas.hidden=true; controles.hidden=true },{signal})
  canvas.addEventListener('webglcontextrestored',()=>{
    canvas.hidden=false
    controles.hidden=false
    renderer.shadowMap.needsUpdate=true
    dibujar()
  },{signal})
  const tamano=new ResizeObserver(dibujar)
  tamano.observe(marco)
  document.addEventListener('visibilitychange',dibujar,{signal})
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return
    pausado=false
    dibujar()
  },{signal})
  window.addEventListener('pagehide',e=>{
    pausado=true
    if(e.persisted)return
    vida.abort()
    tamano.disconnect()
    canvas.onpointerdown=canvas.onpointermove=null
    for(const id of ['#izq','#der','#ampliar']) controles.querySelector(id).onclick=null
    const recursos=new Set([papel,sol.shadow])
    scene.traverse(o=>{
      if(o.geometry) recursos.add(o.geometry)
      if(o.material) recursos.add(o.material)
      if(o.isInstancedMesh) recursos.add(o)
    })
    recursos.forEach(r=>r.dispose())
    renderer.dispose()
  },{signal})
  controles.querySelector('#izq').onclick=()=>{ giro-=Math.PI/8; dibujar() }
  controles.querySelector('#der').onclick=()=>{ giro+=Math.PI/8; dibujar() }
  controles.querySelector('#ampliar').onclick=e=>{
    zoom=zoom===1?1.45:1
    e.target.textContent=zoom===1?'+':'−'
    e.target.setAttribute('aria-pressed',zoom!==1)
    dibujar()
  }
  let origen
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    origen=giro-e.clientX*.009
  }
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    giro=origen+e.clientX*.009
    dibujar()
  }
  return (punto,muelle)=>{
    if(signal.aborted)return
    const actual=punto?.version||0
    if(version===actual)return
    version=actual
    const [x,z]=barcos[muelle] || [0,0]
    marca.position.set(x,0,z)
    tinta.color.set(version?0xbeffe4:0x73eabd)
    velo.color.copy(tinta.color)
    jade.color.set(version?0x008853:0x1ca77b)
    jade.emissiveIntensity=version ? .55 : .12
    renderer.shadowMap.needsUpdate=true
    dibujar()
  }
}
