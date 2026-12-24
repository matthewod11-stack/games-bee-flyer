import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { useGardenMap } from './Garden'
import type { Obstacle } from '../game/types'

const vertexShader = `
varying vec3 world;
void main() {
  world = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`

const fragmentShader = `
uniform sampler2D garden;
uniform float time;
varying vec3 world;
float wave(vec2 p) {
  return sin(p.x*4. + p.y*2. + time) + .43*sin(p.y*9. - time*1.3 + sin(p.x*6.))
       + .2*sin(dot(p,vec2(17.,-12.)) + time + sin(p.y*7.));
}
void main() {
  vec2 p = world.xz;
  float w = wave(p);
  vec3 n = normalize(vec3(w-wave(p+vec2(.013,0)), 1., w-wave(p+vec2(0,.013))));
  vec3 eye = normalize(cameraPosition - world);
  vec3 r = reflect(-eye, n);
  vec2 uv = vec2(atan(r.z,r.x)*.159155+.5, asin(clamp(r.y,-1.,1.))*.31831+.5);
  vec3 sky = texture2D(garden,uv).rgb;
  float caustic = pow(1.-min(1.,abs(wave(p*1.7 + n.xz))), 5.);
  vec3 water = mix(vec3(.008,.24,.29),vec3(.045,.54,.55),.54+.17*w) + .12*caustic;
  float fresnel = pow(1.-clamp(dot(n,eye),0.,1.), 3.);
  gl_FragColor = vec4(mix(water,sky,.18+.71*fresnel),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function Pool({ obstacle, reducedMotion }: { obstacle: Obstacle; reducedMotion: boolean }) {
  const tile = useGardenMap('red_brick_floor', 2, 0.18)
  const garden = useTexture('./assets/garden/garden_nook.webp')
  const uniforms = useMemo(() => ({ garden: { value: garden }, time: { value: 0 } }), [garden])
  useFrame((_, dt) => {
    if (!reducedMotion) uniforms.time.value += dt * 0.68
  })
  const width = obstacle.halfExtents.x * 2
  const depth = obstacle.halfExtents.z * 2
  const top = obstacle.position.y + obstacle.halfExtents.y
  return (
    <group position={[obstacle.position.x, 0, obstacle.position.z]}>
      <mesh receiveShadow position={[0, top / 2 - 0.04, 0]}>
        <boxGeometry args={[width + 0.68, top, depth + 0.68]} />
        <meshStandardMaterial map={tile} color="#e4d2bd" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, top, 0]}>
        <planeGeometry args={[width, depth]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
      </mesh>
      {[1, -1].map((side) => (
        <group key={side}>
          <mesh receiveShadow position={[0, top, side * (depth / 2 + 0.17)]}>
            <boxGeometry args={[width + 0.68, 0.15, 0.34]} />
            <meshStandardMaterial color="#ede0c8" />
          </mesh>
          <mesh receiveShadow position={[side * (width / 2 + 0.17), top, 0]}>
            <boxGeometry args={[0.34, 0.15, depth]} />
            <meshStandardMaterial color="#ede0c8" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
