import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BEE_GLTF_EXPECTED_NODES, BEE_GLTF_PATH, BEE_GLTF_REAR_VIEW_NODES } from './beeAsset'

function readGlbJsonChunk(file: Buffer): unknown {
  const magic = file.toString('utf8', 0, 4)
  const version = file.readUInt32LE(4)
  const jsonChunkLength = file.readUInt32LE(12)
  const jsonChunkType = file.toString('utf8', 16, 20)
  const jsonChunk = file.toString('utf8', 20, 20 + jsonChunkLength)

  expect(magic).toBe('glTF')
  expect(version).toBe(2)
  expect(jsonChunkType).toBe('JSON')

  return JSON.parse(jsonChunk)
}

describe('bee GLB asset', () => {
  it('uses a web runtime GLB path with required animation nodes', () => {
    expect(BEE_GLTF_PATH).toBe('./assets/bee/player-bee-v2.glb')
    expect(BEE_GLTF_EXPECTED_NODES).toEqual([
      'Bee_Player_Root',
      'Bee_LeftWing',
      'Bee_RightWing',
      'Bee_LeftPollenBasket',
      'Bee_RightPollenBasket',
    ])
    expect(BEE_GLTF_REAR_VIEW_NODES).toEqual([
      'Bee_RearReadableAbdomen',
      'Bee_RearAbdomenStripe_1',
      'Bee_RearAbdomenStripe_2',
      'Bee_RearAbdomenStripe_3',
      'Bee_RearAbdomenStripe_4',
      'Bee_RearDorsalBand_1',
      'Bee_RearDorsalBand_2',
      'Bee_RearDorsalBand_3',
      'Bee_AbdomenRearCap',
    ])
  })

  it('ships a valid GLB with stable node names for runtime animation hooks and rear-view readability', () => {
    const assetPath = join(process.cwd(), 'public', BEE_GLTF_PATH)

    expect(existsSync(assetPath)).toBe(true)

    const file = readFileSync(assetPath)
    const gltf = readGlbJsonChunk(file) as { nodes?: Array<{ name?: string }> }
    const nodeNames = new Set(gltf.nodes?.map((node) => node.name).filter(Boolean))

    expect(file.readUInt32LE(8)).toBe(file.length)
    // The detailed worker includes vertex-colored fur and four articulated wing surfaces.
    expect(file.length).toBeLessThan(800_000)
    const register = JSON.parse(readFileSync('docs/assets/bee-flyer-asset-source-register.json', 'utf8'))
    expect(register.sources.find((s: { id: string }) => s.id === 'bee-flyer-player-v2').fileSizeBytes).toBe(file.length)
    for (const nodeName of [...BEE_GLTF_EXPECTED_NODES, ...BEE_GLTF_REAR_VIEW_NODES]) {
      expect(nodeNames.has(nodeName)).toBe(true)
    }
  })
})

it('covers every shipped model and texture with an approved runtime source', () => {
  const register = JSON.parse(readFileSync('docs/assets/bee-flyer-asset-source-register.json', 'utf8'))
  const approved = register.sources
    .filter((source: { reviewStatus: string }) => source.reviewStatus === 'approved-runtime')
    .flatMap((source: { runtimePaths: string[] }) => source.runtimePaths)
  const assets = readdirSync('public/assets', { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.glb') || path.endsWith('.webp') || path.endsWith('.jpg'))
    .map((path) => 'public/assets/' + path)
  expect(approved.sort()).toEqual(assets.sort())
})

it('has independent articulation and a real pair of wings on each side', () => {
  const glb = readFileSync(join('public', BEE_GLTF_PATH))
  const { nodes } = readGlbJsonChunk(glb) as { nodes: { name: string; children?: number[] }[] }
  const names = nodes.map((node) => node.name)
  for (const side of ['Left', 'Right']) {
    const wing = nodes.find((node) => node.name === 'Bee_' + side + 'Wing')!
    const parts = wing.children?.map((index) => names[index])
    for (const piece of ['ForeWing', 'HindWing', 'Veins']) expect(parts).toContain(wing.name + '_' + piece)
    for (const part of ['FrontLeg', 'MidLeg', 'RearLeg', 'Antenna']) expect(names).toContain('Bee_' + side + part)
  }
  expect(names).toContain('Bee_ThoraxFur')
})

it('keeps expression details attached to the animated head', () => {
  const { nodes } = readGlbJsonChunk(readFileSync(join('public', BEE_GLTF_PATH))) as {
    nodes: { name: string; children?: number[] }[]
  }
  const head = nodes.find((node) => node.name === 'Bee_Head')
  const features = head?.children?.map((index) => nodes[index].name)
  expect(features).toContain('Bee_Smile')
  for (const side of ['Left', 'Right']) {
    const pivot = 'Bee_' + side + 'EyePivot'
    expect(features).toContain(pivot)
    const parts = nodes.find((node) => node.name === pivot)?.children?.map((index) => nodes[index].name)
    for (const part of ['Eye', 'Glint', 'Catchlight']) expect(parts).toContain('Bee_' + side + part)
  }
})
