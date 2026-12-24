# First Light assets

First Light is the default course. Run `npm ci` and `npm run build` to make a complete playable copy in `dist/`. The release includes the finished lighting bake and game meshes. Building the game requires no Blender installation or separate asset download.

## Runtime

- The level in `src/game/firstLight.ts` uses metres. The renderer loads the garden from `public/assets/first-light/garden.glb`. Keep its distinct material names, 35 mesh batches, instancing, Meshopt streams, vertex colors and petal UVs intact.
- The title is a render of the original character. Once flight starts, the scene and bee are rendered in real time. The player and sky use the existing bee and garden assets.
- The diffuse light map stores a neutral receiver with 36% reflectance. The material extras hold the orthographic projection. The shader applies this to the garden floor and pool cover and retains specular reflections. The glass uses a panorama. Four height maps add relief to wood, bark and brick. Changes to geometry or sun direction need a new light bake.

## Replacing the exported files

Keep Blender sources and reference material outside this repository. With a reviewed set of game exports, run `npm run assets:prepare -- /path/to/exports`. The importer accepts only the eight named files in `scripts/first-light.mjs`. It removes authoring comments and metadata from JPEGs and embedded PNGs without changing pixels. Inspect each export for private content before committing. Update the hashes and byte total in the [source register](bee-flyer-asset-source-register.json) after review. Run `npm run assets:validate`, `npm test`, `npm run build` and `npm run test:production`.

## Rights

The scene, models made for Bee Flyer and renders are project artwork approved for distribution in the game. The [register](bee-flyer-asset-source-register.json) lists the source pages for all thirteen [Poly Haven CC0](https://polyhaven.com/license) inputs. The artwork approval does not grant a license to the separate authoring files or the codebase.
