import { clamp, distance, headingForward } from './math'
import type { BeeState, GameState, Vec3 } from './types'

export type Launch = { origin: Vec3; heading: number; board: number }

export function alongBoard(position: Vec3, launch: Launch) {
  const f = headingForward(launch.heading)
  return (position.x - launch.origin.x) * f.x + (position.z - launch.origin.z) * f.z
}

export function smooth(t: number) {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

export function nearLaunch(bee: BeeState, flight: Launch) {
  return (
    !bee.clearedBoard &&
    distance(bee.position, flight.origin) < flight.board + 0.09 &&
    alongBoard(bee.position, flight) < flight.board + 0.03
  )
}

// Distances in metres. Keep the existing velocity response, but blend from
// precision flight close to a flower into faster sustained flight in open air.
export function flightLimits(state: GameState, launch: Launch, forward: { x: number; z: number }, lifting: boolean) {
  const { position: p, carriedPollen } = state.bee
  const progress = alongBoard(p, launch)
  const first = state.level.flowers[0]
  const nearest = Math.min(...state.level.flowers.map((f) => distance(p, f.position)))
  const board = nearLaunch(state.bee, launch)
  const speed = board ? 0.245 : 0.235 + 2.05 * smooth((nearest - 0.14) / 0.92)
  let limit = speed
  let lift = 0
  if (first && !first.completed && !lifting && progress > 0.1 && distance(p, launch.origin) < 0.59) {
    const rise = smooth((progress - 0.11) / 0.265)
    lift = clamp((launch.origin.y + rise * (first.position.y - launch.origin.y) - p.y) * 13, -0.18, 0.18)
  }
  if (carriedPollen && !lifting) {
    for (const flower of state.level.flowers) {
      if (flower.completed) continue
      const dx = flower.position.x - p.x,
        dz = flower.position.z - p.z
      const along = forward.x * dx + forward.z * dz
      const across = forward.x * dz - forward.z * dx
      if (Math.hypot(across, flower.position.y - p.y) > flower.radius || along < 0) continue
      limit = Math.min(limit, Math.max(0, (along - flower.radius * 0.56) * 5))
    }
  }
  return { speed, limit, lift, vertical: 0.19 + 0.52 * speed }
}
