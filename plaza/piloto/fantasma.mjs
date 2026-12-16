export const CLAVE='plaza.fantasma.v1'

const stock=p=>p?.estado==='Disponible'?1:0
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))

const idValido=id=>Number.isSafeInteger(id)&&id>=0

function referencia(filas){
  if(!Array.isArray(filas)) return null
  const valores=new Map()
  for(const fila of filas){
    if(!idValido(fila?.id)||(fila.stock!==0&&fila.stock!==1)) continue
    if(valores.has(fila.id)&&valores.get(fila.id)!==fila.stock) return null
    valores.set(fila.id,fila.stock)
  }
  if(filas.length&&!valores.size) return null
  return Array.from(valores,([id,stock])=>({id,stock}))
}

export function guardar(almacen,piezas){
  const foto=referencia(piezas.map(p=>({id:p?.id,stock:stock(p)})))
  if(!foto) throw Error('Referencia de inventario inválida.')
  almacen.setItem(CLAVE,JSON.stringify(foto))
  return foto
}

export function leer(almacen){
  if(!almacen) return null
  let crudo
  try{crudo=almacen.getItem(CLAVE)}catch{return null}
  if(crudo==null||crudo==='') return null
  let data
  try{data=JSON.parse(crudo)}catch{return null}
  return referencia(data)
}

export function borrar(almacen){
  almacen.removeItem(CLAVE)
}

export function comparar(antes,piezas){
  const prev=new Map((antes??[]).map(p=>[p.id,p.stock]))
  const vistos=new Set()
  const filas=[]
  const agotadas=[]
  const restauradas=[]
  for(const p of piezas||[]){
    vistos.add(p.id)
    const ahora=stock(p)
    const habia=prev.has(p.id)?prev.get(p.id):null
    const fila={id:p.id,nombre:p.nombre,antes:habia,ahora}
    filas.push(fila)
    if(habia===1&&ahora===0) agotadas.push(fila)
    if(habia===0&&ahora===1) restauradas.push(fila)
  }
  const ausentes=[]
  for(const [id,antesStock] of prev){
    if(!vistos.has(id)) ausentes.push({id,antes:antesStock,ahora:0})
  }
  return {filas,agotadas,restauradas,ausentes}
}

function marca(f){
  if(f.antes===1&&f.ahora===0) return 'Agotada'
  if(f.antes===0&&f.ahora===1) return 'Restaurada'
  if(f.antes==null) return 'Nueva'
  return 'Igual'
}

export function vista(antes,piezas){
  const guardarBtn='<button type="button" data-fantasma="guardar">Guardar referencia</button>'
  if(!antes){
    return `<section class="fantasma" aria-label="Inventario fantasma"><h2>Inventario fantasma</h2><p>Guarda en este dispositivo las existencias de prueba para comparar cambios.</p>${guardarBtn}</section>`
  }
  const {filas,agotadas,restauradas,ausentes}=comparar(antes,piezas)
  const filasHtml=filas.map(f=>`<li>${esc(f.nombre)}: antes ${f.antes??'sin dato'}, ahora ${f.ahora}. ${marca(f)}</li>`).join('')
  const ausHtml=ausentes.map(f=>`<li>Pieza ${f.id}: antes ${f.antes}, ahora 0. Ausente</li>`).join('')
  return `<section class="fantasma" aria-label="Inventario fantasma"><h2>Inventario fantasma</h2><p>${agotadas.length} agotadas, ${ausentes.length} ausentes, ${restauradas.length} restauradas.</p><ul>${filasHtml}${ausHtml}</ul>${guardarBtn}<button type="button" class="sec" data-fantasma="borrar">Borrar referencia</button></section>`
}
