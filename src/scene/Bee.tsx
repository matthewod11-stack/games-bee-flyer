import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { Mesh, MeshBasicMaterial, DoubleSide, type Group } from 'three'
import type { GameState } from '../game/types'
import { alongBoard, smooth } from '../game/metricFlight'
import { BEE_GLTF_PATH } from './beeAsset'
import { getBeeBodyPose, getBeeEyeOpenness, getBeeWingPose } from './beeCharacter'

type BeeProps = {
  portrait: boolean
  stateRef: MutableRefObject<GameState>
  reducedMotion: boolean
}

function createWorker(scene: Group) {
  const model = scene.clone(true)
  const node = (name: string) => {
    const part = model.getObjectByName('Bee_' + name)
    if (!part) throw new Error('Missing bee joint ' + name)
    return part
  }
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return
    part.castShadow = !/Wing|Fur/.test(part.name)
    if (part.material.transparent) part.material.depthWrite = false
  })
  // Two faint membrane samples bracket the stroke, sharing the original geometry.
  const blur = new MeshBasicMaterial({
    color: '#f0e7c8',
    side: DoubleSide,
    transparent: true,
    opacity: 0.087,
    depthWrite: false,
  })
  function membrane(side: string) {
    const sample = node(side + 'Wing').clone(false)
    sample.name = side + 'StrokeSample'
    for (const part of ['ForeWing', 'HindWing']) {
      const foil = node(side + 'Wing_' + part).clone()
      if (foil instanceof Mesh) foil.material = blur
      sample.add(foil)
    }
    node('Player_Root').add(sample)
    return sample
  }
  const sides = ['Left', 'Right'].map((side) => ({
    samples: [membrane(side), membrane(side)],
    eye: node(side + 'EyePivot'),
    wing: node(side + 'Wing'),
    front: node(side + 'FrontLeg'),
    mid: node(side + 'MidLeg'),
    rear: node(side + 'RearLeg'),
    antenna: node(side + 'Antenna'),
    load: node(side + 'PollenBasket'),
  }))
  return { model, blur, sides, head: node('Head'), abdomen: node('RearReadableAbdomen') }
}

export function Bee({ portrait, stateRef, reducedMotion }: BeeProps) {
  const { scene } = useGLTF(BEE_GLTF_PATH)
  const rig = useMemo(() => createWorker(scene), [scene])
  useEffect(() => () => rig.blur.dispose(), [rig])
  const elapsed = useRef(0)
  useFrame((_, delta) => {
    const { bee, flow } = stateRef.current
    if (flow !== 'paused' && !reducedMotion) elapsed.current += delta
    const time = elapsed.current
    const launch = stateRef.current.level.flight
    if (launch) {
      const reveal = bee.clearedBoard ? 1 : smooth((alongBoard(bee.position, launch) - 0.163) / 0.084)
      rig.model.visible = reveal > 0.002
      rig.model.scale.setScalar(0.004246 * reveal)
    }
    const pose = getBeeBodyPose(
      launch
        ? {
            ...bee,
            velocity: {
              x: bee.velocity.x * 3,
              y: bee.velocity.y * 3,
              z: bee.velocity.z * 3,
            },
          }
        : bee,
      reducedMotion,
    )
    const wings = getBeeWingPose(time, reducedMotion)
    const before = getBeeWingPose(time - 0.004, reducedMotion)
    const after = getBeeWingPose(time + 0.004, reducedMotion)
    const hover = reducedMotion ? 0 : (1 - pose.tuck) * Math.sin(time * 4.5)
    const { x, y, z } = bee.position
    rig.model.position.set(x, y + hover * (launch ? 0.00048 : 0.025), z)
    // Model +Z faces forward, so its local -X is on the player's right.
    rig.model.rotation.set(pose.pitch, pose.yaw, -pose.bank, 'YXZ')
    rig.abdomen.rotation.x = pose.abdomenPitch + hover * 0.018
    // The menu bee glances toward the viewer. During play the head follows flight.
    if (portrait) {
      const glance = reducedMotion ? 0 : Math.sin(time * 1.7)
      rig.head.rotation.set(0.035, 0.8 + 0.075 * glance, -0.105 + 0.06 * glance, 'YXZ')
    } else {
      rig.head.rotation.set(-pose.pitch * 0.7, 0, pose.bank * 0.75, 'XYZ')
    }
    const openness = getBeeEyeOpenness(time, portrait, reducedMotion)
    rig.sides.forEach(({ eye, wing, samples, front, mid, rear, antenna, load }, i) => {
      eye.scale.y = openness
      wing.rotation.set(wings.twist, i ? wings.rightY : wings.leftY, i ? wings.rightZ : wings.leftZ, 'YZX')
      samples.forEach((sample, j) => {
        sample.visible = !reducedMotion
        const stroke = j ? after : before
        sample.rotation.set(stroke.twist, i ? stroke.rightY : stroke.leftY, i ? stroke.rightZ : stroke.leftZ, 'YZX')
      })
      antenna.rotation.x = reducedMotion ? 0 : 0.085 * Math.sin(time * 5 + i * 1.8)
      front.rotation.x = -0.47 * pose.tuck
      mid.rotation.x = 0.42 * pose.tuck
      rear.rotation.x = 0.34 * pose.tuck
      load.visible = bee.carriedPollen > 0
      load.scale.setScalar(0.87 + (0.55 * bee.carriedPollen) / bee.capacity)
    })
  })
  return <primitive object={rig.model} scale={stateRef.current.level.flight ? 0.004246 : 0.62} />
}

useGLTF.preload(BEE_GLTF_PATH)
