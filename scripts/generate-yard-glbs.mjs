import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import {
  BoxGeometry,
  PlaneGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'

class NodeFileReader {
  result = null
  onloadend = null

  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer
      this.onloadend?.()
    })
  }
}

globalThis.FileReader = globalThis.FileReader ?? NodeFileReader

const materials = {
  leafA: new MeshStandardMaterial({ color: '#4c773f', roughness: 0.92 }),
  leafB: new MeshStandardMaterial({ color: '#6b8f4a', roughness: 0.94 }),
  stem: new MeshStandardMaterial({ color: '#4f7d3e', roughness: 0.84 }),
  poppy: new MeshStandardMaterial({
    color: '#ff7812',
    emissive: '#a95d12',
    emissiveIntensity: 0.08,
    roughness: 0.62,
    side: DoubleSide,
  }),
  sage: new MeshStandardMaterial({
    color: '#9a7ad7',
    emissive: '#4f3c89',
    emissiveIntensity: 0.08,
    roughness: 0.66,
    side: DoubleSide,
  }),
  buckwheat: new MeshStandardMaterial({
    color: '#efe6c8',
    emissive: '#776b4f',
    emissiveIntensity: 0.06,
    roughness: 0.7,
    side: DoubleSide,
  }),
  lupine: new MeshStandardMaterial({
    color: '#7f8bdc',
    emissive: '#34418f',
    emissiveIntensity: 0.08,
    roughness: 0.66,
    side: DoubleSide,
  }),
  terracotta: new MeshStandardMaterial({ color: '#9b5335', roughness: 0.88 }),
  soil: new MeshStandardMaterial({ color: '#3b2a1d', roughness: 0.96 }),
  wood: new MeshStandardMaterial({ color: '#6b432d', roughness: 0.82 }),
  darkWood: new MeshStandardMaterial({ color: '#4d2f24', roughness: 0.86 }),
  poolStone: new MeshStandardMaterial({ color: '#d4c7b2', roughness: 0.72 }),
  wicker: new MeshStandardMaterial({ color: '#8a6b52', roughness: 0.86 }),
}

function mesh(name, geometry, material, { position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const item = new Mesh(geometry, material)
  item.name = name
  item.position.set(...position)
  item.rotation.set(...rotation)
  item.scale.set(...scale)
  item.castShadow = true
  item.receiveShadow = true
  return item
}

function buildPoppy() {
  const root = new Group()
  root.name = 'Yard_Flower_CaliforniaPoppy_Root'
  root.add(mesh('Poppy_Stem', new CylinderGeometry(0.024, 0.04, 0.68, 9), materials.stem, {
    position: [0, 0.08, 0],
  }))
  // Broad overlapping petals, curled at the edges and gently fluted at the lip.
  const petal = new PlaneGeometry(1, 1, 12, 8)
  const points = petal.attributes.position
  for (let i = 0; i < points.count; i++) {
    const t = points.getY(i) + 0.5
    const u = points.getX(i) * 2
    const width = 0.04 + Math.sin(t * 2.05) * 0.42
    const lip = t ** 3 * (0.025 * Math.sin(u * 10) + 0.09 * u ** 2)
    points.setXYZ(i, u * width, 0.4 + 0.24 * t ** 1.5 + lip, 0.06 + t * (0.58 - 0.17 * u ** 2))
  }
  petal.computeVertexNormals()
  for (let i = 0; i < 5; i++) {
    root.add(mesh('Poppy_Petal_' + i, petal, materials.poppy, {
      rotation: [0, i * Math.PI * 0.4, 0.12],
    }))
  }
  const gold = new MeshStandardMaterial({ color: '#ffc228', roughness: 0.9 })
  const stamen = new SphereGeometry(1, 7, 5)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4
    const r = 0.035 * Math.sqrt(i)
    root.add(mesh('Poppy_Stamen_' + i, stamen, gold, {
      position: [Math.cos(a) * r, 0.48, Math.sin(a) * r],
      scale: [0.029, 0.08 + 0.035 * Math.sin(a), 0.029],
    }))
  }
  return root
}

function buildSage() {
  const root = new Group()
  root.name = 'Yard_Flower_HummingbirdSage_Root'
  root.add(
    mesh('Yard_Flower_HummingbirdSage_Stem', new CylinderGeometry(0.026, 0.04, 1.1, 8), materials.stem, {
      position: [0, 0.35, 0],
    }),
  )
  for (let i = 0; i < 7; i += 1) {
    root.add(
      mesh(`Yard_Flower_HummingbirdSage_Bloom_${i + 1}`, new SphereGeometry(0.12, 10, 8), materials.sage, {
        position: [Math.sin(i) * 0.16, 0.56 + i * 0.08, Math.cos(i) * 0.12],
        scale: [0.9, 0.62, 1.2],
      }),
    )
  }
  return root
}

function buildBuckwheat() {
  const root = new Group()
  root.name = 'Yard_Flower_CaliforniaBuckwheat_Root'
  root.add(
    mesh('Yard_Flower_CaliforniaBuckwheat_Stem', new CylinderGeometry(0.028, 0.045, 1, 8), materials.stem, {
      position: [0, 0.32, 0],
    }),
  )
  for (let i = 0; i < 9; i += 1) {
    root.add(
      mesh(
        `Yard_Flower_CaliforniaBuckwheat_Cluster_${i + 1}`,
        new SphereGeometry(0.09, 10, 8),
        materials.buckwheat,
        {
          position: [Math.cos(i * 1.7) * 0.24, 0.62 + (i % 3) * 0.05, Math.sin(i * 1.7) * 0.2],
          scale: [1, 0.82, 1],
        },
      ),
    )
  }
  return root
}

function buildLupine() {
  const root = new Group()
  root.name = 'Yard_Flower_SilverBushLupine_Root'
  root.add(
    mesh('Yard_Flower_SilverBushLupine_Stem', new CylinderGeometry(0.026, 0.045, 1.15, 8), materials.stem, {
      position: [0, 0.38, 0],
    }),
  )
  for (let i = 0; i < 8; i += 1) {
    root.add(
      mesh(`Yard_Flower_SilverBushLupine_Bloom_${i + 1}`, new SphereGeometry(0.11, 10, 8), materials.lupine, {
        position: [Math.sin(i * 1.4) * 0.13, 0.55 + i * 0.07, Math.cos(i * 1.4) * 0.1],
        scale: [0.78, 0.58, 1.15],
      }),
    )
  }
  return root
}

function buildShrub() {
  const root = new Group()
  root.name = 'Yard_GardenShrub_Root'
  root.add(mesh('Yard_GardenShrub_MassA', new SphereGeometry(0.68, 16, 10), materials.leafA, { position: [-0.15, 0.45, 0] }))
  root.add(mesh('Yard_GardenShrub_MassB', new SphereGeometry(0.58, 16, 10), materials.leafB, { position: [0.42, 0.52, -0.2] }))
  root.add(mesh('Yard_GardenShrub_MassC', new SphereGeometry(0.5, 16, 10), materials.leafA, { position: [-0.42, 0.5, 0.18] }))
  return root
}

function buildPot() {
  const root = new Group()
  root.name = 'Yard_TerracottaPot_Root'
  root.add(mesh('Yard_TerracottaPot_Body', new CylinderGeometry(0.5, 0.36, 0.72, 18), materials.terracotta, { position: [0, 0.36, 0] }))
  root.add(mesh('Yard_TerracottaPot_Rim', new TorusGeometry(0.5, 0.04, 8, 22), materials.terracotta, { position: [0, 0.72, 0], rotation: [Math.PI / 2, 0, 0] }))
  root.add(mesh('Yard_TerracottaPot_Soil', new CylinderGeometry(0.43, 0.43, 0.04, 18), materials.soil, { position: [0, 0.74, 0] }))
  root.add(mesh('Yard_TerracottaPot_PlantA', new SphereGeometry(0.34, 12, 8), materials.leafA, { position: [0, 1.03, 0], scale: [1, 0.72, 1] }))
  root.add(mesh('Yard_TerracottaPot_PlantB', new SphereGeometry(0.24, 12, 8), materials.leafB, { position: [0.25, 1.08, -0.12], scale: [1, 0.66, 1] }))
  return root
}

function buildPatioChair() {
  const root = new Group()
  root.name = 'Yard_PatioChair_Root'
  root.add(mesh('Yard_PatioChair_Seat', new BoxGeometry(0.9, 0.12, 0.85), materials.wicker, { position: [0, 0.48, 0] }))
  root.add(mesh('Yard_PatioChair_Back', new BoxGeometry(0.9, 0.86, 0.12), materials.wicker, { position: [0, 0.88, 0.42], rotation: [-0.18, 0, 0] }))
  for (const [index, x, z] of [
    [1, -0.36, -0.3],
    [2, 0.36, -0.3],
    [3, -0.36, 0.3],
    [4, 0.36, 0.3],
  ]) {
    root.add(
      mesh(`Yard_PatioChair_Leg_${index}`, new CylinderGeometry(0.025, 0.035, 0.5, 6), materials.darkWood, {
        position: [x, 0.23, z],
      }),
    )
  }
  return root
}

function buildDeckRail() {
  const root = new Group()
  root.name = 'Yard_DeckRail_Root'
  root.add(mesh('Yard_DeckRail_Top', new BoxGeometry(1.8, 0.12, 0.12), materials.darkWood, { position: [0, 0.95, 0] }))
  for (let i = 0; i < 4; i += 1) {
    root.add(mesh(`Yard_DeckRail_Slat_${i + 1}`, new BoxGeometry(0.08, 0.88, 0.08), materials.wood, { position: [-0.66 + i * 0.44, 0.5, 0] }))
  }
  return root
}

function buildPergolaAccent() {
  const root = new Group()
  root.name = 'Yard_PergolaAccent_Root'
  root.add(mesh('Yard_PergolaAccent_BeamA', new BoxGeometry(1.8, 0.12, 0.16), materials.wood, { position: [0, 0.95, 0] }))
  root.add(mesh('Yard_PergolaAccent_BeamB', new BoxGeometry(0.16, 0.12, 1.2), materials.wood, { position: [0, 1.08, 0] }))
  return root
}

function buildPoolCoping() {
  const root = new Group()
  root.name = 'Yard_PoolCoping_Root'
  root.add(mesh('Yard_PoolCoping_LongA', new BoxGeometry(1.6, 0.08, 0.16), materials.poolStone, { position: [0, 0.04, -0.42] }))
  root.add(mesh('Yard_PoolCoping_LongB', new BoxGeometry(1.6, 0.08, 0.16), materials.poolStone, { position: [0, 0.04, 0.42] }))
  root.add(mesh('Yard_PoolCoping_ShortA', new BoxGeometry(0.16, 0.08, 0.7), materials.poolStone, { position: [-0.72, 0.04, 0] }))
  root.add(mesh('Yard_PoolCoping_ShortB', new BoxGeometry(0.16, 0.08, 0.7), materials.poolStone, { position: [0.72, 0.04, 0] }))
  return root
}

const assetBuilders = {
  'flower-california-poppy-v1': buildPoppy,
  'flower-hummingbird-sage-v1': buildSage,
  'flower-california-buckwheat-v1': buildBuckwheat,
  'flower-silver-bush-lupine-v1': buildLupine,
  'garden-shrub-v1': buildShrub,
  'terracotta-pot-v1': buildPot,
  'patio-chair-v1': buildPatioChair,
  'deck-rail-v1': buildDeckRail,
  'pergola-accent-v1': buildPergolaAccent,
  'pool-coping-v1': buildPoolCoping,
}

const exporter = new GLTFExporter()

for (const [key, build] of Object.entries(assetBuilders)) {
  const outputPath = resolve(`public/assets/yard/generated/${key}.glb`)
  const result = await exporter.parseAsync(build(), {
    binary: true,
    trs: true,
    onlyVisible: true,
    truncateDrawRange: true,
  })
  const buffer = Buffer.from(result)
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, buffer)
  console.log(`Wrote ${outputPath} (${buffer.length} bytes)`)
}
