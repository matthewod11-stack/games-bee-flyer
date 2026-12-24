import { useGLTF, useTexture } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { DoubleSide, InstancedMesh, Mesh, Object3D, RepeatWrapping, SRGBColorSpace } from 'three'

const root = './assets/garden/'
type Plant = 'fern_02' | 'shrub_02' | 'shrub_03' | 'flower_ursinia'
type Placement = [x: number, z: number, size: number, angle: number, y?: number]

// Fixed seed keeps the flight corridor and sight lines identical on every run.
function plantingPlan() {
  let seed = 37
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const beds: Record<Plant, Placement[]> = { shrub_02: [], shrub_03: [], fern_02: [], flower_ursinia: [] }
  const trees: Placement[] = []
  for (let side = 0; side < 4; side++) {
    const edge = (along: number, inset: number): [number, number] => {
      if (side === 0) return [along, -10 + inset]
      if (side === 1) return [along, 12 - inset]
      return [(side === 2 ? -1 : 1) * (14 - inset), 1 + along * 0.8]
    }
    for (let i = 0; i < 10; i++) {
      trees.push([...edge(-18 + i * 4, -5 - random() * 7), 8 + random() * 11, (-side * Math.PI) / 2])
    }
    for (let i = 0; i < 22; i++) {
      const along = -13 + random() * 26
      if ((side === 0 && along > -6.5 && along < -2.5) || (side === 1 && along > 2 && along < 11)) continue
      beds.shrub_02.push([...edge(along, random() * 0.8), 1.2 + random() * 2.8, random() * 6.28])
      beds.fern_02.push([...edge(along, 0.8 + random() * 1.1), 1.2 + random() * 2, random() * 6.28])
    }
  }
  for (const [x, z] of [
    [-11, -5],
    [-8, -7],
    [-12, 2],
    [-11, 8],
    [6, -7],
    [11, 4],
    [10, -4],
  ]) {
    for (let i = 0; i < 14; i++) {
      const px = x + random() * 3 - 1.5
      const pz = z + random() * 2.6 - 1.3
      if (px > -9 && px < 7 && pz > -4.8 && pz < 2.8) continue
      beds.shrub_03.push([px, pz, 1.4 + random() * 3, random() * 6.28])
      if (i % 2 === 0) beds.flower_ursinia.push([px, pz, 3 + random() * 3, random() * 6.28])
    }
  }
  // A second, lower tree line hides the join to the panorama during climbs.
  for (let i = 0; i < 38; i++) {
    const angle = (i * Math.PI * 2) / 38
    const radius = 19 + random() * 6
    trees.push([Math.cos(angle) * radius, Math.sin(angle) * radius, 5 + random() * 6, 0])
  }
  return { beds, trees }
}

const { beds, trees } = plantingPlan()

function usePlacements(placements: Placement[]) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!
    const item = new Object3D()
    placements.forEach(([x, z, size, angle, y = 0], index) => {
      item.position.set(x, y, z)
      item.rotation.y = angle
      item.scale.setScalar(size)
      item.updateMatrix()
      mesh.setMatrixAt(index, item.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [placements])
  return ref
}

function PlantBed({ name }: { name: Plant }) {
  const { scene } = useGLTF(root + name + '.glb')
  const mesh = scene.children[0] as Mesh
  const ref = usePlacements(beds[name])
  return <instancedMesh ref={ref} args={[mesh.geometry, mesh.material, beds[name].length]} castShadow receiveShadow />
}

const canopy: Placement[] = trees.map(([x, z, size], i) => [
  x,
  z,
  size,
  Math.atan2(-x, -z) + Math.sin(i) * 0.35,
  size * 0.32,
])

export function Garden() {
  const map = useTexture(root + 'canopy.webp')
  map.colorSpace = SRGBColorSpace
  const ref = usePlacements(canopy)
  return (
    <>
      <instancedMesh ref={ref} args={[undefined, undefined, canopy.length]} castShadow>
        <planeGeometry />
        <meshBasicMaterial map={map} alphaTest={0.35} side={DoubleSide} />
      </instancedMesh>
      {(Object.keys(beds) as Plant[]).map((name) => (
        <PlantBed name={name} key={name} />
      ))}
    </>
  )
}

export function useGardenMap(name: string, u: number, v: number, rotate = false) {
  const source = useTexture(root + name + '.webp')
  const texture = useMemo(() => {
    const map = source.clone()
    map.colorSpace = SRGBColorSpace
    map.wrapS = map.wrapT = RepeatWrapping
    map.repeat.set(u, v)
    map.anisotropy = 8
    if (rotate) map.rotation = Math.PI / 2
    map.needsUpdate = true
    return map
  }, [source, u, v, rotate])
  useLayoutEffect(() => () => texture.dispose(), [texture])
  return texture
}
