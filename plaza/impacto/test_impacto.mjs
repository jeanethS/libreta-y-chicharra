import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarMedicion, leerFila, cargarMediciones, resumir, MIN_MUESTRAS } from './impacto.mjs';

const base = { tarea: 'alta', metodo: 'manual', lote: 10, segundos: 300, mensajes: 4, ventas: 0 };
const muestras = (metodo, segundos, n = MIN_MUESTRAS, extra = {}) =>
  Array.from({ length: n }, (_, i) => ({ ...base, metodo, segundos: segundos + i, ...extra }));

test('validarMedicion acepta solo enteros y opciones conocidas', () => {
  assert.deepEqual(validarMedicion(base), base);
  assert.throws(() => validarMedicion({ ...base, tarea: 'otra' }), /tarea/);
  assert.throws(() => validarMedicion({ ...base, metodo: 'magia' }), /método/);
  assert.throws(() => validarMedicion({ ...base, segundos: 0 }), /segundos/);
  assert.throws(() => validarMedicion({ ...base, segundos: 2.5 }), /segundos/);
  assert.throws(() => validarMedicion({ ...base, lote: 0 }), /lote/);
  assert.throws(() => validarMedicion({ ...base, mensajes: -1 }), /mensajes/);
});

test('ventas recuperadas cuentan solo si la usuaria las verificó', () => {
  assert.throws(() => validarMedicion({ ...base, ventas: 2 }), /verific/);
  assert.equal(validarMedicion({ ...base, ventas: 2, verificada: true }).ventas, 2);
});

test('la medición guardada no conserva campos extra como nombres o teléfonos', () => {
  const m = validarMedicion({ ...base, nombre: 'Ana', telefono: '5512345678' });
  assert.deepEqual(Object.keys(m).sort(), ['lote', 'mensajes', 'metodo', 'segundos', 'tarea', 'ventas']);
});

test('leerFila valida el JSON que emite fila', () => {
  assert.equal(leerFila(null), null);
  assert.deepEqual(leerFila('{"segundos":90,"apartados":3,"liberaciones":1}'), { segundos: 90, apartados: 3, liberaciones: 1 });
  assert.throws(() => leerFila('{roto'), /inválid/);
  assert.throws(() => leerFila('[1,2]'), /inválid/);
  assert.throws(() => leerFila('{"segundos":"90","apartados":3,"liberaciones":1}'), /segundos/);
  assert.throws(() => leerFila('{"segundos":90,"apartados":-1,"liberaciones":1}'), /apartados/);
  assert.throws(() => leerFila('{"segundos":90,"apartados":3,"liberaciones":1,"telefono":"55"}'), /campo/);
});

test('cargarMediciones descarta lo inválido sin romper', () => {
  assert.deepEqual(cargarMediciones(null), []);
  assert.deepEqual(cargarMediciones('{roto'), []);
  assert.deepEqual(cargarMediciones(JSON.stringify([base, { ...base, segundos: -3 }, 'x'])), [base]);
});

test('con menos de cinco muestras por método no hay comparación', () => {
  const [r] = resumir([...muestras('manual', 300), ...muestras('plaza', 100, MIN_MUESTRAS - 1)]);
  assert.equal(r.suficiente, false);
  assert.equal(r.diferencia, null);
  assert.equal(r.manual.n, MIN_MUESTRAS);
  assert.equal(r.plaza.n, MIN_MUESTRAS - 1);
});

test('compara medianas reales y muestra si Plaza tarda más', () => {
  const [r] = resumir([...muestras('manual', 300), ...muestras('plaza', 340, MIN_MUESTRAS, { mensajes: 1 })]);
  assert.equal(r.suficiente, true);
  assert.equal(r.manual.segundos, 302);
  assert.equal(r.plaza.segundos, 342);
  assert.equal(r.diferencia, 40);
  assert.equal(r.plaza.mensajes, 1);
});

test('agrupa por tarea y lote: lotes distintos no se mezclan', () => {
  const grupos = resumir([...muestras('manual', 300), ...muestras('plaza', 200, MIN_MUESTRAS, { lote: 8 })]);
  assert.equal(grupos.length, 2);
  assert.ok(grupos.every((g) => !g.suficiente));
});

test('ventas verificadas se suman tal cual, sin proyectar', () => {
  const [r] = resumir([{ ...base, metodo: 'plaza', ventas: 2 }, { ...base, metodo: 'plaza', ventas: 1 }]);
  assert.equal(r.plaza.ventas, 3);
  assert.equal(r.manual.ventas, 0);
});
