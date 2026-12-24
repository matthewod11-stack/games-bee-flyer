import { dressSurface, prepareMaps, useGardenMaps } from './gardenMaterials'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { Mesh, type DirectionalLight, type Group, type MeshStandardMaterial } from 'three'
import type { BackyardLevel, Vec3 } from '../game/types'

function Dust({ at, radius, reduced }: { at: Vec3; radius: number; reduced: boolean }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (ref.current && !reduced) ref.current.rotation.y = clock.elapsedTime * 0.78
  })
  return (
    <group ref={ref} position={[at.x, at.y, at.z]} scale={Math.min(0.055, radius * 0.56)}>
      {Array.from({ length: 15 }, (_, i) => {
        const a = i * 2.4
        const r = Math.sqrt(i / 15)
        return (
          <mesh key={i} position={[Math.sin(a) * r, 0.52 * Math.sin(i * 4), Math.cos(a) * r]}>
            <icosahedronGeometry args={[i === 0 ? 0.124 : 0.036 + 0.015 * (i % 3), 1]} />
            <meshBasicMaterial color={i % 3 ? '#ffca37' : '#fff4ab'} toneMapped={false} />
          </mesh>
        )
      })}
    </group>
  )
}

export function FirstLight({ level, reduced }: { level: BackyardLevel; reduced: boolean }) {
  const { scene } = useGLTF('./assets/first-light/garden.glb')
  const maps = useGardenMaps()
  const sun = useRef<DirectionalLight>(null)
  useLayoutEffect(() => {
    prepareMaps(maps)
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const m = o.material as MeshStandardMaterial
      o.castShadow = true
      o.receiveShadow = true
      if (m.map) m.map.anisotropy = 4
      dressSurface(m, maps)
      if (m.name === 'silk' || m.name === 'petals') {
        // Fine radial striations run from the petal base to the rim.
        m.onBeforeCompile = (shader) => {
          shader.vertexShader =
            'varying vec2 petalUv;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npetalUv = uv;')
          shader.fragmentShader =
            `varying vec2 petalUv;
            float fibre(float x) {
              return fract(sin(x * 12.9898) * 43758.5453);
            }
            float silkNoise(float x) {
              float cell = floor(x);
              return mix(fibre(cell), fibre(cell + 1.), smoothstep(0., 1., fract(x)));
            }
            ` +
            shader.fragmentShader.replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              float strand = petalUv.x * 93. + .45 * sin(8. * petalUv.y + petalUv.x * 32.);
              float vein = strand + .8 * silkNoise(strand * .18 + 2. * petalUv.y);
              float grain = (silkNoise(vein) - .5) * .145 + (silkNoise(vein * 2.39) - .5) * .085;
              vec2 cell = floor(petalUv * vec2(366.,277.));
              float fleck = fract(52.982 * fract(dot(cell,vec2(.06711,.00584))));
              diffuseColor.rgb *= .94 + .12 * fleck;
              float dust = smoothstep(.984,.999,fleck) * (1. - smoothstep(.18,.57,petalUv.y));
              diffuseColor.rgb += dust * vec3(.45,.27,.04);
              float ribs = pow(abs(sin(30. * petalUv.x + .5 * sin(5. * petalUv.y))), 8.);
              diffuseColor.rgb *= mix(vec3(.96,.79,.58),vec3(1.08,1.02,.94),smoothstep(.0,.78,petalUv.y));
              diffuseColor.g *= 1. - .12 * ribs * (1. - smoothstep(.32,.86,petalUv.y));
              diffuseColor.rgb *= .91 + grain * (1.0-smoothstep(.3,1.,fwidth(vein)));
            `,
            )
        }
        m.emissive.set('#b74005')
        m.emissiveIntensity = 0.19
      }
    })
    if (sun.current) {
      sun.current.target.updateMatrixWorld()
      sun.current.shadow.autoUpdate = false
      sun.current.shadow.needsUpdate = true
    }
  }, [scene, maps])
  return (
    <>
      <hemisphereLight color="#e3efff" groundColor="#deb693" intensity={1.96} />
      <directionalLight
        ref={sun}
        castShadow
        color="#fff0d6"
        intensity={3.45}
        position={[11, 17, -1]}
        target-position={[0, 0, 11]}
        shadow-mapSize={[3072, 3072]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-camera-near={0.2}
        shadow-camera-far={48}
        shadow-bias={-0.00009}
        shadow-normalBias={0.0015}
      />
      <primitive object={scene} />
      {level.pollen.map((p) => !p.collected && <Dust key={p.id} at={p.position} radius={p.radius} reduced={reduced} />)}
    </>
  )
}
