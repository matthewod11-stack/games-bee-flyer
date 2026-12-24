import { describe, expect, it } from 'vitest'
import type { BeeState } from '../game/types'
import { BEE_CHARACTER_PARTS, getBeeEyeOpenness, getBeeBodyPose, getBeeWingPose } from './beeCharacter'

function bee(overrides: Partial<BeeState> = {}): BeeState {
  return {
    position: { x: 0, y: 2, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    heading: 0,
    turnRate: 0,
    assistedHover: false,
    carriedPollen: 0,
    capacity: 5,
    collisionCooldown: 0,
    ...overrides,
  }
}

describe('bee character', () => {
  it('defines readable honeybee anatomy for the player character', () => {
    const roles = new Set(BEE_CHARACTER_PARTS.map((part) => part.role))
    const ids = new Set(BEE_CHARACTER_PARTS.map((part) => part.id))

    expect(ids.size).toBe(BEE_CHARACTER_PARTS.length)
    expect(roles).toEqual(
      new Set(['abdomen', 'thorax', 'head', 'stripe', 'eye', 'antenna', 'leg', 'wing', 'pollen-basket']),
    )
  })

  it('flaps wings in normal motion and freezes them for reduced motion', () => {
    const first = getBeeWingPose(0.1, false)
    const later = getBeeWingPose(0.2, false)
    const reduced = getBeeWingPose(0.2, true)

    expect(first.leftZ).not.toBeCloseTo(later.leftZ)
    expect(first.rightZ).not.toBeCloseTo(later.rightZ)
    expect(reduced.leftZ).toBeCloseTo(-0.46)
    expect(reduced.rightZ).toBeCloseTo(0.46)
  })

  it('keeps whole-bee pose tied to flight state', () => {
    const pose = getBeeBodyPose(
      bee({
        heading: Math.PI / 2,
        turnRate: 1.2,
        velocity: { x: 4, y: 1, z: 0 },
      }),
      false,
    )

    expect(pose.yaw).toBeCloseTo(Math.PI / 2)
    expect(pose.bank).toBeLessThan(0)
    expect(pose.pitch).toBeLessThan(0)
  })

  it('uses a stable level pose for reduced motion', () => {
    const pose = getBeeBodyPose(
      bee({
        heading: Math.PI / 2,
        turnRate: 1.2,
        velocity: { x: 4, y: 1, z: 0 },
      }),
      true,
    )

    expect(pose.yaw).toBeCloseTo(Math.PI / 2)
    expect(pose.bank).toBe(0)
    expect(pose.pitch).toBe(0)
  })
})

it('raises the abdomen in forward flight and banks less for a stationary pivot', () => {
  const pivot = getBeeBodyPose(bee({ turnRate: 1.4 }), false)
  const flying = getBeeBodyPose(bee({ turnRate: 1.4, velocity: { x: 0, y: 0, z: -7 } }), false)
  expect(flying.abdomenPitch).toBeGreaterThan(pivot.abdomenPitch)
  expect(Math.abs(flying.bank)).toBeGreaterThan(Math.abs(pivot.bank))
})

it('freezes all wing axes and keeps the legs and abdomen still in reduced motion', () => {
  expect(getBeeWingPose(0, true)).toEqual(getBeeWingPose(0.7, true))
  expect(getBeeBodyPose(bee(), true)).toEqual(
    getBeeBodyPose(bee({ turnRate: 2, velocity: { x: 0, y: 3, z: -8 } }), true),
  )
})

it('blinks briefly in the portrait and keeps eyes open in flight or reduced motion', () => {
  expect(getBeeEyeOpenness(0, true, false)).toBe(1)
  expect(getBeeEyeOpenness(3, true, false)).toBeLessThan(0.1)
  expect(getBeeEyeOpenness(3.2, true, false)).toBe(1)
  expect(getBeeEyeOpenness(3, true, true)).toBe(1)
  expect(getBeeEyeOpenness(3, false, false)).toBe(1)
})
