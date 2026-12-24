import { useGLTF } from '@react-three/drei'
import { Suspense, useMemo, type ReactNode } from 'react'
import { type Group, type Mesh, type Object3D } from 'three'
import { yardAssetManifest, type YardAssetKey } from './yardAssets'

type YardAssetModelProps = {
  asset: YardAssetKey
  position?: [number, number, number]
  rotationY?: number
  scale?: number
  fallback?: ReactNode
}

function normalizeRuntimeModel(object: Object3D) {
  object.traverse((node) => {
    const mesh = node as Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  })
}

function YardGltf({ asset }: { asset: YardAssetKey }) {
  const definition = yardAssetManifest[asset]
  const gltf = useGLTF(definition.path)
  const model = useMemo(() => {
    const clone = gltf.scene.clone(true) as Group
    normalizeRuntimeModel(clone)
    return clone
  }, [gltf.scene])

  return <primitive object={model} />
}

export function YardAssetModel({
  asset,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  fallback = null,
}: YardAssetModelProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <Suspense fallback={fallback}>
        <YardGltf asset={asset} />
      </Suspense>
    </group>
  )
}
