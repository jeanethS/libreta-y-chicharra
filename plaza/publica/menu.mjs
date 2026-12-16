const principales=[
  ['Plaza','/','M3 10 12 3l9 7v11h-7v-7h-4v7H3Z'],
  ['Tienda','/publica/estudio.html','M3 10l2-7h14l2 7q-2 5-6 0-3 5-6 0-4 5-6 0M5 13v8h14v-8'],
  ['Puestos','/publica/','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['Radar','/entregas/','M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0']
]
const bolsa='M4 8h16l1 13H3ZM8 10V7a4 4 0 0 1 8 0v3'
const foto='M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
const mapa='M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15'
const camion='M2 17V5h12v12H8m6-9h4l4 5v4h-2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
const grupos=[
  ['cliente','Comprar y explorar',['Mi bolsita','/bolsita/',bolsa,'Tus tarjetas y apartados'],
    ['Buscar por foto','/publica/?buscar=foto',foto,'Encuentra piezas parecidas'],
    ['Tarjeta de lealtad','/tarjetas/','M2 5h20v14H2Zm14 0v3m0 3v2m0 3v3','Prueba los sellos y cupones']],
  ['cliente','Entregas',['Radar de entregas','/entregas/',principales[3][2],'Coordina punto y horario'],
    ['Recolectoras','/red/',camion,'Busca quién recoja tu bolsa']],
  ['puesto','Gestión de venta',['Mi puesto','/#vender',principales[1][2],'Acceso de vendedora'],
    ['Panel de venta','/piloto/panel.html',principales[2][2],'Prueba con Casa Luna'],
    ['Inventario','/piloto/panel.html#inventario',bolsa,'Catálogo de prueba'],
    ['Apartados del puesto','/piloto/panel.html#apartados',bolsa,'Reservas de prueba'],
    ['Fila por foto','/fila/',foto,'Ordena los comentarios']],
  ['puesto','Espacio y tecnología',['Mapa 3D del puesto','/#mapa',mapa,'Gira la maqueta'],
    ['Lona inteligente','/piloto/lona.html',foto,'Compara dos fotos'],
    ['Escaneo LiDAR','/piloto/lidar.html',mapa,'Abre una malla OBJ'],
    ['Impacto y métricas','/impacto/','M2 18l7-7 4 4 9-10m-7 0h7v7','Revisa tus mediciones'],
    ['Recolectoras','/red/',camion,'Coordina una recolección']],
  ['ambos','Recorridos',['Demo del catálogo','/demo/#demo',principales[2][2],'Explora con datos de prueba'],
    ['Video de compra','/bolsita.mp4','M3 5h13v14H3Zm13 5 6-4v12l-6-4','Del comentario a la entrega']]
]
const icono=trazo=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${trazo}"/></svg>`
const ruta=location.pathname.replace(/\/index\.html$/,'/')
function enlace([texto,url,trazo,detalle]){
  const actual=ruta===url?' aria-current="page"':''
  return `<a href="${url}"${actual}>${trazo?icono(trazo):''}${detalle?'<span>'+texto+'<small>'+detalle+'</small></span>':texto}</a>`
}
const menu=document.createElement('div')
menu.id='atajos'
menu.popover='auto'
menu.setAttribute('role','navigation')
menu.setAttribute('aria-label','Más secciones')
menu.innerHTML=`<div class="vistas" role="group" aria-label="Vista del menú">
  <button data-vista="cliente">${icono(bolsa)}Cliente</button>
  <button data-vista="puesto">${icono(principales[1][2])}Puesto</button>
</div>`+grupos.map(([vista,titulo,...items])=>
  `<div data-grupo="${vista}"><strong>${titulo}</strong>${items.map(enlace).join('')}</div>`).join('')
function mostrar(vista){
  for(const boton of menu.querySelectorAll('button')) boton.setAttribute('aria-pressed',boton.dataset.vista===vista)
  for(const grupo of menu.querySelectorAll('[data-grupo]')) grupo.hidden=grupo.dataset.grupo!=='ambos' && grupo.dataset.grupo!==vista
  menu.scrollTop=0
}
menu.onbeforetoggle=evento=>{
  if(evento.newState!=='open') return
  const venta=document.querySelector('#panel #puesto') || menu.querySelector('[data-grupo="puesto"] [aria-current]') || location.hash==='#vender'
  mostrar(venta?'puesto':'cliente')
}
menu.onclick=evento=>{
  const boton=evento.target.closest('button')
  if(boton) mostrar(boton.dataset.vista)
  if(evento.target.closest('a')) menu.hidePopover()
}
document.body.append(menu)
const barra=document.createElement('div')
barra.id='barra'
barra.setAttribute('role','navigation')
barra.setAttribute('aria-label','Secciones')
barra.innerHTML=principales.map(enlace).join('')+
  `<button popovertarget="atajos">${icono('M4 6h16M4 12h16M4 18h16')}Más</button>`
if(!barra.querySelector('[aria-current]')) barra.lastChild.className='activo'
const cabecera=document.querySelector('body>header')
cabecera.querySelector('.logo,.marca').after(barra)
