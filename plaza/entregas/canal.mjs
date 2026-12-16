import * as T from '/piloto/three.module.js'

export function canal(marco, controles) {
  const canvas = marco.querySelector('canvas')
  const context = canvas.getContext('webgl2', { antialias:true, alpha:true })
  if (!context) return
  const renderer = new T.WebGLRenderer({canvas,context,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene()
  const camara = new T.OrthographicCamera(-1,1,1,-1,.1,80)
  const sol = new T.DirectionalLight(0xffeed2,2.3)
  sol.position.set(-6,10,5)
  sol.castShadow=true
  sol.shadow.mapSize.set(1024,1024)
  Object.assign(sol.shadow.camera,{left:-10,right:10,top:10,bottom:-10})
  sol.shadow.normalBias=.02
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  scene.add(sol, new T.HemisphereLight(0xfffeff,0xc69a88,1.65))

  const caja = new T.BoxGeometry()
  const copa = new T.IcosahedronGeometry(.5,0)
  const piezas = new Map([[caja,[]],[copa,[]]])
  function bloque(color,x,y,z,w,h,d,angulo=0,forma=caja){
    const matriz = new T.Matrix4().makeRotationX(angulo)
    matriz.scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    piezas.get(forma).push([matriz,new T.Color(color)])
  }
  const barro=0xbd6144, hueso=0xffefce, bosque=0x15523f, oro=0xf3b947
  const colores=[barro,0x409a91,oro,0xd76578,0x6496ba]
  bloque(0x285950,0,-.43,0,16,.6,8)
  bloque(0x388984,0,-.12,0,16,.24,7.8)
  for(let i=1;i<90;i++) bloque(0x79b4a3,7.6*Math.sin(i*11),0,1.53*Math.sin(i*47),.12+(i%4)*.06,.01,.025)

  function arbol(x,z,h){
    bloque(0x66472a,x,.74,z,.13,.92,.13)
    bloque(0x5c7842,x,h,z,.95,1.5,.95,0,copa)
    bloque(0x96ae59,x-.14,h+.25,z,.82,1.06,.78,0,copa)
    bloque(0x8e9357,x,.36,z,.96,.14,.8,0,copa)
  }
  for(const lado of [-1,1]){
    bloque(0xad8265,0,.06,lado*2.89,16,.44,2.22)
    bloque(0xe2d4aa,0,.285,lado*2.89,16,.09,2.22)
    for(let i=0;i<32;i++) bloque(hueso,i*.5-7.75,.35,lado*1.83,.47,.12,.19)
    for(let i=0;i<11;i++){
      const x=(i-5)*1.43
      const color=colores[(i+lado+1)%5]
      if(i%3===2){
        bloque(bosque,x-.57,.96,2*lado,.045,1.25,.045)
        bloque(hueso,x-.57,1.62,2*lado,.22,.29,.22)
        bloque(bosque,x-.57,1.8,2*lado,.29,.08,.29)
      }
      if(i===1 || i===3 || i===6 || i===9){
        const frente=lado*2.02
        bloque(bosque,x,.47,frente,.13,.3,.1)
        bloque(colores[(i+2)%5],x,.69,frente,.21,.29,.16)
        bloque(0x9f603f,x,.94,frente,.2,.25,.2,0,copa)
        bloque(hueso,x,1.015,frente,.35,.045,.34)
        bloque(oro,x,1.04,frente,.19,.1,.19)
      }
      if(i%4===0 || i===10){arbol(x,3.21*lado,1.25+i%3*.19);continue}
      if((i+lado+1)%4===2){
        const h=1.1+i%3*.28
        bloque(i%2?hueso:0xe8aa78,x,.33+h/2,3.15*lado,1.3,h,1.36)
        bloque(barro,x,.35+h,3.15*lado,1.43,.15,1.47)
        for(const j of [-1,0,1]) bloque(bosque,x+j*.42,.86,2.46*lado,.24,j===0?1.08:.43,.06)
        bloque(hueso,x,h+.24,3.15*lado,1.47,.1,1.51)
      } else {
        bloque(0xb28154,x,.58,2.64*lado,1.18,.5,.65)
        for(const j of [-1,1]) bloque(0x583b30,x+j*.52,1,2.78*lado,.056,1.32,.056)
        for(let j=-3;j<=3;j++){
          bloque(j%2?color:hueso,x+j*.184,1.55,2.76*lado,.184,.09,1.23,-.25*lado)
          bloque(j%2?color:hueso,x+j*.184,1.33,2.17*lado,.184,.2,.08)
          bloque(colores[(j+5+i)%5],x+j*.148,.86,2.4*lado,.19,.19,.2,0,copa)
        }
      }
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
    const conjunto = new T.InstancedMesh(forma,new T.MeshStandardMaterial({flatShading:true}),lista.length)
    lista.forEach(([matriz,color],i)=>{ conjunto.setMatrixAt(i,matriz); conjunto.setColorAt(i,color) })
    conjunto.castShadow=conjunto.receiveShadow=true
    scene.add(conjunto)
  }
  const ondas = new T.Group()
  const tinta = new T.MeshBasicMaterial({color:0xffe5a5,transparent:true,opacity:.85})
  for(const radio of [.25,.72,1.4,2.3]){
    const onda = new T.Mesh(new T.RingGeometry(radio,radio+.032,96),tinta)
    onda.rotation.x=-Math.PI/2
    ondas.add(onda)
  }
  ondas.position.set(0,.45,0)
  scene.add(ondas)
  let giro=.33, zoom=1, version=0
  function dibujar(){
    const w=marco.clientWidth, h=marco.clientHeight
    if(!w||!h)return
    const mitad=Math.max(4.95,9.5*h/w)/zoom
    camara.top=mitad
    camara.bottom=-mitad
    camara.right=mitad*w/h
    camara.left=-camara.right
    camara.position.set(Math.sin(giro)*16,11,Math.cos(giro)*16)
    camara.lookAt(0,.62,0)
    camara.updateProjectionMatrix()
    renderer.render(scene,camara)
    const p=ondas.position.clone().project(camara)
    const pin=marco.querySelector('a')
    pin.style.left=Math.max(24,Math.min(w-24,(1+p.x)*w/2))+'px'
    pin.style.top=Math.max(52,Math.min(h-12,(1-p.y)*h/2))+'px'
  }
  canvas.hidden=false
  controles.hidden=false
  canvas.addEventListener('webglcontextlost',()=>{ canvas.hidden=true; controles.hidden=true })
  canvas.addEventListener('webglcontextrestored',()=>{
    canvas.hidden=false
    controles.hidden=false
    dibujar()
  })
  new ResizeObserver(()=>{
    renderer.setSize(marco.clientWidth,marco.clientHeight,false)
    dibujar()
  }).observe(marco)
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
    const actual=punto?.version||0
    if(version===actual)return
    version=actual
    const [x,z]=barcos[muelle] || [0,0]
    ondas.position.set(x,.45,z)
    tinta.color.set(version?0xb4ffb3:0xffe5a5)
    dibujar()
  }
}
