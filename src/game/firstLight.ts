import type { BackyardLevel, FlowerTarget } from './types'

// Game-space metres. Keep the collision proxies independent of the render meshes.
const v = (x: number, y: number, z: number) => ({ x, y, z })
const shape = (id: string, x: number, y: number, z: number, w: number, h: number, d: number) => ({
  id,
  label: id,
  position: v(x, y, z),
  halfExtents: v(w / 2, h / 2, d / 2),
})
const bloom = (id: string, species: string, p: ReturnType<typeof v>, radius: number, score: number): FlowerTarget => ({
  id,
  species,
  position: p,
  tier: 1,
  requiredPollen: 1,
  deliveredPollen: 0,
  deliveryProgress: 0,
  completed: false,
  radius,
  score,
})
const dust = (id: string, p: ReturnType<typeof v>, radius: number) => ({
  id,
  position: p,
  radius,
  value: 1,
  collected: false,
})
export const firstLight: BackyardLevel = {
  flight: { origin: v(-3.399, 0.589, 16.631), heading: 0.1376, board: 0.25 },
  bounds: { min: v(-7.36, 0.06, 0.49), max: v(7.36, 6.6, 22.57) },
  pollen: [
    dust('sunbeam', v(-3.337, 0.694, 16.184), 0.022),
    dust('border', v(-1.51, 0.67, 14.53), 0.235),
    dust('path', v(-1.05, 0.67, 13.59), 0.19),
    dust('pool', v(3.5, 0.71, 12.97), 0.27),
    dust('terrace', v(-0.89, 0.71, 6.56), 0.27),
  ],
  flowers: [
    bloom('flower-poppy', 'California poppy', v(-3.327, 0.699, 16.121), 0.094, 100),
    bloom('border', 'Border poppy', v(-1.343, 0.58, 14.338), 0.205, 150),
    bloom('pool', 'Poolside poppy', v(3.548, 0.68, 12.917), 0.21, 200),
    bloom('terrace', 'Terrace poppy', v(-0.922, 0.68, 6.417), 0.21, 250),
  ],
  obstacles: [
    shape('roof', -3.63, 0.95, 16.89, 0.94, 0.702, 0.7),
    shape('shelf', -3.63, 0.392, 16.81, 0.94, 0.376, 0.868),
    shape('back', -3.63, 0.6, 17.03, 0.91, 0.24, 0.34),
    shape('rear deck', -3.69, 0.11, 16.87, 6.97, 0.22, 2.16),
    shape('studio', -3.17, 1.66, 20.37, 8.1, 3.32, 4.85),
    shape('cottage', 4.5, 1.37, 16.29, 3.1, 2.74, 3.06),
    shape('trunk', 0.87, 3.4, 16.46, 1.19, 6.8, 1.19),
    shape('beds', -5.9, 1.04, 14.1, 2.49, 2.08, 3.22),
    shape('deck', -3.52, 0.45, 1.42, 7.9, 0.91, 2.86),
    shape('grill', -4.67, 0.69, 3.52, 1.58, 1.38, 0.77),
    shape('slats', -5.14, 3.01, 8.15, 4.23, 0.39, 6.02),
    shape('pot', -3.197, 0.32, 16.02, 0.32, 0.22, 0.32),
    ...Array.from({ length: 6 }, (_, i) =>
      shape('step' + i, -1.98, (0.868 - 0.15 * i) / 2, 2.983 + i * 0.274, 2.44, 0.868 - 0.15 * i, 0.28),
    ),
    ...[3.44, 6.85].flatMap((x) => [5.52, 10.76].map((z) => shape('post' + x + z, -x, 1.45, z, 0.2, 2.9, 0.2))),
    ...[0.73, 3.23].map((x) => shape('rail' + x, -x, 0.95, 3.68, 0.135, 1.9, 1.78)),
    shape('rail front', -4.31, 1.39, 2.85, 2.16, 1.0, 0.13),
    shape('parasol', -5.04, 1.43, 8.15, 0.25, 2.86, 0.25),
    shape('table', -5.04, 0.26, 8.15, 1.19, 0.53, 1.19),
    shape('sofa', -6.22, 0.43, 8, 0.91, 0.86, 2.24),
    ...[
      [4.16, 6.42],
      [4.22, 9.91],
      [5.62, 10.03],
      [-5.39, 13.75],
      [-4.19, 13.82],
    ].map(([x, z]) => shape('chair' + x, -x, 0.43, z, 0.96, 0.86, 0.85)),
    shape('planter1', 3.73, 0.15, 12.79, 0.32, 0.3, 0.32),
    shape('planter2', -0.74, 0.15, 6.29, 0.32, 0.3, 0.32),
    shape('pool', 3.52, 0.025, 7.57, 4.68, 0.096, 9.55),
  ],
}
