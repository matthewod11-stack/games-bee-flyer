import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { flowerAssetById, yardAssetManifest, YARD_ASSET_SOURCE_ID } from './yardAssets'

type SourceRegister = {
  sources: Array<{
    id: string
    reviewStatus: string
    runtimePaths: string[]
  }>
}

function readGlbJsonChunk(file: Buffer): { nodes?: Array<{ name?: string }> } {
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

describe('yard asset manifest', () => {
  it('maps every current flower id to a flower asset', () => {
    expect(flowerAssetById).toEqual({
      'flower-poppy': 'flower-california-poppy-v1',
      'flower-sage': 'flower-hummingbird-sage-v1',
      'flower-buckwheat': 'flower-california-buckwheat-v1',
      'flower-lupine': 'flower-silver-bush-lupine-v1',
    })
  })

  it('uses one source id for generated fallback runtime assets', () => {
    expect(new Set(Object.values(yardAssetManifest).map((asset) => asset.sourceId))).toEqual(
      new Set([YARD_ASSET_SOURCE_ID]),
    )
  })

  it('has a source-register entry covering every runtime yard asset', () => {
    const register = JSON.parse(
      readFileSync(join(process.cwd(), 'docs/assets/bee-flyer-asset-source-register.json'), 'utf8'),
    ) as SourceRegister
    const source = register.sources.find((candidate) => candidate.id === YARD_ASSET_SOURCE_ID)

    expect(source?.reviewStatus).toBe('approved-runtime')
    expect(source?.runtimePaths.sort()).toEqual(
      Object.values(yardAssetManifest)
        .map((asset) => join('public', asset.path))
        .sort(),
    )
  })

  it('ships valid compact GLBs with stable root node names', () => {
    for (const asset of Object.values(yardAssetManifest)) {
      const assetPath = join(process.cwd(), 'public', asset.path)

      expect(existsSync(assetPath), `${asset.key} should exist at ${asset.path}`).toBe(true)

      const file = readFileSync(assetPath)
      const gltf = readGlbJsonChunk(file)
      const nodeNames = new Set(gltf.nodes?.map((node) => node.name).filter(Boolean))

      expect(file.length, `${asset.key} should stay below ${asset.maxBytes} bytes`).toBeLessThan(asset.maxBytes)
      expect(nodeNames.has(asset.rootNode), `${asset.key} should include ${asset.rootNode}`).toBe(true)
    }
  })
})
