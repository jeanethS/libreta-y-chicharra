import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as impacto from './impacto.mjs';
const { validarMedicion, leerFila, cargarMediciones, resumir, MIN_MUESTRAS, resumenAnonimo, siguienteMetodo } = impacto;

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

test('errores conserva el cero observado y distingue registros anteriores sin conteo', () => {
  const lista = cargarMediciones(JSON.stringify([base, {...base, errores:0}, {...base, errores:-1}]))
  assert.deepEqual(lista, [base, {...base, errores:0}])
  assert.throws(()=>validarMedicion({...base, errores:0.5}), /errores/)
  const [g] = resumir([...muestras('manual',50), ...muestras('plaza',70,5,{errores:0})])
  assert.equal(g.manual.errores, null)
  assert.equal(g.plaza.errores, 0)
})

test('el resumen no atribuye ahorro a una ronda ni incluye datos ajenos a las mediciones', () => {
  const salida = resumenAnonimo([{...base,nombre:'Ana'}, {...base,metodo:'plaza',segundos:180}])
  assert.match(salida, /1 de 5/)
  assert.doesNotMatch(salida, /Ana|menos|más|ahorro|%/)
  assert.match(salida, /300 s/)
})

test('el resumen separa lotes, conserva retrocesos y excluye errores no medidos', () => {
  const salida = resumenAnonimo([...muestras('manual',50),...muestras('plaza',60,5,{errores:1}), {...base,lote:3}])
  assert.match(salida, /10 s más/)
  assert.match(salida, /3 piezas/)
  assert.match(salida, /Sin registro/)
})

test('alterna quién empieza cada par sin cambiar el tamaño del lote', () => {
  const datos = []
  for (const metodo of ['manual','plaza','plaza','manual','manual']) {
    assert.equal(siguienteMetodo(datos, 'alta', 10), metodo)
    datos.push({...base,metodo}, {...base,lote:3}, {...base,tarea:'fila'})
  }
})

test('si faltan errores históricos, el resumen aclara cuántas rondas sí los registraron', () => {
  const salida = resumenAnonimo([...muestras('manual',50,5,{errores:1}), base, ...muestras('plaza',40,5,{errores:0})])
  assert.match(salida, /1 \(5 de 6\)/)
  assert.match(salida, /10.5 s menos/)
})

test('el ensayo separa confirmaciones acumuladas, cancelaciones y apartados activos', () => {
  const fila = (apartados, liberaciones) => impacto.resumenFila({apartados, liberaciones})
  assert.equal(fila(4, 1), '4 confirmaciones · 1 cancelación · 3 apartados activos')
  assert.equal(fila(1, 0), '1 confirmación · 0 cancelaciones · 1 apartado activo')
  assert.equal(fila(2, 2), '2 confirmaciones · 2 cancelaciones · 0 apartados activos')
  assert.throws(() => leerFila('{"segundos":9,"apartados":0,"liberaciones":1}'), /liberaciones/)
})
