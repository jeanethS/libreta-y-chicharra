export const MIN_MUESTRAS = 5
export const tareas = {alta:'Alta de catálogo', fila:'Armado de fila', bolsa:'Cierre de bolsa'}

function entero(n, campo, minimo = 0) {
  if (!Number.isSafeInteger(n) || n < minimo || n > 1_000_000) throw Error('Revisa '+campo+'.')
  return n
}

export function validarMedicion({tarea, metodo, lote, segundos, mensajes, ventas, verificada, errores}) {
  if (typeof tarea !== 'string' || !Object.hasOwn(tareas,tarea)) throw Error('Revisa la tarea.')
  if (!['manual','plaza'].includes(metodo)) throw Error('Revisa el método.')
  entero(lote,'lote',1)
  entero(segundos,'segundos',1)
  entero(mensajes,'mensajes')
  if (errores !== undefined) entero(errores,'errores')
  entero(ventas,'ventas')
  if (ventas && verificada !== true) throw Error('Confirma que verificaste las ventas recuperadas.')
  return {tarea, metodo, lote, segundos, mensajes, ventas, ...(errores !== undefined && {errores}), ...ventas && {verificada:true}}
}

export function leerFila(raw) {
  if (raw === null) return null
  let fila
  try { fila = JSON.parse(raw) } catch { throw Error('Fila inválida.') }
  if (!fila || typeof fila !== 'object' || Array.isArray(fila)) throw Error('Fila inválida.')
  const campos = ['segundos','apartados','liberaciones']
  if (Object.keys(fila).some(k=>!campos.includes(k))) throw Error('Fila con campos desconocidos.')
  for (const k of campos) entero(fila[k], k)
  if (fila.liberaciones > fila.apartados) throw Error('Revisa las liberaciones.')
  return fila
}

export function resumenFila({apartados, liberaciones}) {
  const activos = apartados - liberaciones
  return [
    apartados + (apartados === 1 ? ' confirmación' : ' confirmaciones'),
    liberaciones + (liberaciones === 1 ? ' cancelación' : ' cancelaciones'),
    activos + (activos === 1 ? ' apartado activo' : ' apartados activos'),
  ].join(' · ')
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
  const errores = datos.filter(d=>d.errores !== undefined).map(d=>d.errores)
  const ultima = datos.at(-1)
  return {n:datos.length, ultima, errores: errores.length >= MIN_MUESTRAS ? mediana(errores) : null,
    nErrores:errores.length, segundos:mediana(datos.map(d=>d.segundos)),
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

export function siguienteMetodo(datos, tarea, lote) {
  const g = resumir(datos).find(g=>g.tarea===tarea && g.lote===lote)
  if (!g) return 'manual'
  const {manual,plaza} = g
  if (manual.n !== plaza.n) return manual.n < plaza.n ? 'manual' : 'plaza'
  return manual.n % 2 ? 'plaza' : 'manual'
}

export function informe(g) {
  const titulo = tareas[g.tarea]+' · '+g.lote+(g.lote===1?' pieza':' piezas')
  const encabezado = g.suficiente ? 'Medianas' : 'Última ronda'
  const valores = d => {
    if (!d.n) return ['0 de '+MIN_MUESTRAS,'—','—','—','—']
    const m = g.suficiente ? d : d.ultima
    let errores = m.errores ?? 'Sin registro'
    if (g.suficiente && d.nErrores && d.nErrores < d.n) {
      errores = (m.errores ?? 'Faltan datos')+' ('+d.nErrores+' de '+d.n+')'
    }
    return [d.n<MIN_MUESTRAS ? d.n+' de '+MIN_MUESTRAS : d.n, m.segundos+' s',m.mensajes,errores,d.ventas]
  }
  const manual = valores(g.manual), plaza = valores(g.plaza)
  const filas = ['Rondas','Tiempo','Mensajes','Errores','Ventas recuperadas (total)'].map((k,i)=>[k,manual[i],plaza[i]])
  const balance = !g.suficiente ? 'Para comparar medianas necesitas '+MIN_MUESTRAS+' rondas por método.'
    : g.diferencia === 0 ? 'Ambos métodos tomaron el mismo tiempo.'
    : 'Con Chicharra tardaste '+Math.abs(g.diferencia)+' s '+(g.diferencia>0?'más.':'menos.')
  return {titulo, encabezado, filas, balance}
}

export function resumenAnonimo(datos) {
  const bloques = resumir(datos.map(validarMedicion)).map(g=>{
    const {titulo,encabezado,filas,balance} = informe(g)
    return [titulo,encabezado+' | A mano | Chicharra',...filas.map(f=>f.join(' | ')),balance].join('\n')
  })
  return ['Chicharra · Mediciones locales declaradas por quien hizo la prueba.',...bloques].join('\n\n')
}
