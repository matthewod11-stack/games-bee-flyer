# Bee Flyer Project Instructions

## Product Intent

Bee Flyer is intended to become a lifelike bee and backyard simulator based on
the user's in-laws' actual backyard. The target experience should make the
player feel embodied at bee scale in a recognizable, ecologically alive place.

The current repository is an arcade-style browser prototype with useful flight,
input, camera, gameplay-loop, testing, and asset foundations. Do not mistake its
current abstractions, placeholder geometry, or historical scope exclusions for
the final product direction.

## Authority And Decision Making

Use this order when sources disagree:

1. The user's explicit, current direction.
2. Current code, runtime evidence, tests, and inspected source assets.
3. This `AGENTS.md`.
4. Approved current specifications and implementation plans.
5. `PROGRESS.md`, older plans/specifications, and README narrative.

Treat dated design documents as decision history. Revalidate their assumptions
before carrying them into new work. In particular, older statements placing
realistic bee simulation out of scope no longer define the project's destination.

Do not invent details about the real backyard, bee behavior, visual targets, or
desired realism when reference evidence or a user decision is missing. Record
the evidence gap and request the specific reference or decision needed.

## Current Architecture

- `src/game/`: serializable simulation state, movement, collisions, pollen,
  delivery, scoring, level data, and pure math.
- `src/input/`: keyboard and gamepad mapping into abstract player actions.
- `src/scene/`: React Three Fiber rendering, bee presentation, camera, yard
  composition, collectibles, and debug visualization.
- `src/ui/`: menus, controller setup, HUD, and options.
- `public/assets/`: browser-runtime GLB assets.
- `docs/assets/bee-flyer-asset-source-register.json`: asset provenance and
  licensing record.
- `docs/superpowers/`: dated design and implementation history.
- `PROGRESS.md`: current session status, verification evidence, and next steps.

Keep authoritative simulation behavior out of React components and rendering
helpers. Visual animation may respond to simulation state, but it must not
silently become a second physics model. Keep physical input mapping behind the
existing action abstraction.

## Simulation And Experience Rules

- Treat the current heading, velocity interpolation, assisted hover, altitude
  clamps, and AABB collision response as prototype behavior, not validated bee
  aerodynamics.
- Establish measurable baselines before changing flight feel. Evaluate control
  response, camera behavior, collision behavior, scale perception, and frame
  performance separately where practical.
- Preserve deterministic, testable simulation seams when increasing fidelity.
- Do not add realism merely as numerical complexity. New behavior should improve
  the embodied bee-scale experience and be supported by research, reference
  evidence, or playtest results.
- Controller-first play remains a current product constraint unless the user
  changes it. Keyboard is the development and accessibility fallback.
- Automated correctness is necessary but cannot establish whether flight feels
  lifelike, the yard is recognizable, or the camera conveys bee scale. Those
  claims require playtest or visual evidence.

## Backyard, Art, And Assets

- Generated GLBs, procedural plants, and blockout geometry are replaceable
  prototype assets. Preserve useful placement and pipeline work without treating
  the current visuals as final art direction.
- Keep collision proxies logically separate from visible art meshes.
- Maintain the asset source register for every runtime asset. Reject assets with
  unclear licensing or redistribution terms.
- Preserve stable scale, orientation, pivots, runtime paths, and named nodes when
  code depends on them. Validate asset existence, format, and size.
- Keep private family photographs, location details, and other identifying
  reference material out of Git and external services unless the user explicitly
  approves a specific use.
- Do not claim the yard matches the real location without direct comparison to
  approved references from representative viewpoints.

## Commands

Requirements: Node.js 22.12 or newer and npm 10.5.1 or newer.

```bash
npm ci
npm run dev
npm test
npm run lint
npm run build
npm run test:e2e
npm run assets:validate
```

`npm run lint` currently performs the TypeScript build/typecheck. The browser
smoke suite requires Playwright Chromium (`npx playwright install chromium`).

## Testing And Verification

- Discover and run the relevant existing tests before and after code changes.
- Write a failing test before implementing a feature or bugfix when the behavior
  can be expressed deterministically.
- After multi-file changes, run the full applicable unit suite and report exact
  pass/fail counts. Also run `npm run lint`, `npm run build`, and
  `git diff --check`.
- Run `npm run assets:validate` for asset-register or runtime-asset changes.
- Run the Playwright smoke suite for user-flow, canvas-shell, menu, input, or HUD
  changes. Use representative screenshots and manual playtesting for material
  scene, camera, scale, or flight-feel changes.
- Confirm remote CI is green before merging; local success is not CI evidence.
- Preserve reduced-motion behavior and controller/keyboard coverage when changing
  animation, camera, input, or menus.

## Documentation And Workflow

- Search the codebase and design history before introducing a new system.
- Treat plans, research, experiments, rejected approaches, and playtest findings
  as project deliverables when they affect future decisions.
- Update `PROGRESS.md` at meaningful milestones with completed work, current
  limitations, verification evidence, and the most useful next step.
- Keep durable rules here. Keep transient status, session history, and temporary
  task lists in `PROGRESS.md` or a dated plan.
- Preserve unrelated working-tree changes. Use an isolated worktree for parallel
  or risky work, and verify the active branch and repository before Git writes.
