function mismoTenant(puesto, otro) {
  const a = puesto?.tenant ?? null
  const b = otro?.tenant ?? null
  if (a === null && b === null) return true
  return a !== null && a === b
}

function piezaDe(puesto, pedido) {
  const id = pedido.pieza
  const anidadas = Array.isArray(puesto.piezas) ? puesto.piezas : []
  return anidadas.find(x => x && x.id === id && mismoTenant(puesto, x))
}

export function proyectar(datos) {
  const puestos = Array.isArray(datos?.puestos) ? datos.puestos : []
  const pedidos = Array.isArray(datos?.pedidos) ? datos.pedidos : []
  const porTenant = new Map()
  for (const puesto of puestos) {
    if (!puesto || typeof puesto.id !== 'string') continue
    const tenant = puesto.tenant ?? null
    if (!porTenant.has(tenant)) porTenant.set(tenant, new Map())
    const porPuesto = porTenant.get(tenant)
    if (!porPuesto.has(puesto.id)) porPuesto.set(puesto.id, puesto)
  }
  const filas = []
  for (const pedido of pedidos) {
    if (!pedido || pedido.estado !== 'confirmado' || typeof pedido.puesto !== 'string') continue
    const puesto = porTenant.get(pedido.tenant ?? null)?.get(pedido.puesto)
    if (!puesto || !mismoTenant(puesto, pedido)) continue
    const pieza = piezaDe(puesto, pedido)
    if (!pieza) continue
    filas.push({ puesto, pieza, pedido })
  }
  return filas
}
