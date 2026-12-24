import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// Only copy the approved game files. Remove authoring comments and EXIF/XMP
// without decoding, resampling or recompressing a single image.
export const files = [
  'garden.glb',
  'morning.jpg',
  'sunlight.jpg',
  'reflections.jpg',
  'rough_wood.jpg',
  'brick_villa_floor.jpg',
  'bark_brown_02.jpg',
  'weathered_brown_planks.jpg',
]
export function cleanImage(bytes) {
  const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
  if (!png) assert.equal(bytes.readUInt16BE(0), 0xffd8)
  let i = png ? 8 : 2
  const chunks = [bytes.subarray(0, i)]
  while (i < bytes.length) {
    if (png) {
      const end = i + 12 + bytes.readUInt32BE(i)
      assert(end <= bytes.length)
      const type = bytes.toString('ascii', i + 4, i + 8)
      if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(type)) chunks.push(bytes.subarray(i, end))
      i = end
      if (type === 'IEND') return Buffer.concat(chunks)
    } else {
      assert.equal(bytes[i], 0xff)
      const marker = bytes[i + 1]
      if (marker === 0xda) {
        chunks.push(bytes.subarray(i))
        return Buffer.concat(chunks)
      }
      const end = i + 2 + bytes.readUInt16BE(i + 2)
      assert(end > i + 2 && end <= bytes.length)
      // Retain JFIF, ICC and Adobe color information.
      if (marker !== 0xfe && !(marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee))
        chunks.push(bytes.subarray(i, end))
      i = end
    }
  }
  throw Error('Truncated texture')
}

export function cleanModel(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const end = 20 + bytes.readUInt32LE(12)
  const model = JSON.parse(bytes.toString('utf8', 20, end))
  const binary = Buffer.from(bytes.subarray(end))
  for (const image of model.images) {
    assert(image.uri === undefined)
    const view = model.bufferViews[image.bufferView]
    assert.equal(view.buffer, 0)
    // Keep the original BIN offsets, including compressed meshopt streams.
    const start = 8 + (view.byteOffset ?? 0)
    const old = binary.subarray(start, start + view.byteLength)
    const safe = cleanImage(old)
    old.fill(0)
    safe.copy(old)
    view.byteLength = safe.length
  }
  const json = Buffer.from(JSON.stringify(model))
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32)
  json.copy(padded)
  const header = Buffer.from(bytes.subarray(0, 20))
  header.writeUInt32LE(padded.length, 12)
  header.writeUInt32LE(20 + padded.length + binary.length, 8)
  return Buffer.concat([header, padded, binary])
}

export async function prepare(source, output) {
  await mkdir(output, { recursive: true })
  for (const name of files) {
    const bytes = await readFile(join(source, name))
    const result = name.endsWith('.glb') ? cleanModel(bytes) : cleanImage(bytes)
    for (const token of ['/Users/', '/home/', '.codex/', 'IMG_', 'GPSInfo', 'file://', '\\Users\\'])
      assert(!result.includes(token), name + ' contains local metadata')
    await writeFile(join(output, name), result)
  }
}
