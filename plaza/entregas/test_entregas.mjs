import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearRadar, coincidencia, rotulo, AVISO_MS } from './entregas.mjs';

const HORA = 3_600_000;
const reloj = (inicio = 0) => { const r = () => r.t; r.t = inicio; return r; };
const punto = { referencia: 'Trajinera azul', linea: 'Tren ligero', direccion: 'Al embarcadero', vence: 2 * HORA };

test('publicar crea la versión 1 y valida campos', () => {
  const radar = crearRadar(reloj());
  assert.throws(() => radar.publicar({ ...punto, linea: ' ' }), /linea/);
  assert.throws(() => radar.publicar({ ...punto, vence: 0 }), /vencimiento/);
  radar.publicar(punto);
  assert.equal(radar.estado().punto.version, 1);
  assert.throws(() => radar.publicar(punto), /Me moví/);
});

test('me moví sube versión y pide reconfirmar citas', () => {
  const r = reloj(), radar = crearRadar(r);
  radar.publicar(punto);
  const cita = radar.agregarCita('Ana');
  r.t = 600_000;
  radar.mover({ referencia: 'Puente de madera' });
  const { punto: p, citas } = radar.estado();
  assert.equal(p.version, 2);
  assert.equal(p.actualizado, 600_000);
  assert.equal(citas[0].estado, 'por reconfirmar');
  radar.reconfirmar(cita.id);
  assert.equal(radar.estado().citas[0].estado, 'confirmada');
});

test('repetir el mismo cambio con mala señal no duplica versión', () => {
  const radar = crearRadar(reloj());
  radar.publicar(punto);
  radar.agregarCita('Lupe');
  radar.mover({ referencia: 'Trajinera azul' });
  assert.equal(radar.estado().punto.version, 1);
  assert.equal(radar.estado().citas[0].estado, 'confirmada');
});

test('al vencer retira el punto y conserva las citas', () => {
  const r = reloj(), radar = crearRadar(r);
  radar.publicar(punto);
  radar.agregarCita('Ana');
  r.t = 2 * HORA;
  const e = radar.estado();
  assert.equal(e.punto, null);
  assert.equal(e.vencido, true);
  assert.equal(e.citas.length, 1);
  assert.throws(() => radar.mover({ referencia: 'x' }), /punto/);
});

test('coincidencia entre dos ventanas', () => {
  assert.deepEqual(coincidencia({ inicio: '12:00', fin: '13:00' }, { inicio: '12:30', fin: '14:00' }),
    { inicio: '12:30', fin: '13:00', minutos: 30 });
  assert.equal(coincidencia({ inicio: '12:00', fin: '13:00' }, { inicio: '13:00', fin: '13:15' }), null);
  assert.equal(coincidencia({ inicio: '14:00', fin: '13:00' }, { inicio: '12:00', fin: '15:00' }), null);
});

test('aviso de cercanía vence a los 90 s', () => {
  const r = reloj(), radar = crearRadar(r);
  assert.equal(AVISO_MS, 90_000);
  assert.throws(() => radar.avisar('  '), /aviso/);
  radar.avisar('Estoy a una cuadra');
  r.t = 89_999;
  assert.equal(radar.estado().avisos[0].restante, 1);
  r.t = 90_000;
  assert.equal(radar.estado().avisos.length, 0);
});

test('renovar el punto vencido exige confirmar las citas y descarta avisos anteriores', () => {
  const r = reloj(), radar = crearRadar(r);
  radar.publicar(punto);
  radar.agregarCita('Ana');
  radar.avisar('Llegué');
  radar.mover({ referencia: 'Arco' });
  assert.equal(radar.estado().avisos.length, 0);
  radar.reconfirmar(1);
  r.t = punto.vence;
  radar.publicar({ ...punto, vence: 3 * HORA });
  assert.equal(radar.estado().punto.version, 3);
  assert.equal(radar.estado().citas[0].estado, 'por reconfirmar');
});

test('la señal se retira junto con la ETA y las citas se reconfirman', () => {
  const r = reloj(), radar = crearRadar(r);
  assert.equal(radar.estado().punto, null);
  radar.publicar(punto);
  radar.agregarCita('A');
  for (const n of [0, 121, 1.5, NaN]) assert.throws(() => radar.llegada(n));
  radar.llegada(10);
  assert.match(radar.estado().avisos[0].texto, /10 min/);
  radar.retirar();
  assert.equal(radar.estado().punto, null);
  assert.deepEqual(radar.estado().avisos, []);
  assert.throws(() => radar.llegada(2));
  radar.publicar(punto);
  radar.reconfirmar(1);
  radar.llegada(7);
  r.t = punto.vence;
  assert.equal(radar.estado().citas[0].estado, 'por reconfirmar');
  assert.deepEqual(radar.estado().avisos, []);
});

test('solo una recolectora compatible por punto y turno, con revocación', () => {
  const r = reloj(), radar = crearRadar(r);
  const turno = { inicio:'12:30', fin:'13:00' };
  radar.publicar(punto);
  assert.throws(() => radar.asignar(turno, '12:00'));
  radar.asignar(turno, '12:40');
  assert.throws(() => radar.asignar(turno, '12:50'));
  assert.equal(radar.estado().recoleccion, '12:40');
  radar.revocar();
  assert.equal(radar.estado().recoleccion, null);
  assert.throws(() => radar.asignar(turno, '12:40'));
  radar.asignar(turno, '12:50');
  radar.mover({ referencia:'Otra entrada' });
  assert.equal(radar.estado().recoleccion, null);
  radar.asignar(turno, '12:40');
  r.t = punto.vence;
  assert.equal(radar.estado().recoleccion, null);
});

test('el resumen del canal refleja el punto vigente y olvida el turno al moverlo', () => {
  const radar = crearRadar(reloj())
  radar.agregarCita('Ana')
  assert.equal(rotulo(radar.estado()), 'Sin publicar')
  radar.publicar(punto)
  radar.reconfirmar(1)
  radar.asignar({inicio:'12:00', fin:'13:00'}, '12:40')
  assert.equal(rotulo(radar.estado()), '1/1 citas confirmadas · Turno 12:40')
  radar.mover({referencia:'Muelle'})
  assert.equal(rotulo(radar.estado()), '0/1 citas confirmadas')
  radar.retirar()
  assert.equal(rotulo(radar.estado()), 'Sin publicar')
})

test('el mapa 3D es procedural, solo usa Three.js y conserva el respaldo 2D', () => {
  const js = readFileSync(new URL('./canal.mjs', import.meta.url), 'utf8')
  const css = readFileSync(new URL('./canal.css', import.meta.url), 'utf8')
  assert.deepEqual(js.match(/^import .*$/gm), ["import * as T from '/piloto/three.module.js'"])
  assert.doesNotMatch(js, /Loader|https?:|\.(png|jpe?g|webp|glb|gltf|hdr)\b/)
  assert.match(css, /#maqueta:has\(canvas\[hidden\]\)/)
  assert.match(css, /prefers-reduced-motion:no-preference/)
})
