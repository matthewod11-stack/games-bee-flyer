export type Vec3 = {
  x: number
  y: number
  z: number
}

export type MoveAction = {
  x: number
  y: number
}

export type InputActions = {
  move: MoveAction
  ascend: boolean
  descend: boolean
  pause: boolean
  confirm: boolean
  back: boolean
  reset: boolean
}

export type GameFlow = 'start' | 'playing' | 'paused' | 'controller-setup'

export type BeeState = {
  position: Vec3
  velocity: Vec3
  heading: number
  turnRate: number
  assistedHover: boolean
  clearedBoard?: boolean
  carriedPollen: number
  capacity: number
  collisionCooldown: number
}

export type PollenCluster = {
  id: string
  position: Vec3
  radius: number
  value: number
  collected: boolean
}

export type FlowerTier = 1 | 2 | 3

export type FlowerTarget = {
  id: string
  species: string
  tier: FlowerTier
  position: Vec3
  radius: number
  requiredPollen: number
  deliveredPollen: number
  deliveryProgress: number
  score: number
  completed: boolean
}

export type Obstacle = {
  id: string
  label: string
  position: Vec3
  halfExtents: Vec3
}

export type BackyardLevel = {
  flight?: import('./metricFlight').Launch
  bounds: {
    min: Vec3
    max: Vec3
  }
  pollen: PollenCluster[]
  flowers: FlowerTarget[]
  obstacles: Obstacle[]
}

export type GameEvent =
  | { type: 'pollen-collected'; pollenId: string; amount: number }
  | { type: 'flower-completed'; flowerId: string; score: number }
  | { type: 'collision-spill'; obstacleId: string; spilled: number }

export type GameState = {
  flow: GameFlow
  bee: BeeState
  level: BackyardLevel
  score: number
  lastEvent: GameEvent | null
}

export type GameUpdateInput = {
  dt: number
  actions: InputActions
}
