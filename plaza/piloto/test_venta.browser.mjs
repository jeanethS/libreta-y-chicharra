const exigir = (ok, mensaje) => { if (!ok) throw Error(mensaje) }
const esperar = async condicion => {
  const fin = Date.now()+4000
  while (!condicion()) {
    if (Date.now()>fin) throw Error('No avanzó el alta de venta')
    await new Promise(r=>setTimeout(r,25))
  }
}

export async function probarVenta() {
  const enlace = document.querySelector('.portada a[href="/#vender"]')
  exigir(enlace, 'Falta la entrada a la beta desde la portada')
  enlace.click()
  await esperar(()=>document.querySelector('#vender button[data-registro]'))
  exigir(!document.querySelector('#puesto'), 'Una visita no puede abrir un puesto')
  exigir(location.hash==='#vender' && document.querySelector('#vender [data-entrar]'), 'Falta el acceso para cuentas existentes')
  const marco = document.createElement('iframe')
  marco.width = 320
  document.body.append(marco)
  const titular = 'a'.repeat(24), ajena = 'b'.repeat(24)
  const otra = {id:ajena,nombre:'Otro bazar',punto:'Centro',version:2,piezas:[],propio:false}
  const datos = {vende:false,puestos:[otra],pedidos:[]}
  const acciones = []
  let sinRed = true
  const simulada = async (_, opciones) => {
    if (sinRed) throw Error('Sin red')
    const d = JSON.parse(opciones.body)
    acciones.push(d.accion)
    if (d.accion==='puesto') datos.puestos.push({id:titular,propio:true,nombre:d.nombre,punto:d.punto,version:1,piezas:[]})
    if (d.accion==='pieza' && d.puesto===titular) {
      datos.puestos[1].piezas.push({id:'F1',nombre:d.nombre,precio:d.precio,disponibles:1})
      datos.puestos[1].version++
    }
    if (d.accion==='guardar_referencia' && d.puesto===titular) {
      datos.puestos[1].referencia={F1:1}
      datos.puestos[1].version++
    }
    return Response.json(datos)
  }
  try {
    const pagina = await (await fetch('/')).text()
    const cargar = async () => {
      await new Promise(resolve=>{
        marco.onload = resolve
        marco.srcdoc = pagina.replace('<script type="module" src="/piloto/app.mjs"></script>','')
      })
      const w = marco.contentWindow
      w.fetch = simulada
      w.location.hash='vender'
      const script = w.document.createElement('script')
      script.type='module'
      script.src='/piloto/app.mjs'
      const estado = w.document.querySelector('#estado')
      const inicio = estado.firstChild
      w.document.head.append(script)
      await esperar(()=>!inicio.isConnected)
      exigir(w.document.querySelector('#registro').hidden && !w.document.querySelector('#vender [data-entrar]'), 'Se perdió el acceso a la sesión')
      return selector=>w.document.querySelector(selector)
    }
    sessionStorage.setItem('sesion','sesion-ficticia')
    let $ = await cargar()
    exigir(!$('#panel form') && !$('#vender').hidden && $('#estado:not(:empty)'), 'La sesión debe seguir visible sin conexión')
    sinRed=false
    $ = await cargar()
    exigir($('#vender [data-solicitud]') && !$('#panel form'), 'Falta la solicitud privada sin acceso de venta')
    exigir(!$('#lista .puesto'), 'La vista de venta muestra puestos de otra persona')
    Object.defineProperty(marco.contentWindow.navigator, 'clipboard', {value:null})
    $('#vender [data-solicitud]').click()
    const salida = $('#vender output')
    exigir(salida.matches(':not(:empty)') && salida.getClientRects().length, 'Falta el mensaje si no se puede copiar')
    datos.vende=true
    $ = await cargar()
    exigir($('#puesto') && !$('#pieza'), 'El puesto se crea antes de publicar')
    $('#puesto [name=nombre]').value='Yayita'
    $('#puesto [name=punto]').value='Metro Chabacano, sábado'
    $('#puesto').requestSubmit()
    await esperar(()=>$('#pieza'))
    $('#pieza [name=nombre]').value='Aretes'
    $('#pieza [name=precio]').value='20'
    $('#pieza').requestSubmit()
    await esperar(()=>$('#vender [data-compartir]'))
    exigir($('#lista .puesto').id==='p-'+titular && !$('#p-'+ajena), 'El panel debe aislar la tienda propia')
    $('#vender [data-compartir]').click()
    exigir($('#compartir textarea').value.includes('/p/'+titular+'/'), 'El enlace debe abrir el puesto de la titular')
    $('#compartir').close()
    exigir($('#vender .notaVenta:not(:empty)').getClientRects().length, 'Falta el aviso visible de la beta')
    exigir($('#vender').scrollWidth<=$('#vender').clientWidth+1, 'La guía se desborda en celular')
    exigir($('[data-accion=guardar_referencia]'), 'Falta el control de existencias')
    $('#pieza [name=nombre]').value='Collar'
    $('[data-accion=guardar_referencia]').click()
    await esperar(()=>$('[data-accion=borrar_referencia]'))
    exigir($('#pieza [name=nombre]').value==='Collar', 'Se perdió la pieza en edición')
    datos.puestos[1].piezas[0].disponibles=0
    datos.pedidos = [{id:'P1',puesto:titular,pieza:'F1',estado:'solicitado'}]
    $ = await cargar()
    exigir($('#lista [data-diferencia]')?.textContent.includes('1 → 0'), 'Falta comparar existencias entre dispositivos')
    exigir($('[data-accion=borrar_referencia]'), 'Falta borrar la referencia')
    exigir($('#vender [data-apartados]') && $('[data-accion=confirmar]'), 'El apartado debe llegar al panel de la titular')
    exigir($('#vender .inventario')?.textContent.includes('1Apartados activos'), 'Falta el resumen de la titular')
    $('#vender [data-apartados]').click()
    exigir($('.apartados')===marco.contentDocument.activeElement, 'No se llegó a los apartados')
    marco.width=1240
    exigir(!$('#demo').getClientRects().length, 'La demo no debe aparecer en el panel de escritorio')
    exigir(acciones.join(',')==='ver,ver,puesto,pieza,guardar_referencia,ver','Acción inesperada durante el alta')
  } finally {
    sessionStorage.removeItem('sesion')
    marco.remove()
    location.hash=''
  }
}
