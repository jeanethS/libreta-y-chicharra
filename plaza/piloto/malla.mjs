// OBJ en metros, Y vertical. Solo geometría local, sin cargar referencias externas.
export function leerOBJ(texto){
  const puntos=[], caras=[]
  const invalido=()=>{throw Error('Revisa que el OBJ tenga vértices y caras triangulares válidas en metros.')}
  for(const fila of texto.matchAll(/[^\r\n]+/g)){
    const linea=fila[0].split('#',1)[0].trim()
    if(!/^[vf]\s/.test(linea)) continue
    if(linea.length>512) invalido()
    const [tipo,...campos]=linea.split(/\s+/)
    if(tipo==='v'){
      const xyz=campos.slice(0,3).map(Number)
      if(xyz.length!==3 || xyz.some(x=>!Number.isFinite(x)||Math.abs(x)>10000)) invalido()
      puntos.push(...xyz)
    }else{
      const ids=campos.map(x=>Number(x.split('/',1)[0])-1)
      if(ids.length!==3||new Set(ids).size!==3||ids.some(i=>!Number.isInteger(i)||i<0||i>=puntos.length/3)) invalido()
      caras.push(...ids)
    }
    if(puntos.length>660000||caras.length>1200000) throw Error('Acerca la captura al puesto. La malla supera el límite de la demo.')
  }
  if(!caras.length) invalido()
  return {puntos,caras}
}

// Se exportan números validados. Ningún nombre o comentario del archivo pasa al módulo.
export function codigo({puntos,caras}){
  return `// Metros, eje Y vertical. Pasa el espacio de nombres de Three.js a crearPuesto.
export function crearPuesto(THREE, color = 0xd8ac64) {
  const vertices = ${JSON.stringify(puntos)}
  const triangulos = ${JSON.stringify(caras)}
  const geometria = new THREE.BufferGeometry()
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometria.setIndex(triangulos)
  geometria.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({color, side: THREE.DoubleSide})
  return new THREE.Mesh(geometria, material)
}
`
}
