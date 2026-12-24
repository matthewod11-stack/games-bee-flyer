import { EquirectangularReflectionMapping, SRGBColorSpace } from 'three'
import { Environment, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useRef, type MutableRefObject } from 'react'
import { advanceFlight } from '../game/simulation'
import type { GameState, InputActions } from '../game/types'
import { MacroLens } from './MacroLens'
import { FirstLight } from './FirstLight'
import { BackyardBlockout } from './BackyardBlockout'
import { Bee } from './Bee'
import { CameraRig } from './CameraRig'
import { Collectibles } from './Collectibles'
import { DebugScene } from './DebugScene'
import { YardDressing } from './YardDressing'

const HUD_PUBLISH_INTERVAL = 0.1

type GameSceneProps = {
  state: GameState
  actionsRef: MutableRefObject<InputActions>
  onStateChange: (state: GameState) => void
  cameraSensitivity: number
  reducedMotion: boolean
  debug: boolean
}

function shouldPublishState(next: GameState, lastPublished: GameState, elapsedTime: number, lastPublishTime: number) {
  if (
    next.flow !== lastPublished.flow ||
    next.score !== lastPublished.score ||
    next.bee.carriedPollen !== lastPublished.bee.carriedPollen ||
    next.bee.capacity !== lastPublished.bee.capacity ||
    next.lastEvent !== lastPublished.lastEvent
  ) {
    return true
  }

  return elapsedTime < lastPublishTime || elapsedTime - lastPublishTime >= HUD_PUBLISH_INTERVAL
}

export function GameScene({
  state,
  actionsRef,
  onStateChange,
  cameraSensitivity,
  reducedMotion,
  debug,
}: GameSceneProps) {
  const wide = useThree(({ size }) => size.width >= 920 && size.width / size.height >= 1.35)
  const metric = !!state.level.flight
  const portrait = !metric && wide && state.flow === 'start'
  const sky = useTexture('./assets/garden/garden_nook.webp')
  sky.mapping = EquirectangularReflectionMapping
  sky.colorSpace = SRGBColorSpace
  const stateRef = useRef(state)
  const lastPublishedRef = useRef(state)
  const lastPublishTimeRef = useRef(0)

  if (state !== stateRef.current && state !== lastPublishedRef.current) {
    stateRef.current = state
    lastPublishedRef.current = state
  }

  useFrame(({ clock }, delta) => {
    // App consumes pause once, even when the renderer is idle in a menu.
    if (actionsRef.current.pause) return
    const next = advanceFlight(stateRef.current, { dt: delta, actions: actionsRef.current })
    if (next !== stateRef.current) {
      stateRef.current = next

      if (shouldPublishState(next, lastPublishedRef.current, clock.elapsedTime, lastPublishTimeRef.current)) {
        lastPublishedRef.current = next
        lastPublishTimeRef.current = clock.elapsedTime
        onStateChange(next)
      }
    }
  })

  return (
    <>
      <fog attach="fog" args={['#f7edcf', metric ? 13 : 18, metric ? 52 : 60]} />
      <Environment
        map={sky}
        background
        backgroundBlurriness={metric ? 0.015 : portrait ? 0.113 : 0.04}
        environmentIntensity={portrait ? 0.86 : 0.45}
        backgroundRotation={[0, portrait ? 2.23 : 0, 0]}
      />
      {metric ? (
        <FirstLight level={state.level} reduced={reducedMotion || state.flow !== 'playing'} />
      ) : (
        <>
          <hemisphereLight color="#f7f2d6" groundColor="#6f5a43" intensity={1.35} />
          {portrait && <directionalLight position={[3, 3, 1.1]} intensity={4.5} color="#fff2d4" />}
          <ambientLight intensity={0.34} />
          <directionalLight
            castShadow
            color="#fff0cc"
            position={[-14, 16, -6]}
            intensity={3.2}
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-20}
            shadow-camera-right={20}
            shadow-camera-top={20}
            shadow-camera-bottom={-20}
            shadow-normalBias={0.025}
          />
          <group visible={!portrait}>
            <BackyardBlockout level={state.level} reducedMotion={reducedMotion} />
            <YardDressing />
            <Collectibles level={state.level} />
          </group>
        </>
      )}
      <Bee portrait={portrait} stateRef={stateRef} reducedMotion={reducedMotion} />
      <CameraRig
        portrait={portrait}
        stateRef={stateRef}
        cameraSensitivity={cameraSensitivity}
        reducedMotion={reducedMotion}
      />
      {metric && !reducedMotion && <MacroLens stateRef={stateRef} />}
      {debug ? <DebugScene state={state} /> : null}
    </>
  )
}
