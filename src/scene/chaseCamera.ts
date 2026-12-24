import { clamp } from '../game/math'
import type { BeeState, Vec3 } from '../game/types'

const BASE_DISTANCE = 5.8
const BASE_HEIGHT = 2.35
const LOOK_AHEAD = 3.2
const LOOK_HEIGHT = 0.05
const MIN_CAMERA_SENSITIVITY = 0.5
const MAX_CAMERA_SENSITIVITY = 1.5
const MIN_FOLLOW_RATE = 4.2
const MAX_FOLLOW_RATE = 8.5

export type ChaseCameraFrame = {
  position: Vec3
  lookAt: Vec3
  followRate: number
}

function getSafeSensitivity(cameraSensitivity: number): number {
  const sensitivity = Number.isFinite(cameraSensitivity) ? cameraSensitivity : 1
  return clamp(sensitivity, MIN_CAMERA_SENSITIVITY, MAX_CAMERA_SENSITIVITY)
}

function getFollowRate(sensitivity: number): number {
  const sensitivityRange = MAX_CAMERA_SENSITIVITY - MIN_CAMERA_SENSITIVITY
  const followRateRange = MAX_FOLLOW_RATE - MIN_FOLLOW_RATE
  const sensitivityRatio = (sensitivity - MIN_CAMERA_SENSITIVITY) / sensitivityRange
  return MIN_FOLLOW_RATE + sensitivityRatio * followRateRange
}

function getHorizontalSpeed(bee: BeeState): number {
  const speed = Math.hypot(bee.velocity.x, bee.velocity.z)
  return Number.isFinite(speed) ? speed : 0
}

export function getChaseCameraFrame(bee: BeeState, cameraSensitivity: number): ChaseCameraFrame {
  return getChaseCameraFrameInto(bee, cameraSensitivity, {
    position: { x: 0, y: 0, z: 0 },
    lookAt: { x: 0, y: 0, z: 0 },
    followRate: 0,
  })
}

export function getChaseCameraFrameInto(
  bee: BeeState,
  cameraSensitivity: number,
  out: ChaseCameraFrame,
): ChaseCameraFrame {
  const sensitivity = getSafeSensitivity(cameraSensitivity)
  const heading = Number.isFinite(bee.heading) ? bee.heading : 0
  const forwardX = Math.sin(heading)
  const forwardZ = -Math.cos(heading)
  const speed = getHorizontalSpeed(bee)
  const speedPullback = clamp(speed / 8, 0, 1) * 0.8
  const distance = BASE_DISTANCE + speedPullback
  const height = BASE_HEIGHT + speedPullback * 0.35
  const followRate = getFollowRate(sensitivity)

  out.position.x = bee.position.x - forwardX * distance
  out.position.y = bee.position.y + height
  out.position.z = bee.position.z - forwardZ * distance
  out.lookAt.x = bee.position.x + forwardX * LOOK_AHEAD
  out.lookAt.y = bee.position.y + LOOK_HEIGHT
  out.lookAt.z = bee.position.z + forwardZ * LOOK_AHEAD
  out.followRate = followRate

  return out
}
