export function leer(texto) {
  const fila = [], respuestas = [], dudas = []
  if (texto.length > 4000) throw Error('Usa hasta 4000 caracteres.')
  for (const [i, renglon] of texto.normalize().split(/\r?\n/).entries()) {
    if (!renglon.trim()) continue
    const partes = /^([\p{L}]{1,16}):\s*(.+)$/u.exec(renglon.trim())
    if (!partes) throw Error(`Revisa la línea ${i + 1}. Usa un alias de una palabra seguido de dos puntos y texto.`)
    const [, alias, mensaje] = partes
    const clave = alias.toLowerCase()
    if (clave === 'autora' || clave === 'respuesta') {
      respuestas.push(renglon)
      if (!/^(anotado|tuyo)\b/i.test(mensaje)) dudas.push(renglon)
      continue
    }
    const previa = fila.find(p => p.alias.toLowerCase() === clave)
    if (previa) {
      previa.texto += ' · ' + mensaje
      previa.estado = 'revisar'
    } else {
      const estado = /^(yo|m[ií]o)$/i.test(mensaje) ? 'pedido' : 'revisar'
      fila.push({alias, texto: mensaje, estado, linea: i + 1})
    }
  }
  if (!fila.length) throw Error('Agrega al menos un comentario de una compradora.')
  return {fila, respuestas, dudas, eventos: []}
}

export const saldo = lote => lote.eventos.at(-1)?.saldo ?? 3

function vigente(lote, version) {
  if (lote.eventos.length !== version) throw Error('La fila cambió. Revisa el orden.')
}

function registrar(lote, pedido, estado) {
  const disponibles = saldo(lote) + (estado === 'apartado' ? -1 : 1)
  pedido.estado = estado
  lote.eventos.push({alias: pedido.alias, linea: pedido.linea, estado,
    version: lote.eventos.length + 1, saldo: disponibles})
}

export function confirmar(lote, version) {
  vigente(lote, version)
  if (lote.fila.some(p => p.estado === 'revisar') || lote.dudas.length)
    throw Error('Falta revisar el hilo.')
  const nuevos = lote.fila.filter(p => p.estado === 'pedido').slice(0, saldo(lote))
  if (!nuevos.length) throw Error('Sin pedidos o unidades disponibles.')
  for (const pedido of nuevos) registrar(lote, pedido, 'apartado')
}

export function liberar(lote, alias, version) {
  vigente(lote, version)
  const pedido = lote.fila.find(p => p.alias === alias)
  if (pedido?.estado !== 'apartado') throw Error('No hay apartado activo.')
  registrar(lote, pedido, 'liberado')
}

export function textoDetectado(bloques) {
  return bloques.sort((a, b) => a.boundingBox.y - b.boundingBox.y || a.boundingBox.x - b.boundingBox.x)
    .map(b => b.rawValue).join('\n')
}

export function leerCaptura(texto, pieza) {
  if (!/^[A-Z]{1,3}\d{1,4}$/.test(pieza)) throw Error('Usa un código de pieza como A1.')
  if (texto.length > 4000) throw Error('Usa hasta 4000 caracteres.')
  const fila = [], respuestas = [], turnos = new Map()
  const comentarios = []
  let pendiente
  for (const [i, original] of texto.normalize().split(/\r?\n/).entries()) {
    const linea = original.trim()
    if (!linea || /^(?:(?:\d+\s*(?:min|h|s|d)|me gusta|responder)[ ·•]*)+$/i.test(linea)) continue
    if (/^\[?editad[oa]\]?$/i.test(linea) && comentarios.length && !pendiente) {
      comentarios.at(-1).mensaje += ' [editado]'
      continue
    }
    const partes = /^([^:]+):\s*(.+)$/.exec(linea)
    if (pendiente) {
      if (partes) throw Error('Revisa la línea ' + pendiente.linea + '. Falta el comentario.')
      comentarios.push({...pendiente, mensaje:linea})
      pendiente = null
    } else if (partes) {
      comentarios.push({nombre:partes[1], mensaje:partes[2], linea:i + 1})
    } else {
      pendiente = {nombre:linea, linea:i + 1}
    }
  }
  if (pendiente) throw Error('Falta el comentario de la línea ' + pendiente.linea + '.')
  for (const {nombre, mensaje, linea} of comentarios) {
    const clave = nombre.trim().toLowerCase()
    if (/^(autora?|respuesta)$/.test(clave)) {
      respuestas.push('Respuesta en línea ' + linea)
      continue
    }
    if (turnos.has(clave)) {
      turnos.get(clave).texto = 'Repetido'
      continue
    }
    const texto = /^yo$/i.test(mensaje) ? 'Yo' : /^m[ií]o$/i.test(mensaje) ? 'Mío'
      : /editad[oa]/i.test(mensaje) ? 'Editado' : 'Dudoso'
    const pedido = {alias:'Turno ' + (fila.length + 1), texto, pieza, linea, estado:'revisar'}
    fila.push(pedido)
    turnos.set(clave, pedido)
  }
  if (!fila.length) throw Error('Agrega al menos un comentario de una compradora.')
  return {fila, respuestas, dudas:[], eventos:[]}
}
