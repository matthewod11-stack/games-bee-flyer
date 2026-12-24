import { useEffect, useMemo, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { DepthTexture, HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import type { GameState } from '../game/types'
import { distance } from '../game/math'
import { defocusPixels } from './flightOptics'

// Render once into a color + depth buffer. Keep bee and flower edges sharp
// while softening the distant scenery, strongest at the flower.
export function MacroLens({ stateRef }: { stateRef: MutableRefObject<GameState> }) {
  const lens = useMemo(() => {
    const buffer = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: 4,
      depthTexture: new DepthTexture(1, 1),
    })
    const material = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        frame: { value: buffer.texture },
        depthMap: { value: buffer.depthTexture },
        pixel: { value: new Vector2() },
        focus: { value: 0 },
        near: { value: 0.0006 },
        far: { value: 120 },
      },
      vertexShader: `varying vec2 st;
        void main(){ st = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `varying vec2 st;
        uniform sampler2D frame, depthMap;
        uniform vec2 pixel;
        uniform float focus, near, far;
        float depthAt(vec2 p) {
          float z = texture2D(depthMap,p).r;
          return near * far / (near + (1.0 - z) * (far - near));
        }
        void main(){
          float d = depthAt(st);
          float radius = smoothstep(.135,.94,d) * focus;
          vec3 color = texture2D(frame, st).rgb;
          // Smooth subpixel hairs against the background without defocusing the bee.
          if (d < .085) {
            vec2 h = pixel * .52;
            vec3 fringe = texture2D(frame,st+h).rgb + texture2D(frame,st-h).rgb
                        + texture2D(frame,st+vec2(h.x,-h.y)).rgb
                        + texture2D(frame,st+vec2(-h.x,h.y)).rgb;
            color = mix(color, .25 * fringe, .48);
          }
          if(radius > .4){
            float weight = 1.;
            float a = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584)))) * 6.283;
            vec2 dir = vec2(cos(a),sin(a));
            for(int i=0;i<14;i++){
              dir = mat2(-.737, .675, -.675, -.737) * dir;
              vec2 p = st + dir * pixel * radius * sqrt((float(i)+.5)/14.);
              float w = smoothstep(.13,.27,depthAt(p));
              color += w * texture2D(frame,p).rgb;
              weight += w;
            }
            color /= weight;
          }
          vec2 v = st - .5;
          color *= (1. - .49 * dot(v,v)) * vec3(1.025,1.015,1.02);
          gl_FragColor = vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    return { buffer, material, quad: new FullScreenQuad(material) }
  }, [])
  useEffect(
    () => () => {
      lens.buffer.dispose()
      lens.material.dispose()
      lens.quad.dispose()
    },
    [lens],
  )
  useFrame(({ gl, scene, camera, size }) => {
    const { buffer, material, quad } = lens
    const width = Math.round(size.width * gl.getPixelRatio())
    const height = Math.round(size.height * gl.getPixelRatio())
    buffer.setSize(width, height)
    const { bee, level } = stateRef.current
    const nearFlower = Math.min(...level.flowers.map((f) => distance(bee.position, f.position)))
    material.uniforms.focus.value = defocusPixels(nearFlower, height)
    material.uniforms.pixel.value.set(1 / width, 1 / height)
    material.uniforms.near.value = camera.near
    material.uniforms.far.value = camera.far
    gl.setRenderTarget(buffer)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    quad.render(gl)
  }, 1)
  return null
}
