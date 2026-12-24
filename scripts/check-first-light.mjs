import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { files, cleanImage, cleanModel } from './first-light.mjs'

const root = 'public/assets/first-light'
const register = JSON.parse(await readFile('docs/assets/bee-flyer-asset-source-register.json', 'utf8'))
const source = register.sources.find((s) => s.id === 'first-light')
assert.deepEqual((await readdir(root)).sort(), [...files].sort())
for (const name of files) {
  const bytes = await readFile(root + '/' + name)
  const cleaned = name === 'garden.glb' ? cleanModel(bytes) : cleanImage(bytes)
  assert(bytes.equals(cleaned), name + ' contains export metadata. Run assets:prepare on the original exports.')
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    source.sha256[name],
    name + ' differs from the approved export',
  )
  assert(bytes.length > 0 && bytes.length < 18 * 1024 * 1024)
  for (const token of ['/Users/', '/home/', '.codex/', 'IMG_', 'GPSInfo', 'file://', '\\Users\\'])
    assert(!bytes.includes(token), name + ' contains a local reference')
  if (name !== 'garden.glb') continue
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert(!model.buffers.some((b) => b.uri))
  assert.equal(model.meshes.length, 35)
  for (const mesh of model.meshes) {
    const prim = mesh.primitives[0]
    const mat = model.materials[prim.material]
    assert.equal(mat.name, mesh.name)
    if (['silk', 'petals'].includes(mat.name)) assert('TEXCOORD_0' in prim.attributes)
    if (/^(Clay basketweave|Pool|Damp mulch)/.test(mat.name)) assert.equal(mat.extras.lightProjection.length, 3)
  }
}
console.log('Verified First Light assets, material names, lighting projection, metadata and hashes')
