export function agrupar(filas) {
  const bolsas = new Map()
  for (const fila of filas) {
    const id = fila.bolsa || fila.id
    if (!bolsas.has(id)) bolsas.set(id,[])
    bolsas.get(id).push(fila)
  }
  return [...bolsas.values()].reverse()
}

export function tarjeta(t) {
  const progreso=t.sellos%5
  const puntos=Array.from({length:5},(_,i)=>i<progreso?'✳':'○').join(' ')
  const fecha=seg=>new Date(seg*1000).toLocaleDateString('es-MX',{timeZone:'America/Mexico_City'})
  return `<div class="sellos"><small>MI TARJETA · ${t.id.slice(-6)}</small>
    <div aria-hidden="true">${puntos}</div>
    <b>${t.sellos} sellos · ${5-progreso} para el siguiente cupón</b>
    <p>Cupones de $15 · ${t.libres} disponibles · ${t.reservados} reservados</p>
    <details><summary>Movimientos recientes</summary>
    ${t.movimientos.map(m=>`<p>${fecha(m.fecha)} · +1 sello ${m.canje?'· Canje de $15':''} · ${m.folio}</p>`).join('') || 'Aún sin entregas.'}
    </details></div>`
}

export function beneficios(p,pedidos,boton) {
  const activa=p.cupo!==undefined
  const aviso='Cada 5 bolsas validadas recibes $15 para otra compra, sin vencimiento. Collar + aretes ahorran $20. Anillos con 10 % de 16 a 17 h CDMX. Aplica el mayor ahorro sin acumular.'
  const publicar=p.propio ? boton('programa',activa?'Ampliar cupo':'Activar beneficios') : ''
  if (!activa) return p.propio?`<details><summary>Lealtad y promociones</summary><p>${aviso}</p>${publicar}</details>`:''
  return `<div class="beneficios"><small>BENEFICIOS DEL PUESTO</small>
    <p>${aviso}</p><b>${p.restantes} de ${p.cupo} promociones disponibles para conjuntos y anillos.</b>
    ${publicar}
    ${p.tarjeta ? tarjeta(p.tarjeta) : !p.propio && pedidos.length ? boton('tarjeta','Activar mi tarjeta'):''}
    </div>`
}

export function resumen(oferta,precio) {
  if (!oferta) return ''
  const reglas={normal:'Sin descuento',conjunto:'Arma tu conjunto',horario:'Hora de anillos',cupon:'Cupón de lealtad'}
  return `<p>${reglas[oferta.regla]} · ${precio.format(oferta.subtotal/100)}
    − ${precio.format(oferta.descuento/100)}<br><strong>Total ${precio.format(oferta.total/100)} MXN</strong></p>`
}
