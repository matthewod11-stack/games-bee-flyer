import {
  BEE_ACCELERATION,
  BEE_ASCEND_SPEED,
  BEE_CAPACITY,
  BEE_DESCEND_SPEED,
  BEE_DRAG,
  BEE_INITIAL_HEADING,
  BEE_MAX_ALTITUDE,
  BEE_MAX_SPEED,
  BEE_MIN_ALTITUDE,
  BEE_REVERSE_SPEED,
  BEE_START_POSITION,
  BEE_TURN_ACCELERATION,
  BEE_TURN_DRAG,
  BEE_TURN_RATE,
  COLLISION_COOLDOWN_SECONDS,
  COLLISION_SPILL_AMOUNT,
  DELIVERY_SECONDS,
} from './constants'
import { flightLimits, nearLaunch } from './metricFlight'
import { firstLight } from './firstLight'
import { backyardLevel } from './level'
import {
  clamp,
  clampHorizontalSpeed,
  clampVec3,
  distance,
  headingForward,
  insideAabb,
  normalizeMove,
  pushPointOutOfAabb,
  scale,
  wrapAngleRadians,
} from './math'
import type { BackyardLevel, GameEvent, GameState, GameUpdateInput } from './types'

function cloneLevel(level: BackyardLevel): BackyardLevel {
  return {
    ...(level.flight && { flight: level.flight }),
    bounds: {
      min: { ...level.bounds.min },
      max: { ...level.bounds.max },
    },
    pollen: level.pollen.map((pollen) => ({ ...pollen, position: { ...pollen.position } })),
    flowers: level.flowers.map((flower) => ({ ...flower, position: { ...flower.position } })),
    obstacles: level.obstacles.map((obstacle) => ({
      ...obstacle,
      position: { ...obstacle.position },
      halfExtents: { ...obstacle.halfExtents },
    })),
  }
}

export function createInitialGameState(level: BackyardLevel = firstLight): GameState {
  return {
    flow: 'start',
    bee: {
      position: { ...(level.flight?.origin ?? BEE_START_POSITION) },
      velocity: { x: 0, y: 0, z: 0 },
      heading: level.flight?.heading ?? BEE_INITIAL_HEADING,
      turnRate: 0,
      assistedHover: true,
      carriedPollen: 0,
      capacity: BEE_CAPACITY,
      collisionCooldown: 0,
    },
    level: cloneLevel(level),
    score: 0,
    lastEvent: null,
  }
}

export function startGame(state: GameState): GameState {
  return { ...state, flow: 'playing' }
}

export function setPaused(state: GameState, paused: boolean): GameState {
  if (paused && state.flow === 'playing') return { ...state, flow: 'paused' }
  if (!paused && state.flow === 'paused') return { ...state, flow: 'playing' }
  return state
}

function recordEvent(current: GameEvent | null, next: GameEvent): GameEvent {
  return current ?? next
}

function sameVec3(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z
}

function sameBee(a: GameState['bee'], b: GameState['bee']): boolean {
  return (
    sameVec3(a.position, b.position) &&
    sameVec3(a.velocity, b.velocity) &&
    a.heading === b.heading &&
    a.turnRate === b.turnRate &&
    a.assistedHover === b.assistedHover &&
    a.clearedBoard === b.clearedBoard &&
    a.carriedPollen === b.carriedPollen &&
    a.capacity === b.capacity &&
    a.collisionCooldown === b.collisionCooldown
  )
}

// Integrate dv/dt = rate * (target - v) over this frame. Sampling only the
// end velocity made stopping distance depend on how fast the scene rendered.
function response(value: number, target: number, rate: number, dt: number) {
  const delta = (target - value) * -Math.expm1(-rate * dt)
  const end = value + delta
  return {
    end: dt > 0 && target === 0 && Math.abs(end) < 0.0001 ? 0 : end,
    travel: target * dt - delta / rate,
  }
}

function approachLimit(state: GameState, forward: { x: number; z: number }) {
  if (!state.bee.carriedPollen) return BEE_MAX_SPEED
  let limit = BEE_MAX_SPEED
  const from = state.bee.position
  for (const flower of state.level.flowers) {
    if (flower.completed) continue
    const dx = flower.position.x - from.x
    const dz = flower.position.z - from.z
    const along = forward.x * dx + forward.z * dz
    const across = forward.x * dz - forward.z * dx
    // Brake only on an intersecting approach. No steering or pull toward the center.
    if (Math.hypot(across, flower.position.y - from.y) > flower.radius) continue
    if (along < 0 && distance(from, flower.position) > flower.radius) continue
    limit = Math.min(limit, Math.max(1.6, along * 1.45))
  }
  return limit
}

export function updateGame(state: GameState, input: GameUpdateInput): GameState {
  if (input.actions.reset) {
    if (!state.level.flight) return createInitialGameState(backyardLevel)
    return createInitialGameState({
      ...state.level,
      pollen: state.level.pollen.map((p) => ({ ...p, collected: false })),
      flowers: state.level.flowers.map((f) => ({ ...f, deliveredPollen: 0, deliveryProgress: 0, completed: false })),
    })
  }
  if (state.flow !== 'playing') return state.lastEvent ? { ...state, lastEvent: null } : state
  if (input.actions.pause) return { ...setPaused(state, true), lastEvent: null }

  const dt = Number.isFinite(input.dt) ? clamp(input.dt, 0, 0.05) : 0
  const move = normalizeMove(input.actions.move.x, input.actions.move.y)
  const launch = state.level.flight
  const departing = launch && nearLaunch(state.bee, launch)
  if (departing) {
    move.x = 0
    move.y = Math.max(0, move.y)
  }
  const hasTurnInput = move.x !== 0
  const hasThrustInput = move.y !== 0
  const hasVerticalInput = !departing && (input.actions.ascend || input.actions.descend)
  const hasFlightInput = hasTurnInput || hasThrustInput || hasVerticalInput
  const assistedHover = state.bee.assistedHover && !hasFlightInput
  const turn = response(
    state.bee.turnRate,
    move.x * BEE_TURN_RATE,
    hasTurnInput ? BEE_TURN_ACCELERATION : BEE_TURN_DRAG,
    dt,
  )
  const heading = wrapAngleRadians(state.bee.heading + turn.travel)
  const forward = headingForward(state.bee.heading + turn.travel / 2)
  const metric = launch && flightLimits(state, launch, forward, hasVerticalInput)
  const topSpeed = metric?.speed ?? BEE_MAX_SPEED
  const thrustSpeed =
    move.y > 0
      ? Math.min(move.y * topSpeed, metric?.limit ?? approachLimit(state, forward))
      : move.y * (metric ? metric.speed * 0.45 : BEE_REVERSE_SPEED)
  const rate = hasThrustInput ? BEE_ACCELERATION : BEE_DRAG
  const desiredLift = !hasVerticalInput
    ? (metric?.lift ?? 0)
    : input.actions.descend
      ? -(metric?.vertical ?? BEE_DESCEND_SPEED)
      : (metric?.vertical ?? BEE_ASCEND_SPEED)
  const floor = launch ? state.level.bounds.min.y : BEE_MIN_ALTITUDE
  const x = response(state.bee.velocity.x, forward.x * thrustSpeed, rate, dt)
  const z = response(state.bee.velocity.z, forward.z * thrustSpeed, rate, dt)
  const y = response(state.bee.velocity.y, desiredLift, hasVerticalInput ? 14 : 20, dt)
  const velocity = clampHorizontalSpeed({ x: x.end, y: y.end, z: z.end }, BEE_MAX_SPEED)
  const maxBounds = {
    ...state.level.bounds.max,
    y: Math.min(state.level.bounds.max.y, BEE_MAX_ALTITUDE),
  }

  let bee = {
    ...state.bee,
    heading,
    turnRate: turn.end,
    assistedHover,
    velocity,
    position: clampVec3(
      {
        x: state.bee.position.x + x.travel,
        y: state.bee.position.y + y.travel,
        z: state.bee.position.z + z.travel,
      },
      state.level.bounds.min,
      maxBounds,
    ),
    collisionCooldown: Math.max(0, state.bee.collisionCooldown - dt),
  }
  bee.position.y = clamp(bee.position.y, floor, BEE_MAX_ALTITUDE)

  if (launch && !nearLaunch(bee, launch)) bee.clearedBoard = true

  let level = state.level
  let score = state.score
  let lastEvent: GameEvent | null = null

  const hit = level.obstacles.find((obstacle) => insideAabb(bee.position, obstacle.position, obstacle.halfExtents))
  if (hit) {
    const canSpill = bee.collisionCooldown <= 0
    const spilled = canSpill ? Math.min(COLLISION_SPILL_AMOUNT, bee.carriedPollen) : 0
    bee = {
      ...bee,
      carriedPollen: bee.carriedPollen - spilled,
      turnRate: bee.turnRate * 0.25,
      collisionCooldown: canSpill ? COLLISION_COOLDOWN_SECONDS : bee.collisionCooldown,
      velocity: scale(bee.velocity, -0.28),
      position: clampVec3(
        pushPointOutOfAabb(bee.position, hit.position, hit.halfExtents, {
          min: state.level.bounds.min,
          max: maxBounds,
        }),
        state.level.bounds.min,
        maxBounds,
      ),
    }
    bee.position.y = clamp(bee.position.y, floor, BEE_MAX_ALTITUDE)
    if (spilled > 0) {
      lastEvent = recordEvent(lastEvent, { type: 'collision-spill', obstacleId: hit.id, spilled })
    }
  }

  const pollenIndex = level.pollen.findIndex(
    (pollen) => !pollen.collected && distance(bee.position, pollen.position) <= pollen.radius,
  )
  if (pollenIndex >= 0 && bee.carriedPollen < bee.capacity) {
    const pollen = level.pollen[pollenIndex]
    level = {
      ...level,
      pollen: level.pollen.map((item, index) => (index === pollenIndex ? { ...item, collected: true } : item)),
    }
    const amount = Math.min(pollen.value, bee.capacity - bee.carriedPollen)
    bee = { ...bee, carriedPollen: bee.carriedPollen + amount }
    lastEvent = recordEvent(lastEvent, { type: 'pollen-collected', pollenId: pollen.id, amount })
  }

  const flowerIndex = level.flowers.findIndex(
    (flower) => !flower.completed && bee.carriedPollen > 0 && distance(bee.position, flower.position) <= flower.radius,
  )
  if (flowerIndex >= 0) {
    const flower = level.flowers[flowerIndex]
    const nextProgress = clamp(flower.deliveryProgress + dt / DELIVERY_SECONDS, 0, 1)
    const shouldDeliver = nextProgress >= 1
    const delivered = shouldDeliver ? Math.min(bee.carriedPollen, flower.requiredPollen - flower.deliveredPollen) : 0
    const deliveredPollen = flower.deliveredPollen + delivered
    const completed = deliveredPollen >= flower.requiredPollen
    if (delivered > 0) {
      bee = { ...bee, carriedPollen: bee.carriedPollen - delivered }
    }
    if (completed && !flower.completed) {
      score += flower.score
      lastEvent = recordEvent(lastEvent, { type: 'flower-completed', flowerId: flower.id, score: flower.score })
    }
    level = {
      ...level,
      flowers: level.flowers.map((item, index) =>
        index === flowerIndex
          ? {
              ...item,
              deliveryProgress: shouldDeliver ? 0 : nextProgress,
              deliveredPollen,
              completed,
            }
          : { ...item, deliveryProgress: 0 },
      ),
    }
  } else {
    const hasDeliveryProgress = level.flowers.some((flower) => flower.deliveryProgress !== 0)
    if (hasDeliveryProgress) {
      level = {
        ...level,
        flowers: level.flowers.map((flower) =>
          flower.deliveryProgress === 0 ? flower : { ...flower, deliveryProgress: 0 },
        ),
      }
    }
  }

  // Five pickups serve eight deliveries, and collisions can spill a load.
  if (
    bee.carriedPollen === 0 &&
    level.pollen.length > 0 &&
    level.pollen.every((item) => item.collected) &&
    level.flowers.some((flower) => !flower.completed)
  ) {
    level = { ...level, pollen: level.pollen.map((item) => ({ ...item, collected: false })) }
  }

  if (sameBee(bee, state.bee) && level === state.level && score === state.score && lastEvent === state.lastEvent) {
    return state
  }

  return { ...state, bee, level, score, lastEvent }
}

// A slow render should not slow the simulation to a single 50 ms step.
// Limit catch-up on tab resume, and keep one-shot events until publication.
export function advanceFlight(state: GameState, input: GameUpdateInput): GameState {
  if (!Number.isFinite(input.dt) || input.dt <= 0.05 || input.actions.pause || input.actions.reset) {
    return updateGame(state, input)
  }
  const duration = Math.min(input.dt, 0.25)
  const steps = Math.ceil(duration / 0.05)
  const frame = { actions: input.actions, dt: duration / steps }
  let next = state
  let lastEvent: GameEvent | null = null
  for (let i = 0; i < steps; i++) {
    next = updateGame(next, frame)
    lastEvent = next.lastEvent ?? lastEvent
  }
  return next.lastEvent === lastEvent ? next : { ...next, lastEvent }
}
