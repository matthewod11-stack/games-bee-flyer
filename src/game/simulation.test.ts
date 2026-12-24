import { describe, expect, it } from 'vitest'
import { BEE_MAX_SPEED } from './constants'
import { headingForward, insideAabb, wrapAngleRadians } from './math'
import { createInitialGameState as createGame, setPaused, updateGame } from './simulation'
import { backyardLevel } from './level'
import type { GameUpdateInput, InputActions } from './types'

// Retain the original course as a fixed fixture for legacy physics and collision tests.
const createInitialGameState = () => createGame(backyardLevel)

const idleActions: InputActions = {
  move: { x: 0, y: 0 },
  ascend: false,
  descend: false,
  pause: false,
  confirm: false,
  back: false,
  reset: false,
}

function input(actions: Partial<InputActions> = {}, dt = 0.016): GameUpdateInput {
  return {
    dt,
    actions: {
      ...idleActions,
      ...actions,
      move: actions.move ?? idleActions.move,
    },
  }
}

function horizontalSpeed(state: ReturnType<typeof createInitialGameState>): number {
  return Math.hypot(state.bee.velocity.x, state.bee.velocity.z)
}

describe('game simulation', () => {
  it('starts with controller-first free-flight defaults', () => {
    const state = createInitialGameState()

    expect(state.bee.carriedPollen).toBe(0)
    expect(state.bee.capacity).toBe(5)
    expect(state.score).toBe(0)
    expect(state.flow).toBe('start')
    expect(state.level.pollen).toHaveLength(5)
    expect(state.level.flowers).toHaveLength(4)
    expect(state.level.obstacles).toHaveLength(5)
    expect(new Set(state.level.pollen.map((pollen) => pollen.id)).size).toBe(state.level.pollen.length)
    expect(new Set(state.level.flowers.map((flower) => flower.id)).size).toBe(state.level.flowers.length)
    expect(new Set(state.level.obstacles.map((obstacle) => obstacle.id)).size).toBe(state.level.obstacles.length)
    expect(state.level.flowers.map((flower) => flower.species)).toEqual([
      'California poppy',
      'Hummingbird sage',
      'California buckwheat',
      'Silver bush lupine',
    ])
  })

  it('starts with explicit third-person flight state', () => {
    const state = createInitialGameState()

    expect(state.bee.heading).toBe(0)
    expect(state.bee.turnRate).toBe(0)
    expect(state.bee.assistedHover).toBe(true)
  })

  it('derives forward direction from bee heading', () => {
    expect(headingForward(0)).toEqual({ x: 0, z: -1 })
    expect(headingForward(Math.PI / 2).x).toBeCloseTo(1)
    expect(headingForward(Math.PI / 2).z).toBeCloseTo(0)
    expect(headingForward(Math.PI).x).toBeCloseTo(0)
    expect(headingForward(Math.PI).z).toBeCloseTo(1)
  })

  it('wraps heading into the negative-pi to pi range', () => {
    const wrappedLargeAngle = wrapAngleRadians(1e20)

    expect(Number.isFinite(wrappedLargeAngle)).toBe(true)
    expect(wrappedLargeAngle).toBeGreaterThan(-Math.PI)
    expect(wrappedLargeAngle).toBeLessThanOrEqual(Math.PI)
    expect(wrapAngleRadians(Math.PI)).toBe(Math.PI)
    expect(wrapAngleRadians(-Math.PI)).toBe(Math.PI)
    expect(wrapAngleRadians(Math.PI + 0.25)).toBeCloseTo(-Math.PI + 0.25)
    expect(wrapAngleRadians(-Math.PI - 0.25)).toBeCloseTo(Math.PI - 0.25)
    expect(wrapAngleRadians(0.75)).toBeCloseTo(0.75)
    expect(wrapAngleRadians(Number.POSITIVE_INFINITY)).toBe(0)
    expect(wrapAngleRadians(Number.NaN)).toBe(0)
  })

  it('turns the bee heading with horizontal flight input', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }
    const next = updateGame(state, input({ move: { x: 1, y: 0 } }, 0.25))

    expect(next.bee.heading).toBeGreaterThan(state.bee.heading)
    expect(next.bee.turnRate).toBeGreaterThan(0)
    expect(next.bee.assistedHover).toBe(false)
  })

  it('thrusts forward along the current bee heading', () => {
    const state = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      bee: {
        ...createInitialGameState().bee,
        heading: Math.PI / 2,
        assistedHover: false,
      },
    }

    const next = updateGame(state, input({ move: { x: 0, y: 1 } }, 0.25))

    expect(next.bee.velocity.x).toBeGreaterThan(0)
    expect(Math.abs(next.bee.velocity.z)).toBeLessThan(0.001)
    expect(next.bee.position.x).toBeGreaterThan(state.bee.position.x)
  })

  it('brakes into limited reverse drift along bee heading', () => {
    const state = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      bee: {
        ...createInitialGameState().bee,
        heading: 0,
        assistedHover: false,
      },
    }

    const next = updateGame(state, input({ move: { x: 0, y: -1 } }, 0.5))

    expect(next.bee.velocity.z).toBeGreaterThan(0)
    expect(horizontalSpeed(next)).toBeLessThan(BEE_MAX_SPEED / 2)
  })

  it('keeps assisted hover until the first meaningful flight input', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }

    const idle = updateGame(state, input({}, 0.5))
    const started = updateGame(state, input({ move: { x: 0, y: 1 } }, 0.1))

    expect(idle).toBe(state)
    expect(started.bee.assistedHover).toBe(false)
  })

  it('cushions a descent when the trigger is released', () => {
    const state = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      bee: {
        ...createInitialGameState().bee,
        assistedHover: false,
        position: { ...createInitialGameState().bee.position, y: 4 },
        velocity: { x: 0, y: -1, z: 0 },
      },
    }

    const next = updateGame(state, input({}, 0.5))

    expect(next.bee.position.y).toBeGreaterThan(state.bee.position.y - 0.05)
    expect(next.bee.position.y).toBeLessThan(state.bee.position.y)
    expect(Math.abs(next.bee.velocity.y)).toBeLessThan(Math.abs(state.bee.velocity.y))
  })

  it('uses right trigger lift to climb from hover', () => {
    const state = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      bee: {
        ...createInitialGameState().bee,
        assistedHover: false,
        position: { ...createInitialGameState().bee.position, y: 4 },
        velocity: { x: 0, y: -1, z: 0 },
      },
    }

    const next = updateGame(state, input({ ascend: true }, 0.5))

    expect(next.bee.velocity.y).toBeGreaterThan(0)
    expect(next.bee.position.y).toBeGreaterThan(state.bee.position.y)
  })

  it('uses left trigger as the only no-thrust descend input', () => {
    const base = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      bee: {
        ...createInitialGameState().bee,
        assistedHover: false,
        position: { ...createInitialGameState().bee.position, y: 4 },
      },
    }

    const hovering = updateGame(base, input({}, 0.5))
    const diving = updateGame(base, input({ descend: true }, 0.5))

    expect(hovering.bee.position.y).toBeCloseTo(base.bee.position.y)
    expect(diving.bee.velocity.y).toBeLessThan(hovering.bee.velocity.y)
    expect(diving.bee.position.y).toBeLessThan(hovering.bee.position.y)
  })

  it('does not move forward when the left stick is neutral', () => {
    const state = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      bee: {
        ...createInitialGameState().bee,
        assistedHover: true,
      },
    }

    const next = updateGame(state, input({}, 0.25))

    expect(next).toBe(state)
  })

  it('collects pollen up to capacity', () => {
    const state = createInitialGameState()
    const pollen = state.level.pollen[0]
    const nearPollen = {
      ...state,
      flow: 'playing' as const,
      bee: {
        ...state.bee,
        position: { ...pollen.position },
        carriedPollen: 4,
      },
    }

    const next = updateGame(nearPollen, input())

    expect(next.bee.carriedPollen).toBe(5)
    expect(next.level.pollen[0].collected).toBe(true)
  })

  it('fills delivery progress and scores when hovering near a flower', () => {
    const state = createInitialGameState()
    const flower = state.level.flowers[0]
    let next: ReturnType<typeof createInitialGameState> = {
      ...state,
      flow: 'playing' as const,
      bee: {
        ...state.bee,
        position: { ...flower.position },
        carriedPollen: flower.requiredPollen,
      },
    }

    for (let i = 0; i < 80; i += 1) {
      next = updateGame(next, input())
    }

    expect(next.level.flowers[0].deliveredPollen).toBe(flower.requiredPollen)
    expect(next.level.flowers[0].completed).toBe(true)
    expect(next.score).toBe(flower.score)
    expect(next.bee.carriedPollen).toBe(0)
  })

  it('spills pollen and records collision feedback when hitting an obstacle', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles[0]
    const colliding = {
      ...state,
      flow: 'playing' as const,
      bee: {
        ...state.bee,
        position: { ...obstacle.position },
        carriedPollen: 3,
      },
    }

    const next = updateGame(colliding, input())

    expect(next.bee.carriedPollen).toBe(2)
    expect(next.lastEvent?.type).toBe('collision-spill')
  })

  it('ignores pause from the start flow', () => {
    const state = createInitialGameState()

    const next = updateGame(state, input({ pause: true }))

    expect(next.flow).toBe('start')
  })

  it('does not resume from paused via updateGame pause input', () => {
    const state = { ...createInitialGameState(), flow: 'paused' as const }

    const next = updateGame(state, input({ pause: true }))

    expect(next.flow).toBe('paused')
  })

  it('toggles pause from playing state', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }
    const paused = updateGame(state, {
      dt: 0.016,
      actions: {
        move: { x: 0, y: 0 },
        ascend: false,
        descend: false,
        pause: true,
        confirm: false,
        back: false,
        reset: false,
      },
    })

    expect(paused.flow).toBe('paused')
  })

  it('preserves non-playing state identity when no transient event needs clearing', () => {
    const state = createInitialGameState()

    const next = updateGame(state, input())

    expect(next).toBe(state)
  })

  it('preserves playing state identity when idle in assisted hover', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }

    const next = updateGame(state, input())

    expect(next).toBe(state)
  })

  it('returns a new playing state when movement input changes the bee', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }

    const next = updateGame(state, input({ move: { x: 1, y: 0 } }))

    expect(next).not.toBe(state)
  })

  it('clears stale transient events from non-playing state', () => {
    const state = {
      ...createInitialGameState(),
      lastEvent: { type: 'pollen-collected' as const, pollenId: 'pollen-pool-shrub', amount: 1 },
    }

    const next = updateGame(state, input())

    expect(next).not.toBe(state)
    expect(next.lastEvent).toBeNull()
  })

  it('only pauses and resumes through valid flow transitions', () => {
    const start = createInitialGameState()
    const controllerSetup = { ...start, flow: 'controller-setup' as const }
    const paused = { ...start, flow: 'paused' as const }
    const playing = { ...start, flow: 'playing' as const }

    expect(setPaused(start, false).flow).toBe('start')
    expect(setPaused(controllerSetup, false).flow).toBe('controller-setup')
    expect(setPaused(paused, false).flow).toBe('playing')
    expect(setPaused(playing, true).flow).toBe('paused')
  })

  it('keeps sustained horizontal movement within max speed', () => {
    let next: ReturnType<typeof createInitialGameState> = { ...createInitialGameState(), flow: 'playing' as const }

    for (let i = 0; i < 120; i += 1) {
      next = updateGame(next, input({ move: { x: 1, y: 1 } }, 0.016))
    }

    expect(horizontalSpeed(next)).toBeLessThanOrEqual(BEE_MAX_SPEED)
  })

  it('treats non-finite dt as no elapsed time', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }

    const next = updateGame(state, input({ move: { x: 1, y: 1 } }, Number.NaN))

    expect(Number.isFinite(next.bee.position.x)).toBe(true)
    expect(Number.isFinite(next.bee.position.y)).toBe(true)
    expect(Number.isFinite(next.bee.position.z)).toBe(true)
    expect(next.bee.position).toEqual(state.bee.position)
  })

  it('sanitizes non-finite move input without moving unexpectedly', () => {
    const state = { ...createInitialGameState(), flow: 'playing' as const }

    const next = updateGame(state, input({ move: { x: Number.NaN, y: Number.POSITIVE_INFINITY } }))

    expect(Object.values(next.bee.position).every(Number.isFinite)).toBe(true)
    expect(Object.values(next.bee.velocity).every(Number.isFinite)).toBe(true)
    expect(next.bee.position).toEqual(state.bee.position)
  })

  it('pushes out of collision so cooldown expiry does not spill again while idle', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles[0]
    let next = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          position: { ...obstacle.position },
          carriedPollen: 3,
        },
      },
      input(),
    )

    expect(next.bee.carriedPollen).toBe(2)

    for (let i = 0; i < 60; i += 1) {
      next = updateGame(next, input({}, 0.05))
    }

    expect(next.bee.carriedPollen).toBe(2)
  })

  it('pushes out during collision cooldown without spilling again', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles[0]

    const next = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          position: { ...obstacle.position },
          carriedPollen: 3,
          collisionCooldown: 0.5,
        },
        lastEvent: { type: 'collision-spill' as const, obstacleId: obstacle.id, spilled: 1 },
      },
      input(),
    )

    expect(next.bee.carriedPollen).toBe(3)
    expect(next.lastEvent).toBeNull()
    expect(insideAabb(next.bee.position, obstacle.position, obstacle.halfExtents)).toBe(false)
  })

  it('resolves low obstacle collisions after altitude clamping', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles.find((item) => item.id === 'patio-chair')
    if (!obstacle) throw new Error('Expected patio-chair obstacle')

    const next = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          position: { x: 6, y: 0.8, z: 3 },
          carriedPollen: 2,
        },
      },
      input(),
    )

    expect(next.bee.carriedPollen).toBe(1)
    expect(next.lastEvent).toEqual({ type: 'collision-spill', obstacleId: obstacle.id, spilled: 1 })
    expect(insideAabb(next.bee.position, obstacle.position, obstacle.halfExtents)).toBe(false)
  })

  it('keeps the first event when collision and pollen pickup happen in one update', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles[0]
    const pollen = state.level.pollen[0]

    const next = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          position: { ...obstacle.position },
          carriedPollen: 1,
        },
        level: {
          ...state.level,
          pollen: state.level.pollen.map((item, index) =>
            index === 0 ? { ...item, position: { ...obstacle.position }, radius: 20, collected: false } : item,
          ),
        },
      },
      input(),
    )

    expect(next.bee.carriedPollen).toBe(1)
    expect(next.level.pollen[0].collected).toBe(true)
    expect(next.lastEvent).toEqual({ type: 'collision-spill', obstacleId: obstacle.id, spilled: 1 })
    expect(pollen.collected).toBe(false)
  })

  it('does not make carried pollen negative when colliding empty', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles[0]

    const next = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          position: { ...obstacle.position },
          carriedPollen: 0,
        },
      },
      input(),
    )

    expect(next.bee.carriedPollen).toBe(0)
    expect(next.lastEvent).toBeNull()
    expect(next.bee.collisionCooldown).toBeGreaterThan(0)
    expect(insideAabb(next.bee.position, obstacle.position, obstacle.halfExtents)).toBe(false)
  })

  it('keeps heading stable after a soft collision bump', () => {
    const state = createInitialGameState()
    const obstacle = state.level.obstacles[0]
    const heading = 1.2

    const next = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          heading,
          turnRate: 0.4,
          assistedHover: false,
          position: { ...obstacle.position },
          carriedPollen: 2,
        },
      },
      input({}, 0),
    )

    expect(next.bee.heading).toBeCloseTo(heading)
    expect(Math.abs(next.bee.turnRate)).toBeLessThan(0.4)
    expect(next.bee.carriedPollen).toBe(1)
  })

  it('clears stale events when pausing or updating non-playing flows', () => {
    const state = {
      ...createInitialGameState(),
      flow: 'playing' as const,
      lastEvent: { type: 'pollen-collected' as const, pollenId: 'old-pollen', amount: 1 },
    }
    const paused = updateGame(state, input({ pause: true }))
    const stillPaused = updateGame(paused, input())

    expect(paused.flow).toBe('paused')
    expect(paused.lastEvent).toBeNull()
    expect(stillPaused.flow).toBe('paused')
    expect(stillPaused.lastEvent).toBeNull()
  })

  it('reset returns a fresh state without mutating the previous one', () => {
    const state = createInitialGameState()
    const pollen = state.level.pollen[0]
    const changed = updateGame(
      {
        ...state,
        flow: 'playing' as const,
        bee: {
          ...state.bee,
          position: { ...pollen.position },
          carriedPollen: 4,
        },
      },
      input(),
    )

    const reset = updateGame(changed, input({ reset: true }))

    expect(changed.level.pollen[0].collected).toBe(true)
    expect(reset).not.toBe(changed)
    expect(reset.bee.carriedPollen).toBe(0)
    expect(reset.level.pollen[0].collected).toBe(false)
    expect(changed.level.pollen[0].collected).toBe(true)
  })
})

describe('first flight', () => {
  it.each([20, 30, 60, 120])('lets the player release on pickup and hover at %i fps', (fps) => {
    const dt = 1 / fps
    const forward = input({ move: { x: 0, y: 1 } }, dt)
    for (const reaction of [0, 0.15, 0.3, 0.6, 0.85]) {
      let state = createInitialGameState()
      state.flow = 'playing'
      for (let frame = 0; frame < fps * 2 && !state.bee.carriedPollen; frame++) {
        state = updateGame(state, forward)
      }
      expect(state.bee.carriedPollen).toBe(1)
      for (let frame = 0; frame < Math.round(reaction * fps); frame++) state = updateGame(state, forward)
      expect(state.score).toBe(0)
      for (let frame = 0; frame < fps * 1.5; frame++) state = updateGame(state, input({}, dt))
      expect(state.level.flowers.find((flower) => flower.id === 'flower-poppy')?.completed).toBe(true)
      expect(state.score).toBe(100)
      expect(state.bee.carriedPollen).toBe(0)
    }
  })

  it('renews an exhausted supply when flowers still need pollen', () => {
    const state = createInitialGameState()
    state.flow = 'playing'
    state.level.pollen.forEach((pollen) => {
      pollen.collected = true
    })
    const next = updateGame(state, input())
    expect(next.level.pollen.every((pollen) => !pollen.collected)).toBe(true)
    expect(state.level.pollen.every((pollen) => pollen.collected)).toBe(true)
    state.level.flowers.forEach((flower) => {
      flower.completed = true
    })
    expect(updateGame(state, input())).toBe(state)
  })
})

describe('flight response', () => {
  it.each([20, 30, 60, 120])('brakes to a repeatable hover at %i Hz', (hz) => {
    let state = createInitialGameState()
    state.flow = 'playing'
    state.bee.velocity = { x: 0, y: 3.8, z: -8 }
    const start = state.bee.position
    state = updateGame(state, input({}, 1 / hz))
    expect(state.bee.velocity.y).toBeGreaterThan(0)
    for (let i = 1; i < hz; i++) state = updateGame(state, input({}, 1 / hz))
    expect(start.z - state.bee.position.z).toBeCloseTo(0.67, 2)
    expect(state.bee.position.y - start.y).toBeCloseTo(0.19, 2)
    expect(horizontalSpeed(state)).toBeLessThan(0.001)
  })

  it('slows into a later flower with pollen and lets the player fly away', () => {
    const state = createInitialGameState()
    state.flow = 'playing'
    state.score = 100
    const target = state.level.flowers[3].position
    state.bee.position = { ...target, z: target.z + 2 }
    state.bee.carriedPollen = 1
    const forward = input({ move: { x: 0, y: 1 } }, 0.05)
    const approach = updateGame(state, forward)
    state.bee.heading = Math.PI
    const leaving = updateGame(state, forward)
    expect(horizontalSpeed(approach)).toBeLessThan(horizontalSpeed(leaving) * 0.6)
    expect(approach.bee.heading).toBe(0)
  })
})

it.each([20, 30, 60, 120])('makes a half-second full turn settle consistently at %i Hz', (hz) => {
  let state = createInitialGameState()
  state.flow = 'playing'
  for (let i = 0; i < hz / 2; i++) state = updateGame(state, input({ move: { x: 1, y: 0 } }, 1 / hz))
  for (let i = 0; i < hz; i++) state = updateGame(state, input({}, 1 / hz))
  expect((state.bee.heading * 180) / Math.PI).toBeCloseTo(97, 1)
  expect(state.bee.turnRate).toBe(0)
})
