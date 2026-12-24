# Bee Flyer Progress

Newest session first.

---

## Dec 24, 2026 | Homebase SN30 Pro

Codex verified First Light from a638995. The standard D-pad now works alongside the left stick. B still confirms, A goes back and Start pauses. After focus loss or disconnect, release controls to prevent unintended movement. Raw input is visible for diagnosis only.

All 165 unit tests, type checking, 16 asset entries, the build and five browser tests each in development and production passed. Simulated standard input scored 100 in 3.48 seconds in production. R2 climbed until the HUD indicated pollen below, L2 returned to the poppy, then Start, D-pad down and B restarted at zero. A separate Chrome run on port 5173 used A to leave setup and D-pad up to reach 100. The bundle size warning remains.

Matt's next check is physical play on Homebase. Verify the printed buttons, both triggers and how the hover feels when releasing the stick.

## Dec 24, 2026 | First Light

First Light is now the default course in development and production. The regular build includes the approved garden export and baked light. The old course remains a physics test fixture. This change supersedes the earlier split between a local build and a public build. Keep authoring files and personal reference material out of Git.

- Launch from the hive and follow the pollen. A close camera shows the bee beside the first flower. Four pollinations earn 700 points. Continue exploring after the last delivery.
- Use relative asset URLs and serve the contents of `dist/` at a directory URL ending in a slash. `npm run test:production` checks the production build under `/bee-flyer/`.
- The import script removes embedded export metadata. All 12 textures inside the model and seven standalone images matched the original decoded pixels. See the [asset notes](docs/assets/first-light.md).
- Passed type checking, 158 unit tests, 16 asset entries, five development browser tests and five production Chrome tests. The production keyboard and simulated standard gamepad runs reached the first score in about 3.5 seconds. Physical gamepad feel remains unverified. The static lighting, simplified collision shapes and distant tree cutouts remain approximations. The bundle still triggers Vite's chunk size warning.

## Dec 19 to 20, 2026 | Flight and rendering

The worker has articulated wings, a soft silhouette and a warmer expression. It starts inside the hive and transitions to a short chase view. Slower frames use bounded simulation steps. The arrival camera adjusts to narrow screens and reduced motion disables the focus pass. The garden export batches repeated plants and stores ambient shading on the mesh. Preserve named materials during compression to keep the individual shaders working.

---

## Session: 2026-06-16 15:04

### Completed
- Merged the full-yard visual pass to `main` and resolved the isolated worktree package-lock noise before returning to the main workspace.
- Reopened the local browser preview at `http://127.0.0.1:4173/` and evaluated the in-flight scene against user screenshots.
- Corrected the yard art pass after review: separated pool collision from pool visuals, added water/coping highlights, fence depth, side fencing, background trees, deck/patio detail, and shed detail.
- Added dense bee-scale dressing with planting beds, grass tufts, flower accents, stepping stones, and pebbles.
- Reduced oversized shrub/pot placements so the scene reads less like stacked blockout props.
- Verified the pass with TypeScript, 121 Vitest tests, 3 Playwright e2e tests, production build, and live browser console checks.

### In Progress
- Visual fidelity is now acceptable for this pass, but the next art milestone should replace procedural/prototype pieces with richer authored 3D assets.

### Issues Encountered
- The first merged visual pass still read as a blockout: too much empty sky, duplicate placeholder props, oversized plants, and pool/walls rendered like collision geometry.
- The in-app browser screenshot API timed out on the WebGL canvas, so local Playwright screenshots were used for visual inspection while the in-app browser stayed live.
- Production build still reports the existing Vite large-chunk warning.

### Next Session Should
- Start a focused richer-asset milestone instead of broad yard polish: higher-fidelity plants, patio objects, fence/house silhouettes, and bee-scale set dressing.
- Keep collision proxies invisible or visually separated from art meshes, especially for the pool and obstacles.
- Consider a camera/framing pass after assets improve so the chase view spends less frame space on empty sky.
- Keep using browser/playwright screenshot evidence for visual QA because subjective scene quality is now the primary risk.

---

## Session: 2026-06-16 14:29

### Completed
- Built and review-gated the `codex/bee-flyer-full-yard-visual-pass` branch in `.worktrees/bee-flyer-full-yard-visual-pass`.
- Added a reusable yard asset intake pipeline: source register, validator, generated runtime GLBs, manifest, and GLB coverage tests.
- Rendered whole-yard visual dressing, species-inspired flower assets, tuned yard materials/atmosphere, and added Playwright screenshot evidence.
- Verified the visual branch with asset validation, 121 Vitest tests, typecheck, 3 Playwright tests, production build, desktop/narrow screenshots, and final subagent review.
- Committed the dirty main-worktree bee files as `feat: improve bee rear-view readability`.
- Fixed main-worktree Vitest discovery so nested `.worktrees/**` checkouts do not pollute `npm test`.
- Captured the reusable GLB asset-intake and worktree test-isolation pattern in `solutions/browser-game-glb-asset-intake-and-worktree-test-isolation.md`.

### In Progress
- The full-yard visual pass remains on branch `codex/bee-flyer-full-yard-visual-pass`, ready for merge/review.
- The isolated visual-pass worktree still has unstaged `package-lock.json` normalization noise from baseline install; it was intentionally not committed.

### Issues Encountered
- Running `npm test` from `main` initially discovered tests inside `.worktrees/bee-flyer-full-yard-visual-pass`, causing false failures; fixed by excluding `.worktrees/**` in Vitest config.
- The flower visual renderer now fails fast for unmapped flower ids; current level ids are covered by `yardAssets.test.ts`, but future flower additions need map coverage.

### Next Session Should
- Decide whether to merge or PR `codex/bee-flyer-full-yard-visual-pass`.
- Resolve or intentionally ignore the isolated worktree `package-lock.json` normalization noise before deleting the worktree.
- Consider adding level-derived flower-id coverage or a render fallback before adding new flower species.
- For future third-party assets, keep extending the asset register and GLB manifest tests before runtime use.
- Reuse the solution note when adding new browser-game GLB assets or when nesting local worktrees under a repo root.
