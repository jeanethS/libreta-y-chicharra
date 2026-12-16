const principales=[
  ['Plaza','/','M3 10 12 3l9 7v11h-7v-7h-4v7H3Z'],
  ['Tienda','/publica/estudio.html','M3 10l2-7h14l2 7q-2 5-6 0-3 5-6 0-4 5-6 0M5 13v8h14v-8'],
  ['Puestos','/publica/','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['Radar','/entregas/','M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0']
]
const grupos=[
  ['Mi plaza',['Mi bolsita','/bolsita/'],['Apartados','/fila/'],['Lealtad','/tarjetas/'],['Recolectoras','/red/']],
  ['Herramientas',['Mapa 3D','/#mapa'],['Buscar por foto','/publica/?buscar=foto'],['Lona inteligente','/piloto/lona.html'],['Impacto','/impacto/']],
  ['Mi puesto',['Panel de venta','/piloto/panel.html'],['Apartados del puesto','/piloto/panel.html#apartados'],['Inventario','/piloto/panel.html#inventario'],['Escaneo LiDAR','/piloto/lidar.html']],
  ['Recorridos',['Demo del catálogo','/demo/#demo'],['Video de compra','/bolsita.mp4']]
]
const icono=trazo=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${trazo}"/></svg>`
const ruta=location.pathname.replace(/\/index\.html$/,'/')
function enlace([texto,url,trazo]){
  const actual=ruta===url?' aria-current="page"':''
  return `<a href="${url}"${actual}>${trazo?icono(trazo):''}${texto}</a>`
}
const menu=document.createElement('div')
menu.id='atajos'
menu.popover='auto'
menu.setAttribute('role','navigation')
menu.setAttribute('aria-label','Más secciones')
menu.innerHTML=grupos.map(([titulo,...items])=>
  `<div><strong>${titulo}</strong>${items.map(enlace).join('')}</div>`).join('')
menu.onclick=evento=>{if(evento.target.closest('a')) menu.hidePopover()}
document.body.append(menu)
const barra=document.createElement('div')
barra.id='barra'
barra.setAttribute('role','navigation')
barra.setAttribute('aria-label','Secciones')
barra.innerHTML=principales.map(enlace).join('')+
  `<button popovertarget="atajos">${icono('M4 6h16M4 12h16M4 18h16')}Más</button>`
if(menu.querySelector('[aria-current]')) barra.lastChild.className='activo'
const cabecera=document.querySelector('body>header')
cabecera.querySelector('.logo,.marca').after(barra)
