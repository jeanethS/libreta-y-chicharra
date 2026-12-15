import { imagen, posicion, webp } from './visual.mjs'
import { sugerir, categoriaPorNombre, contarCorrecciones } from './sugerencias.mjs'
import { detectar } from './escaner.mjs'

const CATEGORIAS = [['otra','Otra'],['collar','Collar'],['aretes','Aretes'],['anillo','Anillo']]
const CAMPOS = [
  ['nombre','Nombre y variante','input',{type:'text',required:true,maxLength:60}],
  ['categoria','Categoría','select',{}],
  ['descripcion','Descripción opcional','input',{type:'text',maxLength:120}],
  ['precio','Precio en MXN','input',{type:'number',required:true,min:.01,max:999999.99,step:.01}],
  ['cantidad','Unidades','input',{type:'number',required:true,min:1,max:100,step:1}],
]
const mxn = new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'})
const nodo = (tag,props={},...hijos) => { const n = Object.assign(document.createElement(tag),props); n.append(...hijos); return n }

export function abrirEscaner(p,publicar) {
  const limite = Math.min(20,50-p.piezas.length)
  const items = []
  let base, datos, sel = -1, token = 0, ocupado = false
  const archivo = nodo('input',{type:'file',accept:'image/jpeg,image/png,image/webp',disabled:limite<1})
  const vista = nodo('canvas',{hidden:true,tabIndex:0,role:'img',ariaLabel:'Foto con piezas marcadas'})
  vista.style.cssText = 'max-width:100%;height:auto'
  const salida = nodo('output',{textContent:limite<1?'Este puesto ya tiene 50 piezas.':''})
  const lista = nodo('div')
  const agregarBtn = nodo('button',{type:'button',name:'agregar',textContent:'Agregar pieza',disabled:true})
  const form = nodo('form',{},lista,agregarBtn,nodo('button',{textContent:'Revisar piezas'}))
  const cambios = nodo('p')
  const resumen = nodo('ol')
  const confirmo = nodo('input',{type:'checkbox',name:'confirmo'})
  const guardar = nodo('button',{type:'button',name:'publicar',disabled:true,textContent:publicar?'Publicar lote':'Probar sin guardar'})
  const panel = nodo('section',{hidden:true},nodo('h3',{textContent:'Revisión final'}),resumen,cambios,nodo('label',{},confirmo,' Revisé nombres, precios y unidades'),guardar)
  const dialogo = nodo('dialog',{className:'lote',onclose:()=>{ token++; dialogo.remove() }},
    nodo('h2',{id:'lote-titulo',textContent:'Escanear lote'}),
    nodo('p',{textContent:'Elige una foto sin personas ni datos privados. Separa las piezas sobre fondo liso. Toca la foto para agregar o usa las flechas con la foto enfocada.'}),
    nodo('p',{textContent:publicar?'Al publicar se agregan las piezas y se reemplaza la foto pública con todas sus marcas.':'Prueba local. La foto se queda en tu celular.'}),
    nodo('label',{},'Foto del puesto ',archivo),vista,salida,form,panel,
    nodo('button',{type:'button',textContent:'Cerrar',onclick:()=>dialogo.close()}))
  dialogo.setAttribute('aria-labelledby','lote-titulo')
  const ctx = vista.getContext('2d')

  function dibujar() {
    ctx.drawImage(base,0,0)
    ctx.font = 'bold '+Math.ceil(vista.width/25)+'px sans-serif'
    ctx.lineWidth = Math.max(2,vista.width/180)
    items.forEach(({marca:[x,y]},i)=>{
      const args = ['•'+(i+1),x*vista.width/10000,y*vista.height/10000]
      ctx.fillStyle = i===sel ? '#fff' : '#ffea56'
      ctx.strokeText(...args)
      ctx.fillText(...args)
    })
  }
  let mover = false
  const fila = (it,i) => nodo('fieldset',{},
    nodo('legend',{textContent:'Pieza '+(i+1)+' · Sugerencia '+it.sugerido.origen+' de confianza '+it.sugerido.confianza}),
    ...CAMPOS.map(([k,texto,tag,props])=>{
      const c = nodo(tag,{...props,name:k,oninput:()=>{
        it[k]=c.value
        it.editados.add(k)
        etiqueta.firstChild.textContent = texto+' '
        panel.hidden=true
        if (k==='nombre' && !it.editados.has('categoria')) {
          it.categoria = categoriaPorNombre(it.nombre) || it.sugerido.categoria
          c.closest('fieldset').querySelector('select').value = it.categoria
        }
      }})
      if (tag==='select') c.append(...CATEGORIAS.map(([v,t])=>new Option(t,v)))
      c.value = it[k]
      const sugerido = k in it.sugerido && !it.editados.has(k) && it[k]
      const etiqueta = nodo('label',{},texto+(sugerido?' (sugerencia) ':' '),c)
      return etiqueta
    }),
    nodo('button',{type:'button',textContent:'Mover marca '+(i+1),onclick:()=>{
      sel=i; mover=true; dibujar(); vista.focus(); vista.scrollIntoView({block:'center'})
      salida.textContent='Toca la nueva posición de la marca '+(i+1)+' o usa las flechas.'
    }}),
    nodo('button',{type:'button',textContent:'Quitar pieza '+(i+1),onclick:()=>{ items.splice(i,1); sel=-1; render() }}))
  function render() {
    mover=false
    lista.replaceChildren(...items.map(fila))
    panel.hidden = true
    if (base) dibujar()
  }
  function agregar(m) {
    if (!Array.isArray(m) || m.length!==2 || !m.every(v=>Number.isInteger(v) && v>=0 && v<=10000)) return 'Marca fuera de la foto.'
    if (items.length>=limite) return 'Máximo '+limite+' piezas por lote.'
    if (items.some(i=>Math.hypot(i.marca[0]-m[0],i.marca[1]-m[1])<300)) return 'Ya hay una marca ahí. Muévela con las flechas.'
    const sugerido = sugerir(datos,m)
    items.push({...sugerido,sugerido,editados:new Set(),precio:'',cantidad:'1',marca:m})
    sel = items.length-1
    return ''
  }
  const manual = m => {
    const error = agregar(m)
    render()
    salida.textContent = error || 'Pieza '+items.length+' agregada. Revisa el nombre y escribe el precio.'
    if (!error) lista.querySelector('fieldset:last-child input').focus()
  }

  archivo.onchange = async () => {
    const mio = ++token
    items.length = 0; sel = -1; base = datos = null
    vista.hidden = true; agregarBtn.disabled = true
    render()
    if (!archivo.files[0]) return salida.textContent = ''
    salida.textContent = 'Leyendo foto…'
    try {
      const c = await imagen(archivo.files[0])
      if (mio!==token) return
      vista.width = c.width; vista.height = c.height
      ctx.drawImage(c,0,0)
      datos = ctx.getImageData(0,0,c.width,c.height)
      base = c; vista.hidden = false; agregarBtn.disabled = false
      const errores = new Set(detectar(datos).map(agregar).filter(Boolean))
      render()
      salida.textContent = (items.length ? items.length+' piezas propuestas. Corrige o quita lo que no sea.' : 'No encontré piezas. Márcalas tocando la foto.') + ' ' + [...errores].join(' ')
    } catch (err) { if (mio===token) salida.textContent = err.message }
  }
  function actualizarMarca(marca) {
    const it = items[sel]
    it.marca = marca
    it.sugerido = sugerir(datos,marca)
    for (const k of ['nombre','categoria','descripcion'])
      if (!it.editados.has(k)) it[k] = it.sugerido[k]
    if (it.editados.has('nombre') && !it.editados.has('categoria'))
      it.categoria = categoriaPorNombre(it.nombre) || it.sugerido.categoria
    render()
  }
  vista.onclick = e => {
    const xy=posicion(e,vista.getBoundingClientRect())
    if (!mover) return manual(xy)
    actualizarMarca(xy)
    salida.textContent='Marca '+(sel+1)+' actualizada.'
  }
  vista.onkeydown = e => {
    const d = {ArrowLeft:[-200,0],ArrowRight:[200,0],ArrowUp:[0,-200],ArrowDown:[0,200]}[e.key]
    if (!d || !items[sel]) return
    e.preventDefault()
    actualizarMarca(items[sel].marca.map((v,k)=>Math.min(10000,Math.max(0,v+d[k]))))
  }
  agregarBtn.onclick = () => manual([5000,5000])
  form.onsubmit = e => {
    e.preventDefault()
    if (!items.length) return salida.textContent = 'Agrega al menos una pieza.'
    if (items.some(i=>!i.nombre.trim())) return salida.textContent = 'Cada pieza necesita un nombre.'
    resumen.replaceChildren(...items.map((it,i)=>nodo('li',{textContent:(i+1)+'. '+it.nombre.trim()+' · '+it.categoria+' · '+(it.descripcion.trim()?it.descripcion.trim()+' · ':'')+mxn.format(Number(it.precio))+' · '+it.cantidad+' u.'})))
    const cuenta = contarCorrecciones(items)
    cambios.textContent = `Cambios en ${cuenta.sugeridas} piezas · Nombres ${cuenta.nombre} · Categorías ${cuenta.categoria} · Descripciones ${cuenta.descripcion}`
    confirmo.checked = false
    guardar.disabled = true
    panel.hidden = false
    salida.textContent = 'Revisa el resumen y confirma.'
    confirmo.focus()
  }
  confirmo.onchange = () => { guardar.disabled = !confirmo.checked || ocupado }
  guardar.onclick = async () => {
    if (ocupado || panel.hidden || !confirmo.checked) return
    form.inert = vista.inert = ocupado = archivo.disabled = guardar.disabled = true
    try {
      if (!publicar) {
        salida.textContent = 'Demo · '+items.length+' piezas revisadas. No se guardó nada.'
        salida.scrollIntoView({block:'center'})
        return
      }
      const lote = items.map(it=>({nombre:it.nombre.trim(),categoria:it.categoria,
        ...(it.descripcion.trim() && {descripcion:it.descripcion.trim()}),
        precio:Math.round(Number(it.precio)*100),cantidad:Number(it.cantidad),marca:it.marca}))
      if (await publicar({foto:webp(base),items:lote})) return dialogo.close()
      salida.textContent = 'Verifica el inventario antes de volver a publicar.'
    } catch (err) { salida.textContent = err.message }
    finally { form.inert = vista.inert = ocupado = false; archivo.disabled = false; guardar.disabled = !confirmo.checked }
  }
  document.body.append(dialogo)
  dialogo.showModal()
  archivo.focus()
}
