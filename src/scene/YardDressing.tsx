import { Garden } from './Garden'
import { YardAssetModel } from './YardAsset'
import { yardDressingPlacements } from './yardVisualLayout'

export function YardDressing() {
  return (
    <>
      <Garden />
      {yardDressingPlacements.map((placement) => (
        <YardAssetModel
          key={placement.id}
          asset={placement.asset}
          position={[placement.position.x, placement.position.y, placement.position.z]}
          rotationY={placement.rotationY}
          scale={placement.scale}
        />
      ))}
    </>
  )
}
