import {instalarVinculos} from './vinculo.mjs'
let quitarVinculos
import * as T from './three.module.js'
import {OrbitControls} from './orbita.mjs'
import {leerOBJ,codigo} from './malla.mjs'

const $=id=>document.getElementById(id)
const canvas=$('vista')
const escena=new T.Scene()
const camara=new T.PerspectiveCamera(42,1,.001,100)
const material=new T.MeshStandardMaterial({color:$('tono').value,side:T.DoubleSide,flatShading:true})
const modelo=new T.Mesh(new T.BufferGeometry(),material)
const luz=new T.DirectionalLight(0xffefcc,2.4)
luz.position.set(4,6,3)
escena.add(modelo,luz,new T.HemisphereLight(0xfff7eb,0x749d8b,1.8))
const rejilla=new T.GridHelper(6,30,0x69947f,0x275349)
escena.add(rejilla)
const orbita=new OrbitControls(camara,canvas)
let render, radio=1, revision=0, malla
function pintar(){render?.render(escena,camara)}
function centrar(){
  orbita.target.set(0,0,0)
  camara.position.set(.8,.7,1.3).normalize().multiplyScalar(1.1*radio/Math.sin(T.MathUtils.degToRad(21)*Math.min(1,camara.aspect)))
  orbita.update()
  pintar()
}
function mostrar(datos,ejemplo){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(datos.puntos,3))
  geo.setIndex(datos.caras)
  geo.computeBoundingSphere()
  const tam=geo.boundingSphere.radius
  if(tam<.001 || tam>100) { geo.dispose(); throw Error('Verifica la escala de la malla en metros.') }
  geo.computeBoundingBox()
  const medidas=geo.boundingBox.getSize(new T.Vector3()).toArray().map(n=>n.toFixed(2))
  quitarVinculos?.()
  modelo.geometry.dispose()
  modelo.geometry=geo
  modelo.position.copy(geo.boundingSphere.center).negate()
  radio=tam
  camara.near=radio/1000
  camara.far=radio*80
  camara.updateProjectionMatrix()
  orbita.minDistance=radio*.05
  orbita.maxDistance=radio*20
  rejilla.position.y=geo.boundingBox.min.y+modelo.position.y-.002
  rejilla.scale.setScalar(radio)
  malla=datos
  $('datos').textContent=medidas.join(' × ')+' m · X, Y, Z · '+datos.caras.length/3+' triángulos'
  $('origen').textContent=ejemplo?'Ejemplo sintético · Sin escaneo':'OBJ local · Origen sin verificar'
  $('estado').textContent=ejemplo?'Importa un escaneo para reemplazar esta mesa de ejemplo.':'Modelo cargado. Las medidas incluyen el entorno.'
  $('exportar').disabled=false
  centrar()
  if(render) quitarVinculos=instalarVinculos({canvas,camara,modelo,contenedor:$('vinculos'),THREE:T,pintar})
  else $('estado').textContent='Sin WebGL. Puedes descargar el modelo sin vista previa.'
}
function mesa(){
  const puntos=[],caras=[]
  for(const [x,y,z,w,h,d] of [[0,.8,0,1.8,.07,.86],...[-.8,.8].flatMap(x=>[-.35,.35].map(z=>[x,.39,z,.08,.78,.08])),
    [0,1.25,-.4,1.8,.9,.04],[0,1.72,0,1.96,.08,1],[-.9,1.26,.38,.04,.94,.04],[.9,1.26,.38,.04,.94,.04],
    [-.45,.88,0,.56,.09,.46],[.35,.96,-.1,.62,.25,.42],[.35,1.17,-.1,.34,.17,.24]]){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z)
    for(const i of g.index.array) caras.push(i+puntos.length/3)
    puntos.push(...g.attributes.position.array)
    g.dispose()
  }
  return {puntos,caras}
}
function iniciar(){
  render=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  render.setPixelRatio(Math.min(devicePixelRatio,2))
  new ResizeObserver(()=>{
    if(!canvas.clientWidth || !canvas.clientHeight) return
    render.setSize(canvas.clientWidth,canvas.clientHeight,false)
    camara.aspect=canvas.clientWidth/canvas.clientHeight
    camara.updateProjectionMatrix()
    centrar()
  }).observe(canvas)
  orbita.addEventListener('change',pintar)
  $('centro').onclick=centrar
  $('tono').oninput=()=>{material.color.set($('tono').value);pintar()}
  $('red').onchange=()=>{material.wireframe=$('red').checked;pintar()}
  canvas.onkeydown=e=>{
    const v=camara.position.clone().sub(orbita.target)
    const s=new T.Spherical().setFromVector3(v)
    switch(e.key){
      case 'ArrowLeft': s.theta-=.15;break
      case 'ArrowRight': s.theta+=.15;break
      case 'ArrowUp': s.phi-=.15;break
      case 'ArrowDown': s.phi+=.15;break
      case '+': s.radius*=.9;break
      case '-': s.radius*=1.1;break
      default:return
    }
    e.preventDefault()
    camara.position.setFromSpherical(s.makeSafe()).add(orbita.target)
    orbita.update()
  }
  mostrar(mesa(),true)
}
try{iniciar()}catch{
  $('estado').textContent='No se pudo activar WebGL. Puedes importar y exportar el OBJ sin vista previa.'
  $('origen').textContent='Vista 3D no disponible'
}
$('obj').onchange=async e=>{
  const archivo=e.target.files[0]
  if(!archivo)return
  const turno=++revision
  $('volver').hidden=true
  $('estado').textContent='Leyendo el OBJ en este dispositivo…'
  $('exportar').disabled=true
  try{
    if(!/\.obj$/i.test(archivo.name)||archivo.size>24*1024*1024)throw Error('Selecciona un OBJ de hasta 24 MB.')
    const texto=await archivo.text()
    if(turno===revision) mostrar(leerOBJ(texto),false)
  }catch(error){
    if(turno!==revision)return
    e.target.value=''
    $('volver').hidden=!malla
    $('estado').textContent='No se aplicó el archivo. '+error.message+(malla?' Se conserva el modelo anterior.':'')
  }
}
$('volver').onclick=()=>{
  $('volver').hidden=true
  $('exportar').disabled=false
  $('estado').textContent='Modelo anterior seleccionado. '+$('origen').textContent
}
$('exportar').onclick=()=>{
  const a=document.createElement('a')
  const fuente=codigo(malla).replace('0xd8ac64','0x'+material.color.getHexString())
  a.href=URL.createObjectURL(new Blob([fuente],{type:'text/javascript'}))
  a.download=$('origen').textContent.startsWith('Ejemplo')?'ejemplo.mjs':'puesto.mjs'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
