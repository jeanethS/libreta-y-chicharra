import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { filtrar } from './catalogo.mjs'

const origen = fileURLToPath(new URL('.', import.meta.url))
const sitio = process.env.PLAZA_PAQUETE ? join(process.env.PLAZA_PAQUETE, 'publica') : origen

test('cada pieza de la demo muestra una imagen distinta', async () => {
  const fotos = new Set()
  for (const puesto of filtrar('', false, true)) {
    for (const pieza of puesto.piezas) {
      const imagen = await readFile(join(sitio, pieza.foto))
      const huella = createHash('sha256').update(imagen).digest('hex')
      assert.ok(!fotos.has(huella), `Foto repetida en ${puesto.nombre}, ${pieza.nombre}`)
      fotos.add(huella)
    }
  }
})

test('el paquete conserva las fuentes y sus licencias', async () => {
  const archivos = await readdir(join(origen, 'fuentes'))
  for (const archivo of archivos) {
    const contenido = await readFile(join(sitio, 'fuentes', archivo))
    if (archivo.endsWith('.woff2')) assert.equal(contenido.toString('ascii', 0, 4), 'wOF2')
    if (sitio !== origen) assert.deepEqual(contenido, await readFile(join(origen, 'fuentes', archivo)))
  }
})

if (process.env.PLAZA_PAQUETE) test('los tres visores pueden importar Three.js localmente', async () => {
  const piloto = join(sitio, '..', 'piloto')
  for (const nombre of ['three.module.js','three.core.js','three-LICENSE.txt']) {
    const archivo = await readFile(join(piloto, nombre))
    assert.ok(archivo.length)
  }
})
