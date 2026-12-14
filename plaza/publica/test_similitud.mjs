import test from 'node:test'
import assert from 'node:assert/strict'
import { firma, distancia } from './similitud.mjs'

// Imagen sintética: f(x,y) => [r,g,b] sobre una cuadrícula w x h.
const img = (width, height, f) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [r, g, b] = f(x / width, y / height)
    data.set([r, g, b, 255], (y * width + x) * 4)
  }
  return { width, height, data }
}
const izqRojo = (u) => (u < 0.5 ? [220, 30, 30] : [30, 30, 220])
const derRojo = (u) => (u < 0.5 ? [30, 30, 220] : [220, 30, 30])
const verde = () => [30, 200, 40]

test('misma imagen a otra escala queda casi igual', () => {
  const a = firma(img(64, 64, izqRojo))
  const b = firma(img(200, 120, izqRojo))
  assert.ok(distancia(a, a) === 0)
  assert.ok(distancia(a, b) < 0.02)
})

test('distingue color y composición', () => {
  const a = firma(img(64, 64, izqRojo))
  const espejo = firma(img(64, 64, derRojo))
  const otro = firma(img(64, 64, verde))
  assert.ok(distancia(a, espejo) > 0.1, 'composición')
  assert.ok(distancia(a, otro) > 0.1, 'color')
  assert.ok(distancia(a, firma(img(64, 64, izqRojo))) < distancia(a, espejo))
})

test('entradas inválidas no lanzan y no coinciden con nada', () => {
  const ok = firma(img(8, 8, verde))
  for (const malo of [null, undefined, {}, { width: 0, height: 4, data: [] },
    { width: 4, height: 4, data: new Uint8ClampedArray(3) }, { width: 2.5, height: 2, data: [] }]) {
    assert.equal(firma(malo), null)
    assert.equal(distancia(malo, ok), Infinity)
    assert.equal(distancia(ok, malo), Infinity)
  }
  assert.equal(distancia([1, 2], ok), Infinity)
})

test('firma es un vector numérico finito y estable', () => {
  const f = firma(img(10, 10, izqRojo))
  assert.ok(f.length > 0 && f.every(Number.isFinite))
  assert.deepEqual(f, firma(img(10, 10, izqRojo)))
})
