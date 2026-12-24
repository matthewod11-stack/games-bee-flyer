import { useTexture } from '@react-three/drei'
import {
  EquirectangularReflectionMapping,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type MeshStandardMaterial,
  type Texture,
} from 'three'

// Non-color relief maps share the GLB's UVs. Only the radiance maps use sRGB.
const mapFiles = {
  light: './assets/first-light/sunlight.jpg',
  reflection: './assets/first-light/reflections.jpg',
  wood: './assets/first-light/rough_wood.jpg',
  plank: './assets/first-light/weathered_brown_planks.jpg',
  brick: './assets/first-light/brick_villa_floor.jpg',
  bark: './assets/first-light/bark_brown_02.jpg',
}

export function useGardenMaps() {
  return useTexture(mapFiles)
}

type Maps = ReturnType<typeof useGardenMaps>

export function prepareMaps({ reflection, light, brick, wood, plank, bark }: Maps) {
  reflection.mapping = EquirectangularReflectionMapping
  reflection.colorSpace = light.colorSpace = SRGBColorSpace
  light.anisotropy = 8
  for (const texture of [brick, wood, plank, bark]) {
    texture.flipY = false
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.anisotropy = 4
    texture.needsUpdate = true
  }
}

// The GLB stores the orthographic bake origin and span in metres. The
// exporter reverses Blender X. Keep view-dependent reflections live.
function groundLight(m: MeshStandardMaterial, light: Texture, pool: boolean) {
  const projection = new Vector3().fromArray(m.userData.lightProjection)
  m.onBeforeCompile = (shader) => {
    shader.uniforms.irradianceAtlas = { value: light }
    shader.uniforms.projectionArea = { value: projection }
    shader.uniforms.cover = { value: pool ? 1 : 0 }
    shader.vertexShader =
      'varying vec3 gardenPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngardenPoint = (modelMatrix * vec4(position, 1.)).xyz;',
      )
    shader.fragmentShader =
      `varying vec3 gardenPoint;
      uniform sampler2D irradianceAtlas;
      uniform vec3 projectionArea;
      uniform float cover;
    ` +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      if (cover > .5) {
        vec2 p = gardenPoint.xz;
        vec2 ripple = sin(p * vec2(14., 21.) + cos(p.yx * 4.)) +
                      .5 * cos(p.yx * 37. + 2. * sin(p * 9.));
        normal = normalize(normal + mat3(viewMatrix) * vec3(ripple.x, 0., ripple.y) * .026);
      }
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      if (gardenPoint.y < .025) {
        vec2 bakeUv = .5 + (gardenPoint.xz-projectionArea.xy) * vec2(-1.,1.) / projectionArea.z;
        vec3 sun = texture2D(irradianceAtlas,bakeUv).rgb / .36;
        // Avoid double-lighting the diffuse surface. Retain glancing highlights,
        // attenuated under the pergola and foliage.
        float visibility = smoothstep(.06,.74,sun.g);
        outgoingLight = diffuseColor.rgb * (sun + .035)
          + (reflectedLight.indirectSpecular + visibility * reflectedLight.directSpecular)
          * mix(.24,1.,visibility);
      }
      #include <opaque_fragment>
    `,
        )
  }
}

export function dressSurface(m: MeshStandardMaterial, maps: Maps) {
  const pool = m.name.startsWith('Pool')
  if (m.userData.lightProjection) groundLight(m, maps.light, pool)
  if (pool || m.name.startsWith('Smoked')) {
    m.envMap = maps.reflection
    m.envMapIntensity = pool ? 0.78 : 1.65
    m.roughness = pool ? 0.245 : 0.125
    m.metalness = pool ? 0.08 : 0.68
    if (pool) m.color.setRGB(0.7, 0.97, 1.04)
    else {
      // Direct panorama sampling preserves fine branches lost in the roughness mip chain.
      m.onBeforeCompile = (shader) => {
        shader.uniforms.patioView = { value: maps.reflection }
        shader.fragmentShader =
          'uniform sampler2D patioView;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
          vec2 paneUv = equirectUv(ray);
          vec3 garden = texture2D(patioView, paneUv).rgb;
          float fresnel = pow(1. - abs(dot(normalize(vViewPosition), normal)), 4.);
          outgoingLight = outgoingLight * .59 + garden * vec3(.19,.26,.28) * (1. + fresnel);
          #include <opaque_fragment>`,
          )
      }
    }
  }
  if (m.name === 'Clay basketweave') {
    m.bumpMap = maps.brick
    m.bumpScale = 1.15
    m.roughness = 0.62
  } else if (m.name === 'Tree bark') {
    m.bumpMap = maps.bark
    m.bumpScale = 1.4
  } else if (m.name === 'Silvered cedar') {
    m.bumpMap = maps.plank
    m.bumpScale = 0.78
  } else if (/Redwood|painted cedar|landing board/.test(m.name)) {
    m.bumpMap = maps.wood
    m.bumpScale = 0.94
  }
  if (m.name === 'canopy') {
    m.emissiveMap = m.map
    m.emissive.setRGB(0.58, 0.62, 0.62)
    m.color.setRGB(0.58, 0.58, 0.58)
  }
}
