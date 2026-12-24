import { expect, it } from 'vitest'
import { createEmptyActions } from '../input/actions'
import { advanceFlight, createInitialGameState, startGame, updateGame } from './simulation'

it('integrates a slow frame in bounded steps and caps long tab stalls', () => {
  const s = startGame(createInitialGameState())
  const actions = createEmptyActions()
  actions.move.y = 1
  let next = s
  for (let i = 0; i < 5; ++i) next = updateGame(next, { dt: 0.05, actions })
  expect(advanceFlight(s, { dt: 0.25, actions })).toEqual(next)
  expect(advanceFlight(s, { dt: 8, actions })).toEqual(next)
})
it('retains the pickup event until a slow frame reaches the HUD', () => {
  const s = startGame(createInitialGameState())
  s.level.pollen[0].position = { ...s.bee.position }
  const next = advanceFlight(s, { dt: 0.2, actions: createEmptyActions() })
  expect(next.lastEvent?.type).toBe('pollen-collected')
  expect(next.bee.carriedPollen).toBe(1)
})
