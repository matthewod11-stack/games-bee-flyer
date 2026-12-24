export type YardAssetCategory = 'flower' | 'plant' | 'prop' | 'structure'

export type YardAssetDefinition = {
  key: YardAssetKey
  path: string
  sourceId: string
  category: YardAssetCategory
  maxBytes: number
  rootNode: string
}

export type YardAssetKey =
  | 'flower-california-poppy-v1'
  | 'flower-hummingbird-sage-v1'
  | 'flower-california-buckwheat-v1'
  | 'flower-silver-bush-lupine-v1'
  | 'garden-shrub-v1'
  | 'terracotta-pot-v1'
  | 'patio-chair-v1'
  | 'deck-rail-v1'
  | 'pergola-accent-v1'
  | 'pool-coping-v1'

export const YARD_ASSET_SOURCE_ID = 'bee-flyer-procedural-yard-v1'

export const yardAssetManifest: Record<YardAssetKey, YardAssetDefinition> = {
  'flower-california-poppy-v1': {
    key: 'flower-california-poppy-v1',
    path: './assets/yard/generated/flower-california-poppy-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'flower',
    maxBytes: 80_000,
    rootNode: 'Yard_Flower_CaliforniaPoppy_Root',
  },
  'flower-hummingbird-sage-v1': {
    key: 'flower-hummingbird-sage-v1',
    path: './assets/yard/generated/flower-hummingbird-sage-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'flower',
    maxBytes: 80_000,
    rootNode: 'Yard_Flower_HummingbirdSage_Root',
  },
  'flower-california-buckwheat-v1': {
    key: 'flower-california-buckwheat-v1',
    path: './assets/yard/generated/flower-california-buckwheat-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'flower',
    maxBytes: 90_000,
    rootNode: 'Yard_Flower_CaliforniaBuckwheat_Root',
  },
  'flower-silver-bush-lupine-v1': {
    key: 'flower-silver-bush-lupine-v1',
    path: './assets/yard/generated/flower-silver-bush-lupine-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'flower',
    maxBytes: 90_000,
    rootNode: 'Yard_Flower_SilverBushLupine_Root',
  },
  'garden-shrub-v1': {
    key: 'garden-shrub-v1',
    path: './assets/yard/generated/garden-shrub-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'plant',
    maxBytes: 90_000,
    rootNode: 'Yard_GardenShrub_Root',
  },
  'terracotta-pot-v1': {
    key: 'terracotta-pot-v1',
    path: './assets/yard/generated/terracotta-pot-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'plant',
    maxBytes: 80_000,
    rootNode: 'Yard_TerracottaPot_Root',
  },
  'patio-chair-v1': {
    key: 'patio-chair-v1',
    path: './assets/yard/generated/patio-chair-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'prop',
    maxBytes: 70_000,
    rootNode: 'Yard_PatioChair_Root',
  },
  'deck-rail-v1': {
    key: 'deck-rail-v1',
    path: './assets/yard/generated/deck-rail-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'structure',
    maxBytes: 60_000,
    rootNode: 'Yard_DeckRail_Root',
  },
  'pergola-accent-v1': {
    key: 'pergola-accent-v1',
    path: './assets/yard/generated/pergola-accent-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'structure',
    maxBytes: 70_000,
    rootNode: 'Yard_PergolaAccent_Root',
  },
  'pool-coping-v1': {
    key: 'pool-coping-v1',
    path: './assets/yard/generated/pool-coping-v1.glb',
    sourceId: YARD_ASSET_SOURCE_ID,
    category: 'structure',
    maxBytes: 70_000,
    rootNode: 'Yard_PoolCoping_Root',
  },
}

export const flowerAssetById = {
  'flower-poppy': 'flower-california-poppy-v1',
  'flower-sage': 'flower-hummingbird-sage-v1',
  'flower-buckwheat': 'flower-california-buckwheat-v1',
  'flower-lupine': 'flower-silver-bush-lupine-v1',
} as const satisfies Record<string, YardAssetKey>
