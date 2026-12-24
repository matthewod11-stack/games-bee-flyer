import { expect, it } from 'vitest'
import { createEmptyActions } from '../input/actions'
import { createInitialGameState, startGame, updateGame } from './simulation'
import type { BackyardLevel } from './types'

// Synthetic corridor isolates the launch and hover rules.
const level: BackyardLevel = {
  flight: { origin: { x: 0, y: 0.49, z: 1 }, heading: 0, board: 0.25 },
  bounds: { min: { x: -2, y: 0.04, z: -4 }, max: { x: 2, y: 4, z: 2 } },
  obstacles: [],
  pollen: [{ id: 'dust', position: { x: 0, y: 0.59, z: 0.54 }, radius: 0.023, value: 1, collected: false }],
  flowers: [
    {
      id: 'one',
      species: 'Poppy',
      position: { x: 0, y: 0.59, z: 0.49 },
      radius: 0.086,
      requiredPollen: 1,
      tier: 1,
      deliveredPollen: 0,
      deliveryProgress: 0,
      score: 100,
      completed: false,
    },
  ],
}
for (const hz of [20, 60, 120]) {
  it('flies out and settles at a real-scale flower at ' + hz + ' Hz', () => {
    let s = startGame(createInitialGameState(level))
    const actions = createEmptyActions()
    actions.move.y = 1
    for (let i = 0; i < 5 * hz; i++) {
      s = updateGame(s, { dt: 1 / hz, actions })
      if (s.bee.position.z > 0.9) expect(s.bee.position.y).toBeCloseTo(0.49, 4)
      if (s.bee.carriedPollen) actions.move.y = 0
    }
    expect(s.score).toBe(100)
    expect(s.bee.carriedPollen).toBe(0)
    expect(s.level.flowers[0].completed).toBe(true)
    expect(level.flowers[0].completed).toBe(false)
  })
}
it('supports steering, climbing, pausing and resetting a metric flight', () => {
  let s = startGame(createInitialGameState(level))
  const actions = createEmptyActions()
  actions.move.y = 1
  for (let i = 0; i < 30; i++) s = updateGame(s, { dt: 0.05, actions })
  actions.move.x = 1
  actions.ascend = true
  for (let i = 0; i < 15; i++) s = updateGame(s, { dt: 0.05, actions })
  expect(s.bee.heading).toBeGreaterThan(0.5)
  expect(s.bee.position.y).toBeGreaterThan(0.62)
  const paused = updateGame(s, { dt: 0.05, actions: { ...actions, pause: true } })
  expect(updateGame(paused, { dt: 0.05, actions }).bee).toEqual(s.bee)
  const reset = updateGame(s, { dt: 0.05, actions: { ...actions, reset: true } })
  expect(reset.bee.position).toEqual(level.flight!.origin)
  expect(reset.flow).toBe('start')
})

it('keeps free steering on a return through the launch area', () => {
  let s = startGame(createInitialGameState(level))
  const actions = createEmptyActions()
  actions.move.y = 1
  for (let i = 0; i < 35; i++) s = updateGame(s, { dt: 0.05, actions })
  s.bee.position = { ...level.flight!.origin }
  actions.move = { x: 1, y: 0 }
  expect(updateGame(s, { dt: 0.05, actions }).bee.turnRate).toBeGreaterThan(0)
})
