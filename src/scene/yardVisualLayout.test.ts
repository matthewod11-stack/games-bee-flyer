import { describe, expect, it } from 'vitest'
import { backyardLevel } from '../game/level'
import { yardAssetManifest } from './yardAssets'
import { placementsWithinBounds, yardDressingPlacements } from './yardVisualLayout'

describe('yard visual layout', () => {
  it('keeps placement ids unique', () => {
    const ids = yardDressingPlacements.map((placement) => placement.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('only references assets from the yard manifest', () => {
    for (const placement of yardDressingPlacements) {
      expect(yardAssetManifest[placement.asset], placement.id).toBeDefined()
    }
  })

  it('keeps visual dressing inside current free-roam bounds', () => {
    expect(placementsWithinBounds(backyardLevel)).toBe(true)
  })

  it('covers pot, structure, and patio-prop roles', () => {
    expect(new Set(yardDressingPlacements.map((placement) => placement.role))).toEqual(
      new Set(['potted-plant', 'structure', 'patio-prop']),
    )
  })
})
