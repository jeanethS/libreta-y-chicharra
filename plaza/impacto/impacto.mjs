export const MIN_MUESTRAS = 5
export const tareas = {alta:'Alta de catálogo', fila:'Armado de fila', bolsa:'Cierre de bolsa'}

function entero(n, campo, minimo = 0) {
  if (!Number.isSafeInteger(n) || n < minimo || n > 1_000_000) throw Error('Revisa '+campo+'.')
  return n
}

export function validarMedicion({tarea, metodo, lote, segundos, mensajes, ventas, verificada}) {
  if (typeof tarea !== 'string' || !Object.hasOwn(tareas,tarea)) throw Error('Revisa la tarea.')
  if (!['manual','plaza'].includes(metodo)) throw Error('Revisa el método.')
  entero(lote,'lote',1)
  entero(segundos,'segundos',1)
  entero(mensajes,'mensajes')
  entero(ventas,'ventas')
  if (ventas && verificada !== true) throw Error('Confirma que verificaste las ventas recuperadas.')
  return {tarea, metodo, lote, segundos, mensajes, ventas, ...ventas && {verificada:true}}
}

export function leerFila(raw) {
  if (raw === null) return null
  let fila
  try { fila = JSON.parse(raw) } catch { throw Error('Fila inválida.') }
  if (!fila || typeof fila !== 'object' || Array.isArray(fila)) throw Error('Fila inválida.')
  const campos = ['segundos','apartados','liberaciones']
  if (Object.keys(fila).some(k=>!campos.includes(k))) throw Error('Fila con campos desconocidos.')
  for (const k of campos) entero(fila[k], k)
  return fila
}

export function cargarMediciones(raw) {
  let lista
  try { lista = JSON.parse(raw) } catch { return [] }
  if (!Array.isArray(lista)) return []
  return lista.flatMap(m => {
    try { return [validarMedicion(m)] } catch { return [] }
  })
}

function mediana(lista) {
  if (!lista.length) return null
  lista.sort((a,b)=>a-b)
  return (lista[Math.floor(lista.length/2)]+lista[Math.floor((lista.length-1)/2)])/2
}

function totales(datos) {
  return {n:datos.length, segundos:mediana(datos.map(d=>d.segundos)),
    mensajes:mediana(datos.map(d=>d.mensajes)), ventas:datos.reduce((s,d)=>s+d.ventas,0)}
}

export function resumir(datos) {
  const grupos = new Map()
  for (const d of datos) {
    const clave = d.tarea + '-' + d.lote
    if (!grupos.has(clave)) grupos.set(clave, {tarea:d.tarea,lote:d.lote,manual:[],plaza:[]})
    grupos.get(clave)[d.metodo].push(d)
  }
  return [...grupos.values()].map(g=>{
    const manual = totales(g.manual), plaza = totales(g.plaza)
    const suficiente = Math.min(manual.n,plaza.n)>=MIN_MUESTRAS
    return {...g,manual,plaza,suficiente,diferencia:suficiente ? plaza.segundos-manual.segundos : null}
  })
}
