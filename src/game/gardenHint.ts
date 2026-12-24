import { distance, wrapAngleRadians } from './math'
import type { GameState } from './types'

export function gardenHint({ bee, level }: Pick<GameState, 'bee' | 'level'>) {
  const flowers = level.flowers.filter((f) => !f.completed)
  if (!flowers.length) return 'Garden pollinated! Keep exploring or pause to fly again.'
  const carrying = bee.carriedPollen > 0
  const pollen = level.pollen.filter((p) => !p.collected)
  const items = carrying ? flowers : pollen
  const target = items.sort((a, b) => distance(bee.position, a.position) - distance(bee.position, b.position))[0]
  if (!target) return null
  const p = bee.position
  const dx = target.position.x - p.x
  const dy = target.position.y - p.y
  const dz = target.position.z - p.z
  const bearing = wrapAngleRadians(Math.atan2(dx, -dz) - bee.heading)
  const name = 'species' in target ? target.species : 'Pollen'
  const range = Math.hypot(dx, dy, dz)
  const label = range >= 1 ? range.toFixed(1) + ' m' : Math.round(range * 100) + ' cm'
  if (Math.abs(dy) > Math.max(target.radius * 0.8, Math.hypot(dx, dz) * 0.35)) {
    return (dy > 0 ? 'Rise' : 'Dive') + ' · ' + name + ' · ' + label
  }
  const turn = Math.abs(bearing) < 0.18 ? 'Ahead' : bearing > 0 ? 'Turn right' : 'Turn left'
  return turn + ' · ' + name + ' · ' + label
}
