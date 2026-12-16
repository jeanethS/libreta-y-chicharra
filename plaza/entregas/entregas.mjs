import { aceptar, inicial, revocar } from '../red/red.mjs';
export const AVISO_MS = 90_000;
const CAMPOS = ['referencia', 'linea', 'direccion'];

const aMin = (h) => { const [hh, mm] = h.split(':').map(Number); return hh * 60 + mm; };
const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function coincidencia(a, b) {
  const inicio = Math.max(aMin(a.inicio), aMin(b.inicio));
  const fin = Math.min(aMin(a.fin), aMin(b.fin));
  return fin > inicio ? { inicio: aHora(inicio), fin: aHora(fin), minutos: fin - inicio } : null;
}

export function crearRadar(reloj = () => Date.now()) {
  let punto = null, avisos = [], siguiente = 1;
  const citas = [];
  let red = inicial();
  const vigente = () => punto && reloj() < punto.vence;

  function actualizar(p) {
    for (const c of CAMPOS) if (!String(p[c] ?? '').trim()) throw new Error(`Falta ${c}`);
    if (!(p.vence > reloj())) throw new Error('El vencimiento debe ser futuro');
    punto = { ...p, version: (punto?.version ?? 0) + 1, actualizado: reloj() };
    reiniciar();
  }

  function reiniciar() {
    red = inicial();
    avisos = [];
    for (const c of citas) c.estado = 'por reconfirmar';
  }

  return {
    publicar(datos) {
      if (vigente()) throw new Error('Ya publicaste tu punto: usa «Me moví»');
      actualizar(datos);
    },
    retirar() {
      punto = null;
      reiniciar();
    },
    llegada(minutos) {
      if (!vigente()) throw new Error('Activa el punto primero.');
      if (!Number.isInteger(minutos) || minutos < 1 || minutos > 120) throw new Error('Indica de 1 a 120 minutos.');
      this.avisar('Llego en ' + minutos + ' min');
    },
    asignar(turno, hora) {
      if (!vigente() || !turno) throw new Error('Activa un punto con horario en común.');
      const solicitud = {ventana:{de:turno.inicio, a:turno.fin}, entrega:turno.fin, tamano:'chica'};
      red = aceptar(red, solicitud, {id:hora, hora, capacidad:'chica'});
    },
    revocar() {
      red = revocar(red);
    },
    mover(cambios) {
      if (!vigente()) throw new Error('No hay punto vigente');
      const nuevo = { ...punto, ...cambios };
      if (![...CAMPOS, 'vence'].some((c) => nuevo[c] !== punto[c])) return;
      actualizar(nuevo);
    },
    agregarCita(nombre) {
      const cita = { id: siguiente++, nombre, estado: 'confirmada' };
      citas.push(cita);
      return cita;
    },
    reconfirmar(id) {
      const cita = citas.find((c) => c.id === id);
      if (cita) cita.estado = 'confirmada';
    },
    avisar(texto) {
      if (!String(texto ?? '').trim()) throw new Error('El aviso necesita texto');
      avisos.push({ texto: texto.trim(), vence: reloj() + AVISO_MS });
    },
    estado() {
      const ahora = reloj();
      if (punto && !vigente()) reiniciar();
      avisos = avisos.filter((a) => a.vence > ahora);
      return {
        recoleccion: red.asignada,
        punto: vigente() ? { ...punto } : null,
        vencido: Boolean(punto) && !vigente(),
        citas: citas.map((c) => ({ ...c })),
        avisos: avisos.map((a) => ({ texto: a.texto, restante: Math.ceil((a.vence - ahora) / 1000) })),
      };
    },
  };
}

export function rotulo({ punto, vencido, citas, recoleccion }) {
  if (!punto) return vencido ? 'Vencido' : 'Sin publicar'
  const confirmadas = citas.filter(c => c.estado === 'confirmada').length
  return confirmadas + '/' + citas.length + ' citas confirmadas' + (recoleccion ? ' · Turno ' + recoleccion : '')
}
