import {leer, confirmar, liberar, saldo} from './fila.mjs'

const el = id => document.getElementById(id)
let lote

function agregar(padre, etiqueta, texto) {
  const nodo = document.createElement(etiqueta)
  nodo.textContent = texto
  padre.append(nodo)
  return nodo
}

function mostrar(mensaje = '') {
  el('aviso').textContent = mensaje
  el('saldo').textContent = saldo(lote) + ' / 3'
  el('orden').checked = false
  el('texto').disabled = el('importar').disabled = lote.eventos.length > 0
  el('entrada').hidden = lote.eventos.length > 0
  el('cantidad').textContent = lote.respuestas.length + ' respuestas fuera de la fila'
  el('ecos').replaceChildren()
  for (const texto of lote.respuestas) {
    const item = agregar(el('ecos'), 'li', texto)
    if (lote.dudas.includes(texto)) agregar(item, 'small', 'Revisa el significado con la dueña.').className = 'duda'
  }
  el('fila').replaceChildren()
  const version = lote.eventos.length
  for (const [i, pedido] of lote.fila.entries()) {
    const item = agregar(el('fila'), 'li', '')
    agregar(item, 'strong', (i+1) + '. ' + pedido.alias)
    agregar(item, 'small', pedido.texto)
    const acciones = agregar(item, 'div', '')
    acciones.className = 'acciones'
    if (version === 0) {
      const tipo = agregar(acciones, 'select', '')
      tipo.setAttribute('aria-label', 'Decisión para ' + pedido.alias)
      for (const [valor, texto] of [['revisar','Revisar'],['pedido','Pide un par'],['omitir','Omitir']])
        tipo.add(new Option(texto, valor, false, valor === pedido.estado))
      tipo.onchange = () => {
        pedido.estado = tipo.value
        el('orden').checked = false
        actualizar()
      }
      for (const paso of [-1, 1]) {
        const boton = agregar(acciones, 'button', paso < 0 ? '↑' : '↓')
        boton.setAttribute('aria-label', (paso < 0 ? 'Subir a ' : 'Bajar a ') + pedido.alias)
        boton.disabled = !lote.fila[i + paso]
        boton.onclick = () => {
          lote.fila.splice(i, 1)
          lote.fila.splice(i + paso, 0, pedido)
          mostrar('Orden actualizado. Verifica la fila.')
          el('fila').children[i + paso].querySelector('select').focus()
        }
      }
    } else {
      const nombres = {apartado:'Apartado', pedido:'En espera', liberado:'Liberado', omitir:'Omitido'}
      agregar(acciones, 'span', nombres[pedido.estado])
      if (pedido.estado === 'apartado') {
        const boton = agregar(acciones, 'button', 'Liberar')
        boton.setAttribute('aria-label', 'Liberar apartado de ' + pedido.alias)
        boton.onclick = () => {
          if (confirm('¿Liberar el par de ' + pedido.alias + '?')) {
            liberar(lote, pedido.alias, version)
            mostrar('Par liberado. Confirma de nuevo para pasar al siguiente turno.')
          }
        }
      }
    }
  }
  el('eventos').replaceChildren()
  if (!version) agregar(el('eventos'), 'li', 'Sin cambios de inventario.')
  for (const e of lote.eventos)
    agregar(el('eventos'), 'li', `v${e.version} · Línea ${e.linea} · ${e.alias} · ${e.estado} · Saldo ${e.saldo}`)
  actualizar()
}

function actualizar() {
  const pendientes = lote.fila.filter(p => p.estado === 'revisar').length
  const pedidos = lote.fila.filter(p => p.estado === 'pedido').length
  const pares = Math.min(saldo(lote), pedidos)
  el('resumen').textContent = `${pedidos} solicitudes · ${pendientes} por revisar`
  el('respuestas').open = lote.dudas.length > 0
  el('confirmar').disabled = !el('orden').checked || pendientes > 0 || !pares
  el('confirmar').textContent = pendientes ? 'Revisa la fila antes de confirmar' : pares ? `Confirmar ${pares} de ${pedidos} solicitudes` : 'Sin apartados pendientes'
}

function cargar() {
  try {
    lote = leer(el('texto').value)
    el('entrada').open = false
    mostrar()
  } catch (error) {
    el('aviso').textContent = error.message
  }
}
el('texto').oninput = () => {
  el('orden').checked = false
  el('orden').disabled = el('confirmar').disabled = true
  el('aviso').textContent = 'Prepara el nuevo borrador antes de confirmar.'
}
el('importar').onclick = () => {
  cargar()
  el('orden').disabled = el('entrada').open
}
el('orden').onchange = actualizar
el('confirmar').onclick = () => {
  lote.dudas = []
  confirmar(lote, lote.eventos.length)
  mostrar('Apartados simulados. La confirmación privada sigue pendiente.')
  el('registro').open = true
}
el('reinicio').onclick = () => {
  if (confirm('¿Borrar el ensayo y volver al ejemplo?')) {
    el('texto').value = el('texto').defaultValue
    el('orden').disabled = false
    cargar()
  }
}
cargar()
