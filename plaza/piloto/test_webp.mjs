import test from 'node:test'
import assert from 'node:assert/strict'
import { webp } from './visual.mjs'

const simple = 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'
test('webp baja la calidad hasta caber y falla si no cabe', () => {
  const calidades = []
  const lienzo = { toDataURL: (_tipo, q) => { calidades.push(q); return 'data:image/webp;base64,' + simple } }
  assert.equal(webp(lienzo), simple)
  assert.deepEqual(calidades, [.82])
  assert.throws(() => webp({ toDataURL: () => 'data:image/png;base64,AAAA' }), /WebP/)
})
