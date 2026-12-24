import type { BackyardLevel } from '../game/types'
import { useGardenMap } from './Garden'
import { Pool } from './Pool'

type Triple = [number, number, number]
const timber = '#68422d'

function Beam({ at, size, color = timber, tilt = 0 }: { at: Triple; size: Triple; color?: string; tilt?: number }) {
  return (
    <mesh castShadow receiveShadow position={at} rotation={[0, 0, tilt]}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  )
}

function Fence({ at, width, angle }: { at: Triple; width: number; angle: number }) {
  const wood = useGardenMap('wood_planks', 1, width / 4, true)
  const bays = Math.ceil(width / 3.5)
  return (
    <group position={at} rotation={[0, angle, 0]}>
      <mesh castShadow receiveShadow position={[0, 1.4, 0]}>
        <planeGeometry args={[width, 2.8]} />
        <meshStandardMaterial map={wood} color="#d6bea4" />
      </mesh>
      {[0.32, 2.66, 3.22].map((y) => (
        <Beam key={y} at={[0, y, 0.07]} size={[width, 0.1, 0.14]} />
      ))}
      {Array.from({ length: bays + 1 }, (_, i) => (
        <Beam key={i} at={[(i / bays - 0.5) * width, 1.65, 0.1]} size={[0.17, 3.3, 0.18]} />
      ))}
    </group>
  )
}

function Shed() {
  const wood = useGardenMap('wood_planks', 1, 1)
  return (
    <group position={[-4.5, 0, -8.85]}>
      <mesh castShadow receiveShadow position={[0, 1.25, 0]}>
        <boxGeometry args={[3.35, 2.5, 2.4]} />
        <meshStandardMaterial map={wood} color="#779587" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Beam at={[side * 0.9, 2.7, 0]} size={[2.05, 0.15, 2.9]} tilt={-side * 0.31} color="#423c35" />
          <Beam at={[side * 1.6, 1.25, 1.21]} size={[0.13, 2.5, 0.14]} color="#ece0c6" />
        </group>
      ))}
      <Beam at={[0, 2.55, 0]} size={[2.26, 0.52, 2.35]} color="#374737" />
      <Beam at={[-0.67, 1.05, 1.22]} size={[1.2, 2.1, 0.1]} color="#40352c" />
      <Beam at={[0.77, 1.45, 1.22]} size={[0.95, 0.87, 0.08]} color="#afc6c3" />
      <Beam at={[0.77, 1.45, 1.3]} size={[0.05, 0.91, 0.06]} />
      <Beam at={[0.77, 1.45, 1.3]} size={[1, 0.05, 0.06]} />
      <Beam at={[0, 2.37, 1.27]} size={[3.4, 0.1, 0.1]} color="#ece0c6" />
    </group>
  )
}

export function BackyardBlockout({ level, reducedMotion }: { level: BackyardLevel; reducedMotion: boolean }) {
  const lawn = useGardenMap('grass_ground', 30, 30)
  const patio = useGardenMap('red_brick_floor', 3, 1.5)
  const deck = useGardenMap('wood_planks', 2, 2)
  return (
    <>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]}>
        <planeGeometry args={[150, 150]} />
        <meshStandardMaterial map={lawn} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[1.6, 0.015, -0.75]}>
        <planeGeometry args={[21.8, 9.8]} />
        <meshStandardMaterial map={patio} />
      </mesh>
      <mesh receiveShadow position={[7, 0.1, 8]}>
        <boxGeometry args={[8.4, 0.2, 5.6]} />
        <meshStandardMaterial map={deck} />
      </mesh>
      {level.obstacles.map((obstacle) => {
        const { id, position: p, halfExtents: h } = obstacle
        if (id === 'pool-water') return <Pool key={id} obstacle={obstacle} reducedMotion={reducedMotion} />
        if (!id.startsWith('pergola-post')) return null
        return <Beam key={id} at={[p.x, p.y, p.z]} size={[h.x * 2, h.y * 2, h.z * 2]} />
      })}
      {[6, 8].map((z) => (
        <Beam key={z} at={[5.5, 5.05, z]} size={[7.5, 0.26, 0.25]} />
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <Beam key={i} at={[2.25 + i * 0.65, 5.27, 7]} size={[0.15, 0.22, 3.6]} />
      ))}
      <Fence at={[0, 0, -10.5]} width={29} angle={0} />
      <Fence at={[0, 0, 12.5]} width={29} angle={Math.PI} />
      <Fence at={[-14.5, 0, 1]} width={23} angle={Math.PI / 2} />
      <Fence at={[14.5, 0, 1]} width={23} angle={-Math.PI / 2} />
      <Shed />
    </>
  )
}
