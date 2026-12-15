import { abrirEscaner } from './editor-lote.mjs'

export async function probarSugerencias() {
  const afirmar = (ok,msg)=>{ if (!ok) throw Error(msg) }
  const foto = Object.assign(document.createElement('canvas'),{width:200,height:200})
  const ctx = foto.getContext('2d')
  ctx.fillStyle = 'white'; ctx.fillRect(0,0,200,200)
  ctx.strokeStyle = 'blue'; ctx.lineWidth = 4; ctx.strokeRect(20,20,30,30)
  ctx.fillStyle = 'red'; ctx.fillRect(150,150,20,20)
  const archivo = new DataTransfer()
  archivo.items.add(new File([await new Promise(r=>foto.toBlob(r))],'foto.png',{type:'image/png'}))
  let lote
  abrirEscaner({piezas:[]},async datos=>{ lote=datos.items; return false })
  const dialogo = document.querySelector('dialog.lote')
  const buscar = selector=>dialogo.querySelector(selector)
  const editar = (campo,valor)=>{
    campo.value = valor
    campo.dispatchEvent(new Event('input'))
  }
  try {
    const input = buscar('input[type=file]')
    input.files = archivo.files
    await input.onchange()
    afirmar(buscar('[name=nombre]').value==='Anillo tono azul','Nombre incorrecto')
    afirmar(buscar('[name=descripcion]').maxLength===120,'Sin límite')
    editar(buscar('[name=nombre]'),'Aretes')
    afirmar(buscar('select').value==='aretes','Sin pista del nombre')
    editar(buscar('select'),'otra')
    editar(buscar('[name=nombre]'),'Aretes azules')
    editar(buscar('[name=descripcion]'),'   ')
    buscar('fieldset button').click()
    buscar('canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
    afirmar(buscar('select').value==='otra','Se perdió la categoría manual')
    for (const precio of dialogo.querySelectorAll('[name=precio]')) editar(precio,'12')
    buscar('form').requestSubmit()
    afirmar(buscar('section p').textContent.includes('Descripciones 1'),'Conteo incorrecto')
    buscar('[name=publicar]').click()
    afirmar(!lote,'Falta confirmar')
    buscar('[name=confirmo]').click()
    buscar('[name=publicar]').click()
    afirmar(!('descripcion' in lote[0]) && lote[1].descripcion.includes('rojo'),'Descripción incorrecta')
  } finally { dialogo.remove() }
}
