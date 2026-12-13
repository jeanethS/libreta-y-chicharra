// Tarjeta de lealtad por puesto. Todo el dinero va en centavos enteros.
export const CONJUNTO = 2000, CUPON = 1500, SELLOS_POR_CUPON = 5;

const centavos = (n) => { if (!Number.isSafeInteger(n) || n < 0) throw new Error('Monto inválido'); return n; };
const reservado = (t, b) => t.cupones.find((c) => c.estado === 'reservado' && c.bolsa === b.id);
const registrar = (t, op, mov) => { t.movimientos.push(mov); t.ops.set(op, mov); return mov; };

export const nuevaTarjeta = (puesto) => ({ puesto, sellos: 0, cupones: [], movimientos: [], ops: new Map() });
export const nuevaBolsa = (id, puesto) => ({ id, puesto, version: 0, estado: 'abierta', piezas: [], oferta: null });

export function ponerPiezas(b, piezas) {
  if (b.estado !== 'abierta') throw new Error('La bolsa ya no está abierta');
  if (new Set(piezas.map(p => p.ref)).size !== piezas.length) throw new Error('Pieza repetida');
  for (const p of piezas) {
    centavos(p.centavos);
    if (p.puesto !== b.puesto) throw new Error('Solo se combinan piezas del mismo puesto');
  }
  b.piezas = piezas.map(p => ({ ...p }));
  b.version++;
  return b;
}

export function cotizar(t, b) {
  if (t.puesto !== b.puesto) throw new Error('La tarjeta es de otro puesto');
  const subtotal = b.piezas.reduce((s, p) => centavos(s + centavos(p.centavos)), 0);
  const categorias = new Set(b.piezas.map((p) => p.categoria));
  const libre = t.cupones.find((c) => c.estado === 'libre');
  const opciones = [];
  // El conjunto va primero: en empate gana y la compradora conserva su cupón.
  if (categorias.has('collar') && categorias.has('aretes')) opciones.push({ regla: 'conjunto', descuento: Math.min(CONJUNTO, subtotal), cupon: null });
  if (libre && subtotal > 0) opciones.push({ regla: 'cupon', descuento: Math.min(libre.centavos, subtotal), cupon: libre.id });
  const mejor = opciones.reduce((a, o) => (o.descuento > a.descuento ? o : a), { regla: 'ninguna', descuento: 0, cupon: null });
  return { bolsa: b.id, version: b.version, subtotal, opciones, ...mejor, total: subtotal - mejor.descuento };
}

function anterior(t, b, op, tipo) {
  if (t.puesto !== b.puesto || (b.tarjeta && b.tarjeta !== t)) throw new Error('Tarjeta de otro puesto o clienta');
  const mov = t.ops.get(op);
  if (mov && (mov.tipo !== tipo || mov.bolsa !== b.id)) throw new Error('Conflicto de operación');
  return mov;
}

export function confirmar(t, b, vista, op) {
  const repetida = anterior(t, b, op, 'confirmar');
  if (repetida) return repetida;
  if (b.estado !== 'abierta') throw new Error('La bolsa ya no está abierta');
  if (!b.piezas.length) throw new Error('Bolsa vacía');
  const q = cotizar(t, b);
  if (vista.bolsa !== q.bolsa || vista.version !== q.version || vista.total !== q.total || vista.cupon !== q.cupon) {
    throw new Error('La oferta cambió, vuelve a revisar el precio');
  }
  if (q.cupon) Object.assign(t.cupones.find((c) => c.id === q.cupon), { estado: 'reservado', bolsa: b.id });
  b.tarjeta = t;
  b.estado = 'confirmada';
  b.oferta = q;
  return registrar(t, op, { tipo: 'confirmar', bolsa: b.id, total: q.total });
}

export function completar(t, b, op) {
  const repetida = anterior(t, b, op, 'sello');
  if (repetida) return repetida;
  const previo = t.movimientos.find((m) => m.tipo === 'sello' && m.bolsa === b.id);
  if (previo) return previo;
  if (b.estado !== 'confirmada') throw new Error('Primero confirma la oferta');
  const c = reservado(t, b);
  if (c) c.estado = 'usado';
  b.estado = 'completada';
  t.sellos++;
  const vigentes = t.cupones.filter((x) => x.estado !== 'anulado').length;
  if (Math.floor(t.sellos / SELLOS_POR_CUPON) > vigentes) t.cupones.push({ id: `${t.puesto}-cupon-${t.cupones.length + 1}`, centavos: CUPON, estado: 'libre' });
  return registrar(t, op, { tipo: 'sello', bolsa: b.id });
}

export function cancelar(t, b, op) {
  const repetida = anterior(t, b, op, 'cancelar');
  if (repetida) return repetida;
  if (b.estado !== 'confirmada') throw new Error('Solo se cancela una oferta confirmada');
  const c = reservado(t, b);
  if (c) { c.estado = 'libre'; delete c.bolsa; }
  b.estado = 'cancelada';
  return registrar(t, op, { tipo: 'cancelar', bolsa: b.id });
}

// Corrige con un movimiento compensatorio. Un cupón usado se queda usado.
export function revertir(t, b, op) {
  const repetida = anterior(t, b, op, 'reversion');
  if (repetida) return repetida;
  if (b.estado !== 'completada') throw new Error('Solo se revierte una compra completada');
  b.estado = 'revertida';
  t.sellos--;
  const vigentes = t.cupones.filter((c) => c.estado !== 'anulado');
  const libre = vigentes.findLast((c) => c.estado === 'libre');
  if (libre && vigentes.length > Math.floor(t.sellos / SELLOS_POR_CUPON)) libre.estado = 'anulado';
  return registrar(t, op, { tipo: 'reversion', bolsa: b.id });
}

export const puedeCambiarBolsa = b => ['completada', 'cancelada', 'revertida'].includes(b.estado);
