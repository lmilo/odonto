import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const registry = JSON.parse(await readFile('fuentes.json', 'utf8'))
assert.equal(registry.schemaVersion, 1, 'Version de inventario no compatible')
assert.equal(new Set(registry.sources.map(source => source.id)).size, registry.sources.length, 'Fuentes con IDs duplicados')
const localSources = registry.sources.filter(source => source.path)
const files = await readdir('.')
for (const filename of files.filter(file => file.toLowerCase().endsWith('.pdf'))) {
  assert.ok(localSources.some(source => source.path === filename), `Documento nuevo sin inventariar: ${filename}. Registrar y contrastar antes de publicar.`)
}
let checked = 0
for (const source of [...localSources, ...registry.linkFiles]) {
  try {
    const bytes = await readFile(source.path)
    const hash = createHash('sha256').update(bytes).digest('hex')
    assert.equal(hash, source.sha256, `Fuente modificada: ${source.path}. Registrar una nueva version y revisar recursos derivados.`)
    checked += 1
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    assert.ok(source.path.toLowerCase().endsWith('.pdf'), `Archivo de enlaces faltante: ${source.path}`)
  }
}
console.log(`Inventario valido: ${registry.sources.length} fuentes, ${checked} archivos locales comprobados. Los PDF privados ausentes no se requieren para desplegar.`)