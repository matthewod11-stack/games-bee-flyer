import type { BackyardLevel, FlowerTier } from '../game/types'
import { YardAssetModel } from './YardAsset'
import { flowerAssetById } from './yardAssets'

const flowerColors: Record<FlowerTier, string> = {
  1: '#f4c84a',
  2: '#9d7cf4',
  3: '#f8f2dc',
}

function flowerScale(tier: FlowerTier, completed: boolean, deliveryProgress: number): number {
  const tierScale = tier === 3 ? 1.2 : tier === 2 ? 1.08 : 1
  const progressScale = 1 + deliveryProgress * 0.16
  return completed ? tierScale * 0.92 : tierScale * progressScale
}

function flowerAssetForId(flowerId: string) {
  if (flowerId in flowerAssetById) {
    return flowerAssetById[flowerId as keyof typeof flowerAssetById]
  }

  throw new Error(`Unknown flower asset id: ${flowerId}`)
}

export function Collectibles({ level }: { level: BackyardLevel }) {
  return (
    <group>
      {level.pollen.map((pollen) =>
        pollen.collected ? null : (
          <mesh key={pollen.id} castShadow position={[pollen.position.x, pollen.position.y, pollen.position.z]}>
            <sphereGeometry args={[0.23, 20, 16]} />
            <meshStandardMaterial color="#ffbd17" emissive="#ee8b00" emissiveIntensity={0.55} roughness={0.36} />
            <mesh>
              <sphereGeometry args={[0.36, 20, 16]} />
              <meshBasicMaterial color="#ffcc33" transparent opacity={0.32} depthWrite={false} />
            </mesh>
          </mesh>
        ),
      )}

      {level.flowers.map((flower) => {
        const color = flowerColors[flower.tier]
        const asset = flowerAssetForId(flower.id)

        return (
          <group key={flower.id} position={[flower.position.x, flower.position.y, flower.position.z]}>
            <mesh castShadow position={[0, -flower.position.y / 2, 0]}>
              <cylinderGeometry args={[0.035, 0.052, flower.position.y, 8]} />
              <meshStandardMaterial color="#53762c" />
            </mesh>
            <YardAssetModel asset={asset} scale={flowerScale(flower.tier, flower.completed, flower.deliveryProgress)} />

            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
              <ringGeometry args={[flower.radius * 0.94, flower.radius, 32]} />
              <meshBasicMaterial color={color} transparent opacity={flower.completed ? 0.08 : 0.78} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}
