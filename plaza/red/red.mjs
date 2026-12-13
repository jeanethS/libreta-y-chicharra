const TAMANOS = ['chica', 'mediana', 'grande'];
const FAROS = [['Sol', '☀'], ['Luna', '☾'], ['Flor', '✿'], ['Estrella', '★'], ['Rombo', '◆'], ['Ola', '≈']];
const min = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

export const inicial = () => ({ fase: 'abierta', asignada: null, revocadas: [] });

export function compatible(sol, oferta) {
  const horas = [oferta.hora, sol.ventana.de, sol.ventana.a, sol.entrega];
  if (!horas.every(h => /^([01]\d|2[0-3]):[0-5]\d$/.test(h))) return { ok: false, motivo: 'Revisar horario' };
  const t = min(oferta.hora);
  if (t >= min(sol.entrega)) return { ok: false, motivo: 'No llega a la entrega' };
  if (t < min(sol.ventana.de) || t > min(sol.ventana.a)) return { ok: false, motivo: 'Fuera de la ventana' };
  if (TAMANOS.indexOf(oferta.capacidad) < TAMANOS.indexOf(sol.tamano)) return { ok: false, motivo: 'No le cabe la bolsa' };
  return { ok: true, motivo: '' };
}

export function aceptar(e, sol, oferta) {
  if (e.fase !== 'abierta') throw new Error('La solicitud ya está cubierta');
  if (!sol.entrega) throw new Error('Falta la hora de entrega');
  if (e.revocadas.includes(oferta.id)) throw new Error('Esta oferta fue revocada');
  if (!compatible(sol, oferta).ok) throw new Error('Oferta fuera de la ventana o sin capacidad');
  return { ...e, fase: 'cubierta', asignada: oferta.id };
}

export function revocar(e) {
  if (e.fase !== 'cubierta') throw new Error('Solo se revoca una asignación antes de recoger');
  return { fase: 'abierta', asignada: null, revocadas: [...e.revocadas, e.asignada] };
}

export function recoger(e) {
  if (e.fase !== 'cubierta') throw new Error('No hay recolectora asignada');
  return { ...e, fase: 'recogida' };
}

export function etiqueta(e, sol, oferta) {
  if (e.asignada === oferta.id) return e.fase === 'recogida' ? 'Recogida' : 'Elegida';
  if (e.revocadas.includes(oferta.id)) return 'Revocada';
  if (e.fase !== 'abierta') return 'Cubierto';
  const c = compatible(sol, oferta);
  return c.ok ? 'Disponible' : c.motivo;
}

// Ilustrativo: ayuda a reconocerse en el punto. La custodia la decide la dueña, nunca el faro.
export function faro(e, sol) {
  if (e.fase !== 'cubierta') return null;
  const n = [...sol.id + e.asignada].reduce((s, c) => s + c.charCodeAt(0), 0) % FAROS.length;
  const [palabra, simbolo] = FAROS[n];
  return { palabra, simbolo, vence: sol.ventana.a, autoriza: false };
}
