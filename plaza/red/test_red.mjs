import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compatible, aceptar, revocar, recoger, etiqueta, faro, inicial } from './red.mjs';

const sol = { id: 's1', tamano: 'mediana', ventana: { de: '12:00', a: '13:00' }, entrega: '15:00' };
const of = (id, hora, capacidad = 'mediana') => ({ id, hora, capacidad });

test('ventana de 12:00 a 13:00 admite 12:30 y bordes, descarta 13:15 y 11:59', () => {
  assert.equal(compatible(sol, of('a', '12:30')).ok, true);
  assert.equal(compatible(sol, of('a', '12:00')).ok, true);
  assert.equal(compatible(sol, of('a', '13:00')).ok, true);
  assert.equal(compatible(sol, of('a', '13:15')).ok, false);
  assert.equal(compatible(sol, of('a', '11:59')).ok, false);
});

test('capacidad menor al tamaño no es compatible', () => {
  assert.equal(compatible(sol, of('a', '12:30', 'chica')).ok, false);
  assert.equal(compatible(sol, of('a', '12:30', 'grande')).ok, true);
});

test('sin hora de entrega no se asigna', () => {
  assert.throws(() => aceptar(inicial(), { ...sol, entrega: '' }, of('a', '12:30')), /entrega/);
});

test('no acepta oferta incompatible', () => {
  assert.throws(() => aceptar(inicial(), sol, of('a', '13:15')), /ventana/);
});

test('doble selección: la segunda falla y las demás ven Cubierto', () => {
  const a = of('a', '12:30'), b = of('b', '12:45');
  const e = aceptar(inicial(), sol, a);
  assert.throws(() => aceptar(e, sol, b), /cubierta/);
  assert.throws(() => aceptar(e, sol, a), /cubierta/);
  assert.equal(etiqueta(e, sol, a), 'Elegida');
  assert.equal(etiqueta(e, sol, b), 'Cubierto');
});

test('revocar antes de recoger reabre y bloquea a la revocada', () => {
  const a = of('a', '12:30'), b = of('b', '12:45');
  const e = revocar(aceptar(inicial(), sol, a));
  assert.equal(e.fase, 'abierta');
  assert.equal(e.asignada, null);
  assert.equal(etiqueta(e, sol, a), 'Revocada');
  assert.throws(() => aceptar(e, sol, a), /revocada/);
  assert.equal(aceptar(e, sol, b).asignada, 'b');
});

test('después de recoger ya no se revoca', () => {
  const e = recoger(aceptar(inicial(), sol, of('a', '12:30')));
  assert.equal(e.fase, 'recogida');
  assert.throws(() => revocar(e), /recoger/);
  assert.throws(() => revocar(inicial()), /recoger/);
  assert.throws(() => recoger(inicial()), /asignada/);
});

test('faro: solo con asignación vigente, distingue encuentros y no autoriza', () => {
  assert.equal(faro(inicial(), sol), null);
  const a = of('a', '12:30');
  const f = faro(aceptar(inicial(), sol, a), sol);
  assert.ok(f.palabra && f.simbolo);
  assert.equal(f.vence, '13:00');
  assert.equal(f.autoriza, false);
  const otro = faro(aceptar(inicial(), { ...sol, id: 's2' }, a), { ...sol, id: 's2' });
  assert.notEqual(otro.palabra, f.palabra);
  assert.equal(faro(revocar(aceptar(inicial(), sol, a)), sol), null);
});

test('descarta horas inválidas y entrega anterior a la recogida', () => {
  for (const h of ['sin hora', '12:60', '']) assert.equal(compatible(sol, of('a', h)).ok, false);
  assert.equal(compatible({ ...sol, entrega: '12:15' }, of('a', '12:30')).ok, false);
});
