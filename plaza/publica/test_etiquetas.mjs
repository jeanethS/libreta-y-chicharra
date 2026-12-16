import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ruta = process.env.PLAZA_PAQUETE
  ? join(process.env.PLAZA_PAQUETE, 'publica')
  : fileURLToPath(new URL('.', import.meta.url))
const piezas = {
  manga: 'D.Gray-man, vol. 2',
  zapatos: 'Zapatos',
  blusa: 'Blusa',
  xbox: 'Control original de Xbox',
}

for (const [slug, nombre] of Object.entries(piezas)) {
  test('La etiqueta de ' + nombre + ' abre su ficha sin iniciar un cobro', async () => {
    const html = await readFile(join(ruta, slug + '.html'), 'utf8')
    assert.ok(html.includes('<h1>' + nombre + '</h1>'))
    assert.match(html, /\$0\.01 <small>MXN<\/small>/)
    assert.match(html, /QR CoDi/)
    assert.doesNotMatch(html, /<script|<form|https?:|trycloudflare/i)
    assert.ok(html.includes('src="' + slug + '.svg"'))
    for (const archivo of [slug + '.svg', 'etiqueta.css', 'identidad.css']) {
      assert.ok((await readFile(join(ruta, archivo))).length)
    }
  })
}
