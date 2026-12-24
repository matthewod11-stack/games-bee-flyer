import { it, expect } from 'vitest'
import { createInitialGameState, startGame, updateGame } from './simulation'
import { wrapAngleRadians, clamp, distance } from './math'
import { createEmptyActions } from '../input/actions'
for (const hz of [20, 60, 120]) {
  it('steers through the garden at ' + hz + ' Hz', () => {
    let state = startGame(createInitialGameState())
    const reference = state.level
    expect(reference.flight).toBeTruthy()
    for (let i = 0; i < 4; i++) {
      const destination = reference.flowers[i]
      const source = reference.pollen[[0, 1, 3, 4][i]]
      for (let frame = 0; frame < hz * 18; frame++) {
        const bee = state.bee,
          p = bee.position
        const target = bee.carriedPollen ? destination : source
        const { x, y, z } = target.position
        const a = createEmptyActions()
        if (i === 0) a.move.y = bee.carriedPollen ? 0 : 1
        else if (!bee.carriedPollen || distance(p, destination.position) > destination.radius * 0.96) {
          const turn = wrapAngleRadians(Math.atan2(x - p.x, p.z - z) - bee.heading)
          a.move.x = clamp(turn * 2.2, -1, 1)
          a.move.y = Math.abs(turn) < 0.24 ? 1 : 0
          a.ascend = p.y < y - 0.038
          a.descend = p.y > y + 0.038
        }
        state = updateGame(state, { actions: a, dt: 1 / hz })
        if (state.level.flowers[i].completed) break
      }

      expect(state.level.flowers[i].completed).toBeTruthy()
    }
    expect(state.score).toBe(700)
  })
}
