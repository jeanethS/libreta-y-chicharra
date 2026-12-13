import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaTarjeta, nuevaBolsa, ponerPiezas, cotizar, confirmar, completar, cancelar, revertir } from './tarjetas.mjs';

const C = { ref: 'C1', categoria: 'collar', centavos: 8000, puesto: 'p1' };
const A = { ref: 'A1', categoria: 'aretes', centavos: 5000, puesto: 'p1' };
const bolsa = (id, ...piezas) => ponerPiezas(nuevaBolsa(id, 'p1'), piezas);
const compra = (t, id, ...p) => { const b = bolsa(id, ...p); confirmar(t, b, cotizar(t, b), `${id}-c`); completar(t, b, `${id}-s`); return b; };
const conCupon = () => { const t = nuevaTarjeta('p1'); for (let i = 1; i <= 5; i++) compra(t, `b${i}`, A); return t; };

test('collar y aretes del mismo puesto forman el conjunto de $110', () => {
  const q = cotizar(nuevaTarjeta('p1'), bolsa('b', C, A));
  assert.deepEqual([q.subtotal, q.regla, q.descuento, q.total], [13000, 'conjunto', 2000, 11000]);
});

test('rechaza piezas de otro puesto, montos no enteros y tarjetas ajenas', () => {
  assert.throws(() => bolsa('b', { ...A, puesto: 'p2' }), /mismo puesto/);
  assert.throws(() => bolsa('b', { ...A, centavos: 50.5 }), /Monto/);
  assert.throws(() => cotizar(nuevaTarjeta('p2'), bolsa('b', A)), /otro puesto/);
});

test('cinco compras posteriores dan un cupón de $15', () => {
  const t = conCupon();
  assert.equal(t.sellos, 5);
  assert.deepEqual(t.cupones.map((c) => [c.centavos, c.estado]), [[1500, 'libre']]);
});

test('elige el mayor ahorro sin acumular y el conjunto conserva el cupón', () => {
  const t = conCupon();
  const q = cotizar(t, bolsa('b6', C, A));
  assert.equal(q.opciones.length, 2);
  assert.deepEqual([q.regla, q.descuento, q.total, q.cupon], ['conjunto', 2000, 11000, null]);
  const solo = cotizar(t, bolsa('b7', A));
  assert.deepEqual([solo.regla, solo.total, solo.cupon], ['cupon', 3500, t.cupones[0].id]);
});

test('el cupón se valida una sola vez por bolsa', () => {
  const t = conCupon(), b6 = bolsa('b6', A), b7 = bolsa('b7', A);
  const q6 = cotizar(t, b6), q7 = cotizar(t, b7);
  confirmar(t, b6, q6, 'o6');
  assert.equal(t.cupones[0].estado, 'reservado');
  assert.throws(() => confirmar(t, b7, q7, 'o7'), /cambió/);
  completar(t, b6, 's6');
  assert.equal(t.cupones[0].estado, 'usado');
  assert.equal(cotizar(t, b7).cupon, null);
});

test('operaciones duplicadas no repiten efectos', () => {
  const t = nuevaTarjeta('p1'), b = bolsa('b', A), q = cotizar(t, b);
  assert.equal(confirmar(t, b, q, 'op1'), confirmar(t, b, q, 'op1'));
  completar(t, b, 'c1');
  completar(t, b, 'c2');
  assert.equal(t.sellos, 1);
  assert.equal(t.movimientos.filter((m) => m.tipo === 'sello').length, 1);
});

test('cambiar piezas o alterar el total invalida la vista previa', () => {
  const t = nuevaTarjeta('p1'), b = bolsa('b', C, A), q = cotizar(t, b);
  ponerPiezas(b, [C]);
  assert.throws(() => confirmar(t, b, q, 'o1'), /cambió/);
  assert.throws(() => confirmar(t, b, { ...cotizar(t, b), total: 1 }, 'o2'), /cambió/);
  assert.equal(b.estado, 'abierta');
});

test('cancelar libera el cupón una sola vez y no sella', () => {
  const t = conCupon(), b = bolsa('b6', A);
  confirmar(t, b, cotizar(t, b), 'o');
  cancelar(t, b, 'k1');
  assert.equal(t.cupones[0].estado, 'libre');
  assert.throws(() => cancelar(t, b, 'k2'), /confirmada/);
  assert.throws(() => completar(t, b, 'c'), /confirma/);
  assert.equal(t.sellos, 5);
});

test('revertir compensa sin borrar historia ni reutilizar el cupón gastado', () => {
  const t = conCupon(), b = bolsa('b6', A);
  confirmar(t, b, cotizar(t, b), 'o');
  completar(t, b, 'c');
  const n = t.movimientos.length;
  revertir(t, b, 'r1');
  assert.deepEqual([t.sellos, t.cupones[0].estado, t.movimientos.length], [5, 'usado', n + 1]);
  assert.throws(() => revertir(t, b, 'r2'), /completada/);
  assert.equal(cotizar(t, bolsa('b7', A)).cupon, null);
});

test('revertir la quinta compra anula el cupón libre y no lo duplica después', () => {
  const t = nuevaTarjeta('p1');
  for (let i = 1; i <= 4; i++) compra(t, `b${i}`, A);
  revertir(t, compra(t, 'b5', A), 'r');
  assert.deepEqual([t.sellos, t.cupones[0].estado], [4, 'anulado']);
  compra(t, 'b6', A);
  assert.deepEqual(t.cupones.map((c) => c.estado), ['anulado', 'libre']);
});

test('otra tarjeta no modifica la oferta ni puede repetir una operación ajena', () => {
  const t = nuevaTarjeta('p1'), ajena = nuevaTarjeta('p2');
  const b = bolsa('b1', A);
  confirmar(t, b, cotizar(t, b), 'op');
  assert.throws(() => completar(ajena, b, 's'), /puesto/);
  assert.throws(() => cancelar(ajena, b, 'x'), /puesto/);
  assert.throws(() => completar(t, b, 'op'), /operación/);
  assert.equal(b.estado, 'confirmada');
  assert.equal(ajena.sellos, 0);
});

test('impide sellar una bolsa vacía o con la misma unidad dos veces', () => {
  const t = nuevaTarjeta('p1'), b = bolsa('b1');
  assert.throws(() => confirmar(t, b, cotizar(t, b), 'op'), /vacía/);
  assert.throws(() => ponerPiezas(b, [A, A]), /repetida/);
});

test('la bolsa confirmada no se abandona con un cupón reservado', async () => {
  const { puedeCambiarBolsa } = await import('./tarjetas.mjs');
  const t = conCupon(), b = bolsa('prueba', A);
  confirmar(t, b, cotizar(t, b), 'reservar');
  assert.equal(puedeCambiarBolsa(b), false);
  assert.throws(() => completar(nuevaTarjeta('p1'), b, 'ajena'), /clienta/);
  cancelar(t, b, 'cancelar');
  assert.equal(puedeCambiarBolsa(b), true);
});
