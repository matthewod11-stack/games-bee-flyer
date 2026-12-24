import type { BeeState } from '../game/types'
import { flightHeadingToBeeYaw } from './beeOrientation'

export type BeeCharacterPartRole =
  | 'abdomen'
  | 'thorax'
  | 'head'
  | 'stripe'
  | 'eye'
  | 'antenna'
  | 'leg'
  | 'wing'
  | 'pollen-basket'

export type BeeCharacterPart = {
  id: string
  role: BeeCharacterPartRole
}

export type BeeWingPose = {
  twist: number
  leftZ: number
  rightZ: number
  leftY: number
  rightY: number
}

export type BeeBodyPose = {
  pitch: number
  yaw: number
  bank: number
  abdomenPitch: number
  tuck: number
}

export const BEE_CHARACTER_PARTS: BeeCharacterPart[] = [
  { id: 'abdomen', role: 'abdomen' },
  { id: 'thorax', role: 'thorax' },
  { id: 'head', role: 'head' },
  { id: 'abdomen-front-stripe', role: 'stripe' },
  { id: 'abdomen-mid-stripe', role: 'stripe' },
  { id: 'abdomen-rear-stripe', role: 'stripe' },
  { id: 'left-eye', role: 'eye' },
  { id: 'right-eye', role: 'eye' },
  { id: 'left-antenna', role: 'antenna' },
  { id: 'right-antenna', role: 'antenna' },
  { id: 'left-front-leg', role: 'leg' },
  { id: 'right-front-leg', role: 'leg' },
  { id: 'left-mid-leg', role: 'leg' },
  { id: 'right-mid-leg', role: 'leg' },
  { id: 'left-rear-leg', role: 'leg' },
  { id: 'right-rear-leg', role: 'leg' },
  { id: 'left-wing', role: 'wing' },
  { id: 'right-wing', role: 'wing' },
  { id: 'left-pollen-basket', role: 'pollen-basket' },
  { id: 'right-pollen-basket', role: 'pollen-basket' },
]

export function getBeeWingPose(elapsedTime: number, reducedMotion: boolean): BeeWingPose {
  // Sample a slowed stroke for display. Real wingbeats alias at screen refresh rates.
  const phase = elapsedTime * 67
  const sweep = reducedMotion ? 0.4 : 0.28 + 0.72 * Math.sin(phase)
  const lift = reducedMotion ? 0.46 : 0.32 + 0.32 * Math.cos(phase)
  return { twist: reducedMotion ? 0 : 0.22 * Math.cos(phase), leftZ: -lift, rightZ: lift, leftY: -sweep, rightY: sweep }
}

export function getBeeBodyPose(bee: BeeState, reducedMotion: boolean): BeeBodyPose {
  const yaw = flightHeadingToBeeYaw(bee.heading)
  if (reducedMotion) return { pitch: 0, yaw, bank: 0, abdomenPitch: 0, tuck: 0 }

  const forward = bee.velocity.x * Math.sin(bee.heading) - bee.velocity.z * Math.cos(bee.heading)
  const tuck = Math.min(1, Math.max(0, forward / 7))
  return {
    pitch: -0.15 + 0.19 * tuck - bee.velocity.y * 0.045,
    yaw,
    bank: -bee.turnRate * (0.035 + 0.135 * tuck),
    abdomenPitch: -0.23 + tuck * 0.27,
    tuck,
  }
}

export function getBeeEyeOpenness(time: number, portrait: boolean, reducedMotion: boolean) {
  if (!portrait || reducedMotion) return 1
  const phase = Math.abs((time % 4.9) - 3)
  if (phase >= 0.12) return 1
  return 0.07 + 0.93 * Math.sin((phase / 0.12) * Math.PI * 0.5) ** 2
}
