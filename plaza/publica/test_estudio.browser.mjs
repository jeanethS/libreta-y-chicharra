export function probarTienda() {
  const $ = s => document.querySelector(s)
  const tocar = s => $(s).click()
  if (document.querySelectorAll('.card').length !== 12) throw Error('Faltan piezas')
  const aviso = $('header + .ensayo')
  if (!aviso || aviso.getBoundingClientRect().bottom > innerHeight || !aviso.textContent.includes('sin cobros'))
    throw Error('No se distingue el catálogo de prueba al entrar')
  const chip = [...document.querySelectorAll('nav button')].find(b => b.dataset.cat !== 'Todo')
  const enChip = Number(chip.querySelector('small')?.textContent)
  chip.click()
  if (document.querySelectorAll('.card').length !== enChip || !$('#status [data-do=limpiar]'))
    throw Error('El filtro no cuenta sus piezas o no se puede quitar')
  tocar('#status [data-do=limpiar]')
  if (document.querySelectorAll('.card').length !== 12) throw Error('Quitar filtros no regresa todo')
  const categorias = $('nav[aria-label="Categorías"]')
  const visible = () => {
    const activa = categorias.querySelector('[aria-pressed=true]').getBoundingClientRect()
    const margen = categorias.getBoundingClientRect()
    return activa.left >= margen.left - 1 && activa.right <= margen.right + 1
  }
  categorias.scrollLeft = categorias.scrollWidth
  categorias.lastElementChild.click()
  tocar('#status [data-do=limpiar]')
  if (!visible()) throw Error('Todo queda fuera de la pantalla al quitar filtros')
  tocar('.control [data-do=buscar]')
  const select = $('#cat')
  if (innerWidth <= 690 && $('#stage a').offsetHeight < 44) throw Error('Buscar por foto no alcanza 44 px')
  select.selectedIndex = select.options.length - 1
  tocar('#ver')
  if (!visible()) throw Error('La categoría elegida en Filtros queda oculta')
  tocar('#status [data-do=limpiar]')
  for (const a of document.querySelectorAll('.enlaces a, footer a'))
    if (innerWidth <= 690 && a.offsetHeight < 44) throw Error('Enlace difícil de tocar en la tienda')
  const collar = [...document.querySelectorAll('.card')].find(b => b.textContent.includes('Collar de luna'))
  if (collar.querySelector('[data-sumar]')) throw Error('La tarjeta ofrece una pieza vendida')
  collar.querySelector('[data-id]').click()
  if ($('#stage [data-sumar]') || !$('#stage').textContent.includes('Vendida')) throw Error('La tienda ofrece una pieza vendida')
  tocar('.bar [data-do=cerrar]')
  tocar('.card [data-sumar]')
  if ($('.count').textContent !== '1' || !$('.entry')) throw Error('La tarjeta no añade a la bolsa')
  tocar('[data-quitar]')
  tocar('.bar [data-do=cerrar]')
  tocar('.card [data-id]')
  tocar('#stage [data-sumar]')
  if (!document.querySelector('.entry')) throw Error('Falta la pieza de la bolsa')
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && document.getAnimations().length)
    throw Error('Hay movimiento en modo reducido')
  tocar('.slide')
  if (!$('#stage .firma') || !$('#stage h2').textContent.includes('Revisa'))
    throw Error('Falta el sello de revisión')
  tocar('.bar [data-do=bolsa]')
  tocar('[data-quitar]')
  if ($('.count').textContent !== '0' || $('.slide')) throw Error('No se vació la bolsa')
  tocar('.bar [data-do=cerrar]')
}

export async function composicionTienda(){
  const marco=document.createElement('iframe')
  marco.style.cssText='position:fixed;left:0;top:0;width:1280px;height:800px;border:0;opacity:0;pointer-events:none'
  document.body.append(marco)
  try{
    await new Promise(resolve=>{marco.onload=resolve;marco.src='/publica/estudio.html'})
    const d=marco.contentDocument
    const caja=s=>d.querySelector(s).getBoundingClientRect()
    const foto=caja('.lead')
    if(foto.x<550 || foto.right>1280 || caja('.copy').right>foto.x+1) throw Error('La pieza debe quedar junto al texto')
    if (!d.querySelector('.copy .comprar') || !d.querySelector('.copy [data-id]')) throw Error('Faltan acciones en portada')
    const giro=d.querySelector('.lead canvas')
    if (giro && !giro.hidden) {
      giro.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
      if (giro.getAttribute('aria-valuenow')!=='15') throw Error('No gira con teclado')
    }
    d.querySelector('.comprar').click()
    if (!d.querySelector('.entry')?.textContent.includes('Lámpara hongo')) throw Error('No añadió la lámpara')
    if(caja('nav[aria-label="Categorías"]').top<caja('.feature').bottom-1) throw Error('Las categorías deben seguir a la pieza')
    const fila=[...d.querySelectorAll('.grid .card')].map(e=>e.getBoundingClientRect().top)
    if(fila.filter(y=>Math.abs(y-fila[0])<2).length!==4) throw Error('Se esperan cuatro piezas por fila')
  }finally{marco.remove()}
}
