# Bee Flyer

First Light is the default Bee Flyer game. Fly a tiny bee out of the hive,
collect pollen and hover over four poppies in a 3D garden.

The project is built with TypeScript, React, Vite, React Three Fiber, and
Three.js. It is an active work in progress.

## Run locally

Requirements:

- Node.js 22.12 or newer
- npm 10.5.1 or newer

```bash
npm ci
npm run dev -- --port 5186 --strictPort
```

Open <http://127.0.0.1:5186>.

Press Enter or the bottom face button on a standard controller. Fly straight
through the gold pollen and release the stick or W. Hover by the poppy for a
second to score 100 points. See the [playtest handoff](HANDOFF.md).

## Production

Run `npm run build` after `npm ci`. Serve the entire `dist/` directory at the site root or under a path such as `/bee-flyer/` with a trailing slash. All required artwork ships in the checkout. See [First Light assets](docs/assets/first-light.md) for credits and export checks.

## Controls

- Left stick, D-pad or `WASD` / arrows: thrust, reverse and turn
- Right trigger or `Space`: ascend
- Left trigger or `Shift`/`Ctrl`: descend
- Start/Plus or `Esc`: pause
- `R`: reset during development

Controller mappings can vary by browser and controller mode, so the game
includes a controller setup screen with live input feedback. Raw mappings are readout-only.

## Verify

```bash
npm test
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:production
npm run assets:validate
```

See [PROGRESS.md](PROGRESS.md) for the latest project status and
[docs/superpowers/specs](docs/superpowers/specs) for the design history.

## License

No license has been selected yet.
