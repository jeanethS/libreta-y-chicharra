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
