import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, meshopt, prune } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import {
  BufferGeometry,
  Color,
  CatmullRomCurve3,
  TubeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'

// Local +Z is forward. The origin, pivots and names are shared with Bee.tsx.
const outputPath = resolve('public/assets/bee/player-bee-v2.glb')
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer
      this.onloadend()
    })
  }
}
let seed = 7171
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const tau = 2 * Math.PI
const vector = (p) => new Vector3(...p)
const paint = (color, roughness, other = {}) => new MeshStandardMaterial({ color, roughness, ...other })
const cuticle = paint('#281c15', 0.42)
const joint = paint('#422b18', 0.55)
const chitin = paint('#ffffff', 0.61, { vertexColors: true })
const velvet = paint('#995119', 0.96)
const eye = paint('#241b22', 0.19, { metalness: 0.12 })
const facets = new IcosahedronGeometry(1, 7)
// Keep a broad reflection across the curved eye with smaller glints per facet.
const normal = facets.attributes.normal
const smooth = normal.clone()
facets.computeVertexNormals()
for (let i = 0; i < normal.count; i++) {
  const n = new Vector3()
    .fromBufferAttribute(normal, i)
    .lerp(new Vector3().fromBufferAttribute(smooth, i), 0.64)
    .normalize()
  normal.setXYZ(i, n.x, n.y, n.z)
}
const hair = paint('#ffffff', 0.96, { vertexColors: true, side: DoubleSide })
const membrane = paint('#d2e0dc', 0.21, { transparent: true, opacity: 0.33, side: DoubleSide, depthWrite: false })
const vein = paint('#674323', 0.55, { transparent: true, opacity: 0.72, depthWrite: false })
const pollen = paint('#f9a51b', 0.86)

function part(parent, name, position, geometry, material) {
  const object = geometry ? new Mesh(geometry, material) : new Group()
  object.name = name
  object.position.set(...position)
  parent.add(object)
  return object
}

function oval(parent, name, position, radii, material) {
  const object = part(parent, name, position, new SphereGeometry(1, 24, 16), material)
  object.scale.set(...radii)
  return object
}

function rod(a, b, base, tip = base, sides = 7) {
  const start = vector(a),
    end = vector(b)
  const axis = end.clone().sub(start)
  const geometry = new CylinderGeometry(tip, base, axis.length(), sides)
  geometry.rotateX(Math.PI / 2)
  geometry.lookAt(axis)
  geometry.translate(...start.lerp(end, 0.5).toArray())
  return geometry
}

function path(points, radii) {
  return mergeGeometries(points.slice(1).map((p, i) => rod(points[i], p, radii[i], radii[i + 1])))
}

// A single mesh of tapered fibers per region. Root normals follow the skin,
// so grazing light catches the silhouette without thousands of draw calls.
function coat(parent, name, count, sample) {
  const positions = [],
    normals = [],
    colors = []
  for (let i = 0; i < count; i++) {
    const { point, normal, length, color, sweep } = sample()
    const axis = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
    const tangent = axis
      .clone()
      .cross(normal)
      .normalize()
      .multiplyScalar(0.002 + random() * 0.005)
    const root = point.addScaledVector(normal, -0.003)
    const tip = root
      .clone()
      .addScaledVector(normal, length)
      .addScaledVector(axis, length * 0.68)
    tip.z -= sweep
    positions.push(...root.clone().add(tangent).toArray(), ...root.clone().sub(tangent).toArray(), ...tip.toArray())
    const shade = new Color(color).multiplyScalar(0.52 + random() * 0.85)
    for (const value of [0.49, 0.49, 1.09]) {
      normals.push(...normal.toArray())
      colors.push(...shade.clone().multiplyScalar(value).toArray())
    }
  }
  const geometry = new BufferGeometry()
  for (const [key, data] of [
    ['position', positions],
    ['normal', normals],
    ['color', colors],
  ]) {
    geometry.setAttribute(key, new Float32BufferAttribute(data, 3))
  }
  part(parent, name, [0, 0, 0], geometry, hair)
}

function down(parent, name, center, radii, count, length, palette) {
  coat(parent, name, count, () => {
    const normal = new Vector3()
    const a = random() * tau,
      y = random() * 2 - 1,
      r = Math.sqrt(1 - y * y)
    normal.set(Math.cos(a) * r, y, Math.sin(a) * r)
    const point = normal.clone().multiply(vector(radii)).add(vector(center))
    return {
      point,
      normal,
      length: length * (0.42 + 0.75 * random()),
      color: palette[Math.floor(random() * palette.length)],
      sweep: length * 0.5,
    }
  })
}

function abdomen(root) {
  const body = part(root, 'Bee_RearReadableAbdomen', [0, 0, -0.04])
  body.scale.z = 0.91
  const edges = [-1.47, -1.26, -1.15, -0.98, -0.85, -0.67, -0.53, -0.34, -0.18, 0.09]
  const names = [
    'AbdomenRearCap',
    'RearDorsalBand_1',
    'RearAbdomenStripe_1',
    'RearDorsalBand_2',
    'RearAbdomenStripe_2',
    'RearDorsalBand_3',
    'RearAbdomenStripe_3',
    'Abdomen',
    'RearAbdomenStripe_4',
  ]
  const radius = (z) => {
    const t = Math.max(0, Math.min(1, (z + 1.47) / 1.56))
    return 0.49 * Math.pow(4 * t * (1 - t), 0.5) * (0.9 + 0.16 * t)
  }
  names.forEach((name, i) => {
    const profile = Array.from({ length: 6 }, (_, j) => {
      const z = edges[i] + ((edges[i + 1] - edges[i]) * j) / 5
      return new Vector2(radius(z) + (i % 2 ? 0 : 0.012 * Math.sin((j * Math.PI) / 5)), z)
    })
    const layer = new LatheGeometry(profile, 36)
    layer.normalizeNormals()
    // Pigment darkens at the seams and underneath each overlapping plate.
    const pigment = []
    const base = new Color(
      ['#291c20', '#dda03d', '#3b2723', '#f1ad38', '#382421', '#f6b637', '#402819', '#d68d24', '#352218'][i],
    )
    for (let k = 0; k < layer.attributes.position.count; k++) {
      const row = k % profile.length
      const angle = (Math.floor(k / profile.length) * tau) / 36
      const shade = (0.69 - 0.27 * Math.cos(angle)) * (0.76 + 0.43 * random())
      const color = base.clone().multiplyScalar(shade)
      if (row === 0 || row === 5) color.lerp(new Color('#352215'), 0.59)
      if (row === 1 && i % 2) color.lerp(new Color('#daa356'), 0.35)
      pigment.push(...color.toArray())
    }
    layer.setAttribute('color', new Float32BufferAttribute(pigment, 3))
    const shell = part(body, 'Bee_' + name, [0, 0, 0], layer, chitin)
    shell.rotation.x = Math.PI / 2
    shell.scale.z = 0.92
  })
  coat(body, 'Bee_AbdomenFur', 4600, () => {
    const z = -1.45 + random() * 1.49,
      a = random() * tau,
      r = radius(z)
    const band = edges.findIndex((edge) => edge > z) - 1
    const point = new Vector3(r * Math.cos(a), r * 0.92 * Math.sin(a), z)
    const normal = new Vector3(Math.cos(a), Math.sin(a), (radius(z - 0.01) - radius(z + 0.01)) * 50).normalize()
    const golden = band % 2 === 1
    const color = golden ? (random() < 0.36 ? '#ffdfad' : '#f6ad42') : random() < 0.88 ? '#38241a' : '#a47a53'
    return { point, normal, color, length: (golden ? 0.052 : 0.035) * (0.42 + random()), sweep: 0.036 }
  })
}

function face(root) {
  const head = part(root, 'Bee_Head', [0, 0.075, 0.962])
  const face = new SphereGeometry(1, 56, 36)
  const colors = []
  const { position } = face.attributes
  // Blend the golden muzzle into a dark crown and tint the cheeks on the same surface.
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)),
      y = position.getY(i),
      z = position.getZ(i)
    const mask = Math.min(1, Math.max(0, (z - 0.24 - 0.38 * y + 0.07 * Math.cos(7 * x)) * 3.4))
    const shade = new Color('#45291d').lerp(new Color('#ffbe46'), mask)
    shade.lerp(new Color('#ffe4a0'), mask * Math.max(0, -y) * 0.94)
    const cheek = Math.exp(-(((x - 0.61) / 0.21) ** 2 + ((y + 0.33) / 0.135) ** 2))
    if (z > 0) shade.lerp(new Color('#ed7252'), cheek * 0.9)
    colors.push(...shade.toArray())
  }
  face.setAttribute('color', new Float32BufferAttribute(colors, 3))
  part(head, 'Bee_Face', [0, 0, 0], face, paint('#ffffff', 0.83, { vertexColors: true })).scale.set(0.52, 0.46, 0.424)
  // Restrict fuzz to the back and crown so it never grows across the eyes or smile.
  coat(head, 'Bee_FaceFur', 1750, () => {
    const y = 2 * random() - 1,
      a = (random() - 0.5) * 3.7,
      r = Math.sqrt(1 - y * y)
    const normal = new Vector3(Math.sin(a) * r, y, -Math.cos(a) * r)
    return {
      point: normal.clone().multiply(new Vector3(0.52, 0.46, 0.424)),
      normal,
      color: random() < 0.6 ? '#64351d' : '#ab6933',
      length: 0.017 + random() * 0.023,
      sweep: 0.012,
    }
  })
  // A short honey-colored fringe softens the transition to the darker crown.
  coat(head, 'Bee_BrowFur', 650, () => {
    const y = 0.55 + 0.45 * random(),
      a = (random() - 0.5) * Math.PI,
      r = Math.sqrt(1 - y * y)
    const normal = new Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
    return {
      point: normal.clone().multiply(new Vector3(0.52, 0.46, 0.424)),
      normal,
      color: normal.z > 0.45 ? '#f9bc49' : '#895123',
      length: 0.008 + random() * 0.02,
      sweep: 0.008,
    }
  })
  const catchlight = paint('#faf6ee', 0.4, { emissive: '#e8e3df' })
  const smile = new CatmullRomCurve3(
    [
      [-0.109, -0.142, 0.395],
      [-0.061, -0.182, 0.387],
      [0, -0.193, 0.386],
      [0.061, -0.182, 0.387],
      [0.109, -0.142, 0.395],
    ].map(vector),
  )
  part(head, 'Bee_Smile', [0, 0, 0], new TubeGeometry(smile, 20, 0.013, 8, false), cuticle)
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right'
    const pivot = part(head, 'Bee_' + label + 'EyePivot', [side * 0.234, 0.036, 0.318])
    const lens = part(pivot, 'Bee_' + label + 'Eye', [0, 0, 0], facets, eye)
    lens.scale.set(0.151, 0.19, 0.114)
    lens.rotation.y = side * 0.38
    const sparkle = (suffix, x, y, radius) => {
      const z = 0.114 * Math.sqrt(1 - (x / 0.151) ** 2 - (y / 0.19) ** 2)
      const point = new Vector3(x, y, z).applyEuler(lens.rotation)
      oval(pivot, 'Bee_' + label + suffix, point.toArray(), [radius, radius, radius * 0.56], catchlight)
    }
    sparkle('Catchlight', -0.036, 0.081, 0.037)
    sparkle('Glint', 0.04, 0.038, 0.014)
    const feeler = part(head, 'Bee_' + label + 'Antenna', [side * 0.14, 0.357, 0.11])
    const points = [
      [0, 0, 0],
      [side * 0.032, 0.17, 0.054],
      [side * 0.13, 0.282, 0.1],
      [side * 0.224, 0.31, 0.154],
      [side * 0.276, 0.273, 0.201],
    ].map(vector)
    part(
      feeler,
      label + '_Flagellum',
      [0, 0, 0],
      new TubeGeometry(new CatmullRomCurve3(points), 18, 0.019, 8, false),
      cuticle,
    )
    oval(feeler, label + '_Tip', points.at(-1).toArray(), [0.049, 0.055, 0.048], cuticle)
  }
}

// The bent tibia on each hind leg carries its own load. All joints use
// thorax-relative pivots so the feet and pollen tuck together in cruise.
function legs(root, side, label) {
  const styles = [
    [
      'Front',
      0.56,
      [
        [0, 0, 0],
        [0.15, -0.15, 0.12],
        [0.21, -0.32, 0.39],
        [0.15, -0.54, 0.46],
        [0.13, -0.61, 0.58],
      ],
    ],
    [
      'Mid',
      0.31,
      [
        [0, 0, 0],
        [0.24, -0.14, 0.04],
        [0.38, -0.33, -0.08],
        [0.37, -0.55, -0.23],
        [0.4, -0.61, -0.36],
      ],
    ],
    [
      'Rear',
      0.06,
      [
        [0, 0, 0],
        [0.25, -0.04, -0.13],
        [0.38, -0.26, -0.5],
        [0.36, -0.39, -0.77],
        [0.31, -0.45, -0.98],
        [0.26, -0.45, -1.04],
      ],
    ],
  ]
  for (const [kind, z, points] of styles) {
    const rear = kind === 'Rear'
    const mount = part(root, 'Bee_' + label + kind + 'Leg', [side * 0.215, -0.18, z])
    const coords = points.map(([x, y, z]) => [side * x, rear ? y : y * 0.85, z])
    part(
      mount,
      kind + label + '_Segments',
      [0, 0, 0],
      path(coords, rear ? [0.049, 0.064, 0.079, 0.044, 0.024, 0.02] : [0.048, 0.038, 0.032, 0.026, 0.019]),
      joint,
    )
    const [x, y, zTip] = coords.at(-1)
    const foot = oval(
      mount,
      kind + label + '_Foot',
      [x, y, zTip],
      rear ? [0.037, 0.033, 0.067] : [0.032, 0.03, 0.05],
      cuticle,
    )
    foot.rotation.x = kind === 'Front' ? 0.44 : -0.42
    // Short bristles follow each segment. Keep the fine hairs off the feet.
    coat(mount, kind + label + '_Bristles', rear ? 205 : 105, () => {
      const index = 1 + Math.floor(random() * (rear ? 3 : 2))
      const a = vector(coords[index]),
        b = vector(coords[index + 1])
      const axis = b.clone().sub(a).normalize()
      const radial = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(axis).normalize()
      const point = a.lerp(b, random()).addScaledVector(radial, rear ? [0, 0.065, 0.051, 0.026][index] : 0.028)
      return {
        point,
        normal: radial,
        color: random() < 0.6 ? '#a06d3b' : '#40291b',
        length: 0.012 + random() * 0.019,
        sweep: 0.019,
      }
    })
    if (rear) {
      oval(mount, label + '_Tibia', [side * 0.33, -0.16, -0.34], [0.083, 0.105, 0.243], cuticle).rotation.x = -0.52
      const basket = part(mount, 'Bee_' + label + 'PollenBasket', [side * 0.41, -0.176, -0.38])
      const grains = Array.from({ length: 34 }, () => {
        const r = 0.028 + random() * 0.029
        return new SphereGeometry(r, 6, 4).translate(
          (random() - 0.5) * 0.092,
          (random() - 0.5) * 0.14,
          (random() - 0.5) * 0.235,
        )
      })
      part(basket, label + '_Pollen', [0, 0, 0], mergeGeometries(grains), pollen)
    }
  }
}

function wing(root, side, name) {
  const hinge = part(root, name, [side * 0.255, 0.27, 0.38])
  const veins = []
  // Span, leading edge and trailing edge of each cross-section in the wing plane.
  function foil(suffix, sections) {
    const vertices = [],
      indices = []
    const edge = (i, t) => {
      const [x, front, back] = sections[i]
      return [side * x, Math.sin(x * 1.8) * 0.048 + 0.04 * t * (1 - t), front + (back - front) * t]
    }
    for (let i = 0; i < sections.length; i++) {
      for (let j = 0; j <= 4; j++) {
        vertices.push(...edge(i, j / 4))
        const n = i * 5 + j
        if (i && j) indices.push(n - 6, n - 5, n, n - 6, n, n - 1)
      }
      if (i) {
        for (const t of [0, 0.32, 0.68, 1])
          veins.push(rod(edge(i - 1, t), edge(i, t), t === 0 ? 0.009 : 0.0045, 0.004, 4))
        if (i > 1 && i < sections.length - 1) {
          veins.push(rod(edge(i - 1, 0.32), edge(i, 0.68), 0.004, 0.003, 4))
          if (i % 2 === 0) veins.push(rod(edge(i, 0.68), edge(i - 1, 1), 0.004, 0.003, 4))
        }
      }
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    part(hinge, name + '_' + suffix, [0, 0, 0], geo, membrane)
  }
  foil('ForeWing', [
    [0, 0.035, -0.05],
    [0.26, 0.094, -0.16],
    [0.54, 0.13, -0.232],
    [0.88, 0.147, -0.33],
    [1.2, 0.123, -0.4],
    [1.48, 0.057, -0.41],
    [1.65, -0.037, -0.323],
    [1.72, -0.142, -0.21],
  ])
  foil('HindWing', [
    [0, -0.03, -0.08],
    [0.29, -0.157, -0.32],
    [0.52, -0.235, -0.493],
    [0.77, -0.304, -0.57],
    [1.0, -0.36, -0.52],
    [1.1, -0.39, -0.433],
  ])
  part(hinge, name + '_Veins', [0, 0, 0], mergeGeometries(veins), vein)
}

const scene = new Group()
const bee = part(scene, 'Bee_Player_Root', [0, 0, 0])
abdomen(bee)
oval(bee, 'Bee_Thorax', [0, 0.025, 0.326], [0.399, 0.398, 0.482], velvet)
down(bee, 'Bee_ThoraxFur', [0, 0.025, 0.326], [0.397, 0.397, 0.48], 7400, 0.069, [
  '#efbf76',
  '#e79f33',
  '#d78528',
  '#e5ae60',
  '#a06827',
])
face(bee)
for (const side of [-1, 1]) {
  const label = side < 0 ? 'Left' : 'Right'
  legs(bee, side, label)
  wing(bee, side, 'Bee_' + label + 'Wing')
}
const result = await new GLTFExporter().parseAsync(bee, { binary: true, trs: true })
await mkdir(dirname(outputPath), { recursive: true })
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const document = await io.readBinary(new Uint8Array(result))
await document.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
const packed = await io.writeBinary(document)
await writeFile(outputPath, packed)
console.log('Wrote worker honeybee', packed.byteLength, 'bytes')
