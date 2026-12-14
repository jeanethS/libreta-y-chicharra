const puestos = [
  { id: 'aurora', nombre: 'Aurora', punto: 'Mercado de Xochimilco', color: 'rosa',
    piezas: [
      { id: 'F1', nombre: 'Cuarzo morado', precio: 7500, foto: 'cuarzo-morado.webp', estado: 'Disponible', variante: 'Morado' },
      { id: 'F2', nombre: 'Collar de luna', precio: 8000, foto: 'collar-luna.webp', estado: 'Vendida', variante: 'Dorado' },
    ] },
  { id: 'sol', nombre: 'Casa Sol', punto: 'Jardín del Arte', color: 'sol',
    piezas: [
      { id: 'F1', nombre: 'Anillo de sol', precio: 3500, foto: 'anillo-sol.webp', estado: 'Disponible', variante: 'Dorado' },
      { id: 'F2', nombre: 'Cuarzo violeta', precio: 5500, foto: 'cuarzo-violeta.webp', estado: 'Apartada', variante: 'Violeta' },
    ] },
]

export function resolver(hash) {
  const ruta = /^#\/p\/([a-z]+)(?:\/(F\d+))?$/.exec(hash)
  if (!ruta) return null
  const puesto = puestos.find(p => p.id === ruta[1])
  if (!puesto) return null
  const pieza = puesto.piezas.find(p => p.id === ruta[2])
  return ruta[2] && !pieza ? null : { puesto, pieza }
}

export function estado(pieza, enLinea) {
  return !enLinea && pieza.estado === 'Disponible' ? 'Por confirmar' : pieza.estado
}

const fecha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Mexico_City' })
export function canal(pieza, hoy = new Date()) {
  if (pieza.estado !== 'Disponible') return null
  return fecha.format(hoy) > '2026-12-13' ? 'Mensaje privado' : 'Comentario en la foto'
}

export function filtrar(consulta, disponibles, enLinea) {
  const texto = consulta.trim().toLowerCase()
  return puestos.map(puesto => ({
    ...puesto,
    piezas: puesto.piezas.filter(pieza =>
      [puesto.nombre, pieza.nombre, pieza.variante, pieza.id].some(v => v.toLowerCase().includes(texto)) &&
      (!disponibles || estado(pieza, enLinea) === 'Disponible')),
  })).filter(puesto => puesto.piezas.length)
}
