import {leer, leerCaptura, textoDetectado, confirmar, liberar, saldo} from './fila.mjs'

const el = id => document.getElementById(id)
const rapido = new URLSearchParams(location.search).get('ejemplo') === 'rapido'
const ejemploRapido = 'Luna: Yo\nSol: Yo\nNube: Mío\nFlor: Yo'
let lote, inicio

if (rapido) {
  document.body.classList.add('rapida')
  document.querySelector('h1').textContent = 'Prueba la fila'
  document.querySelector('h1 + p').textContent = 'Ensayo local · Sin cuenta, mensajes ni pagos.'
  el('texto').value = ejemploRapido
  el('guia').hidden = el('avanzado').hidden = false
  el('revision').textContent = 'Revisé estos turnos del ejemplo.'
  el('borrador').append(el('impacto'))
}

function guardarImpacto() {
  const segundos = Math.ceil((performance.now() - inicio) / 1000)
  const liberaciones = lote.eventos.filter(e => e.estado === 'liberado').length
  const apartados = lote.eventos.length - liberaciones
  try {
    sessionStorage.setItem('plaza.impacto.v1', JSON.stringify({segundos, apartados, liberaciones}))
  } catch {
    el('aviso').textContent += ' No se pudieron guardar los totales en esta pestaña.'
  }
}
el('impacto').querySelector('a').onclick = () => {
  if (inicio !== null) guardarImpacto()
  inicio = null
}

function agregar(padre, etiqueta, texto) {
  const nodo = document.createElement(etiqueta)
  nodo.textContent = texto
  padre.append(nodo)
  return nodo
}

function mostrar(mensaje = '') {
  el('aviso').textContent = mensaje
  el('codigo').textContent = 'Foto ' + (lote.fila[0].pieza || 'A1')
  el('captura').hidden = lote.eventos.length > 0
  el('libres').value=saldo(lote)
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
    agregar(item, 'small', pedido.pieza ? `Línea ${pedido.linea} · ${pedido.pieza} · ${pedido.texto}` : pedido.texto)
    const acciones = agregar(item, 'div', '')
    acciones.className = 'acciones'
    if (version === 0 && !rapido) {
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
      const nombres = {apartado:'Apartado', pedido:version ? 'En espera' : 'Pide un par', liberado:'Liberado', omitir:'Omitido'}
      agregar(acciones, 'span', nombres[pedido.estado]).className = version && pedido.estado === 'pedido' ? 'espera' : ''
      if (pedido.estado === 'apartado') {
        const boton = agregar(acciones, 'button', 'Liberar')
        boton.setAttribute('aria-label', 'Liberar apartado de ' + pedido.alias)
        boton.onclick = () => {
          if (confirm('¿Liberar el par de ' + pedido.alias + '?')) {
            liberar(lote, pedido.alias, version)
            mostrar(rapido ? '' : 'Par liberado. Confirma de nuevo para pasar al siguiente turno.')
            if (!rapido) el('impacto').hidden = inicio === null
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
  if (!pendientes && pares === 1)
    el('confirmar').textContent = rapido ? `Confirmar el turno de ${lote.fila.find(p => p.estado === 'pedido').alias}` : 'Confirmar 1 solicitud'
  if (rapido) {
    el('orden').closest('label').hidden = el('confirmar').hidden = !pares
    el('resumen').textContent = `${pedidos} ${pedidos === 1 ? 'solicitud pendiente' : 'solicitudes pendientes'}`
    guiar()
  }
}

function guiar() {
  const flor = lote.fila.find(p => p.alias === 'Flor')
  let paso, tarea, instruccion
  if (!lote.eventos.length) {
    [paso, tarea, instruccion] = ['Paso 1 de 3', 'Tres pares, cuatro pedidos', 'Revisa los turnos y confirma los primeros tres. Flor quedará en espera.']
  } else if (flor.estado === 'pedido' && saldo(lote) === 0) {
    [paso, tarea, instruccion] = ['Paso 2 de 3', 'Flor está en espera', 'Imagina que Luna cancela. Pulsa «Liberar» junto a Luna y acepta la cancelación.']
  } else if (lote.fila.some(p => p.estado === 'pedido')) {
    [paso, tarea, instruccion] = ['Paso 3 de 3', 'Hay un par libre', 'Revisa el siguiente turno y confirma de nuevo para pasarle el par a Flor.']
  } else if (flor.estado === 'apartado') {
    [paso, tarea, instruccion] = ['Ensayo completo', 'Flor ya tiene su apartado', 'El par liberado llegó al siguiente turno. Puedes ver el tiempo y las acciones de este ensayo.']
  } else {
    [paso, tarea, instruccion] = ['Ensayo completo', 'No quedan turnos en espera', 'Puedes revisar el historial, ver el impacto o reiniciar el ejemplo.']
  }
  el('impacto').hidden = inicio === null || lote.fila.some(p => p.estado === 'pedido')
  el('paso').textContent = paso
  el('tarea').textContent = tarea
  el('instruccion').textContent = instruccion
}

const foto = el('foto'), previa = el('previa'), extraido = el('extraido')

function descartar() {
  if (previa.hasAttribute('src')) URL.revokeObjectURL(previa.src)
  previa.removeAttribute('src')
  previa.hidden = true
  foto.value = extraido.value = el('lectura').textContent = ''
  extraido.disabled = el('preparar').disabled = false
}

function editar(captura) {
  el('orden').checked = false
  el('confirmar').disabled = true
  el('borrador').hidden = true
  el('entrada').hidden = captura
  el('captura').hidden = !captura
  el('aviso').textContent = 'Prepara el nuevo borrador antes de confirmar.'
}

foto.onchange = async () => {
  const archivo = foto.files[0]
  if (!archivo) return
  editar(true)
  descartar()
  if (!['image/jpeg','image/png','image/webp'].includes(archivo.type)) {
    el('lectura').textContent = 'Elige un archivo JPG, PNG o WebP.'
    return
  }
  const url = URL.createObjectURL(archivo)
  previa.src = url
  extraido.disabled = el('preparar').disabled = true
  el('lectura').textContent = 'Leyendo la captura…'
  try {
    await previa.decode()
    if (previa.src !== url) return
    previa.hidden = false
    if (window.TextDetector) {
      const bloques = await new TextDetector().detect(previa)
      if (previa.src === url) extraido.value = textoDetectado(bloques)
    }
  } catch {
    if (previa.src === url && previa.hidden) {
      descartar()
      el('lectura').textContent = 'No se pudo abrir la imagen. Prueba otra o pega el texto.'
    }
  } finally {
    if (previa.src === url) {
      extraido.disabled = el('preparar').disabled = false
      el('lectura').textContent = extraido.value ? 'Comprueba el orden y corrige el texto.'
        : 'Sin lectura automática. Copia el texto desde Fotos o transcribe la captura.'
    }
  }
}

function cerrarCaptura() {
  descartar()
  el('captura').open = el('entrada').hidden = el('borrador').hidden = false
}
extraido.oninput = el('pieza').oninput = () => editar(true)
el('cancelar').onclick = () => {
  cerrarCaptura()
  el('aviso').textContent = 'Captura descartada.'
}

function cargar(captura = false) {
  try {
    lote = captura ? leerCaptura(extraido.value, el('pieza').value.trim().toUpperCase()) : leer(el('texto').value)
    inicio = performance.now()
    cerrarCaptura()
    el('entrada').open = false
    mostrar()
  } catch (error) {
    el('aviso').textContent = error.message
  }
}
el('texto').oninput = () => editar(false)
el('importar').onclick = () => cargar()
el('preparar').onclick = () => cargar(true)
window.addEventListener('pagehide', descartar)
el('orden').onchange = actualizar
el('confirmar').onclick = () => {
  lote.dudas = []
  confirmar(lote, lote.eventos.length)
  mostrar(rapido ? '' : 'Apartados simulados. La confirmación privada sigue pendiente.')
  if (!rapido) el('impacto').hidden = inicio === null
  el('registro').open = !rapido
}
el('reinicio').onclick = () => {
  if (confirm('¿Borrar el ensayo y volver al ejemplo?')) {
    try { sessionStorage.removeItem('plaza.impacto.v1') } catch {}
    el('impacto').hidden = true
    el('pieza').value = 'A1'
    el('texto').value = rapido ? ejemploRapido : el('texto').defaultValue
    cargar()
  }
}
cargar()
