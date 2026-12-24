import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject } from 'react'
import { Vector3 } from 'three'
import type { GameState } from '../game/types'
import { flightFraming } from './flightOptics'
import { alongBoard, smooth } from '../game/metricFlight'
import { headingForward, distance } from '../game/math'
import { getChaseCameraFrameInto, type ChaseCameraFrame } from './chaseCamera'

type CameraRigProps = {
  portrait: boolean
  stateRef: MutableRefObject<GameState>
  cameraSensitivity: number
  reducedMotion: boolean
}

export function CameraRig({ portrait, stateRef, cameraSensitivity, reducedMotion }: CameraRigProps) {
  const { camera } = useThree()
  const cameraFrame = useMemo<ChaseCameraFrame>(
    () => ({
      position: { x: 0, y: 0, z: 0 },
      lookAt: { x: 0, y: 0, z: 0 },
      followRate: 0,
    }),
    [],
  )
  const desiredPosition = useMemo(() => new Vector3(), [])
  const lookAtTarget = useMemo(() => new Vector3(), [])

  const chaseActive = useRef(false)
  useFrame(({ size }, delta) => {
    const { bee, level } = stateRef.current
    if (level.flight) {
      const p = bee.position
      const travel = alongBoard(p, level.flight)
      const transition = bee.clearedBoard ? 1 : smooth((travel - 0.095) / 0.14)
      // The tiny entry clip plane loses depth precision across the garden.
      // Push it outward only after the camera has cleared the doorway.
      const near = 0.0006 + 0.0054 * transition
      if (camera.near !== near) {
        camera.near = near
        camera.updateProjectionMatrix()
      }
      const f = headingForward(bee.heading)
      const range = Math.min(...level.flowers.map((flower) => distance(p, flower.position)))
      const { back, side, yaw, rise, tilt } = flightFraming(
        transition,
        range,
        Math.hypot(bee.velocity.x, bee.velocity.z),
        size.width / size.height,
      )
      const lag = reducedMotion ? 0 : (bee.turnRate * 0.018) / cameraSensitivity
      const eye = headingForward(bee.heading + yaw - lag)
      // The camera stays within a few body lengths. World-space damping at
      // cruising speed would otherwise leave the bee several frames behind.
      camera.position.set(p.x - back * f.x - f.z * side, p.y + rise, p.z - back * f.z + f.x * side)
      camera.lookAt(camera.position.x + eye.x, camera.position.y + tilt, camera.position.z + eye.z)
      return
    }
    if (portrait) {
      // Frame the live worker alongside the menu. Start directly in chase view.
      const { x, y, z } = stateRef.current.bee.position
      const distance = Math.max(1, (1.72 * size.height) / size.width)
      camera.position.set(x - 2.14 * distance, y + 0.46 * distance, z - 1.36 * distance)
      camera.lookAt(x + 0.46, y + 0.04, z - 0.74)
      chaseActive.current = false
      return
    }
    const frame = getChaseCameraFrameInto(stateRef.current.bee, cameraSensitivity, cameraFrame)
    const followRate = reducedMotion ? 12 : frame.followRate

    desiredPosition.set(frame.position.x, frame.position.y, frame.position.z)
    lookAtTarget.set(frame.lookAt.x, frame.lookAt.y, frame.lookAt.z)

    if (chaseActive.current) camera.position.lerp(desiredPosition, 1 - Math.exp(-delta * followRate))
    else camera.position.copy(desiredPosition)
    chaseActive.current = true
    camera.lookAt(lookAtTarget)
  })

  return null
}
