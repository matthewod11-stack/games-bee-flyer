# Bee Flyer | First Light

Fly from the hive, gather golden pollen and hover over poppies in a sunlit garden.

## Run the game

Use `npm ci` and `npm run dev` for local play. Press Enter or the bottom face button, hold W or push the left stick forward, then release at the first pollen pickup. Hover for a second to score 100 points. Finish all four flowers for 700 points. Press Escape or Start to pause.

## Static build

Run `npm run build` and serve the contents of `dist/` together at `/bee-flyer/` or another directory URL. Preserve the trailing slash. Run `npm run test:production` to test that path locally. Site deployment is separate.

[Cover](docs/arcade/bee-flyer.webp) · 1600 × 900 · [Generation prompt](docs/arcade/cover-prompt.txt)

Alt text for the cover is “A pollen-laden honeybee hovers over an orange poppy in sunlight.” The illustration was generated from text for this project with OpenAI image generation. It is separate from gameplay.

The [asset register](docs/assets/bee-flyer-asset-source-register.json) and [First Light notes](docs/assets/first-light.md) cover runtime assets and licensing. Keep personal reference material and authoring files outside the public release.
