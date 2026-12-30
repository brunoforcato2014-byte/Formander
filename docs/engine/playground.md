# Engine Playground

The local `/playground` route is a host-only diagnostic UI. Angular reads a viewer projection and legal actions from `WorkerEngineClient`; the dedicated worker executes the pinned Phase WASM. It does not implement Magic rules or guest transport.

## Run locally

From the repository root, install dependencies with `pnpm install --frozen-lockfile`. Prepare the curated Phase fixture with `pnpm playground:prepare`. This creates ignored files in `build/playground/`: `cards.json`, `decks.json`, and a provenance manifest with the Phase revision and SHA-256 hashes. The fixture selects 24 existing cards from `vendor/phase/crates/engine/tests/fixtures/integration_cards`. Four mono-color Commander decks each contain one commander, 95 matching basic lands and four distinct spells. These are diagnostic decks, not group decks or a claim that every selected card's abilities work.

Put compatible `engine_wasm.js`, `engine_wasm_bg.wasm` and `manifest.json` in `apps/web/public/phase/`. Build them with `pnpm phase:build` in a suitable pinned Rust environment, or download the `phase-wasm-dev` or `phase-wasm-release` artifact from a successful run of `.github/workflows/phase.yml`. Check the files with `node scripts/phase-build/check-artifact.mjs apps/web/public/phase wasm-dev` (or `release`). New manifests include file hashes. The local Windows installation lacks Rust; a verified release artifact from CI was used for the browser test described below.

Run `pnpm playground` and open [http://localhost:4200/playground](http://localhost:4200/playground). The command prepares the fixture and starts Angular; it does not rebuild Rust. The route accepts only a localhost hostname. In the UI, initialize WASM, choose `build/playground/cards.json`, choose `build/playground/decks.json`, then create the game with seed 42. The format configuration comes from Phase's `getFormatRegistry()` binding, not a TypeScript rules copy.

Select P1–P4 to obtain a fresh projection and legal actions for that seat. The previous projection is cleared immediately when changing seats. Action buttons submit the exact `GameAction` returned by Phase and refresh only after the worker replies. The JSON inspector is collapsed by default and contains private data for the selected seat. Do not share screenshots or payloads without checking them. Checkpoints stay in memory in the tab; restore creates a new worker and reloads the catalog. Nothing is sent to Cloudflare.

## Verified scope and limitations

Locally, `pnpm exec playwright test tests/e2e/playground.spec.ts` passed with both the pinned Phase 0.153.0 release and wasm-dev artifacts, tested one profile at a time. The ZIPs matched their published GitHub artifact SHA-256 digests; the extracted files matched the pinned revision and were hashed into local manifests. The test verified a four-seat game with 40 life, seven-card opening hands, P2's own hand visible while P1's is redacted, one P1 keep decision, a checkpoint restored in a new worker, and a subsequent P2 keep decision. The test saved a screenshot under ignored `test-results/playground.png`. This does not prove full R03, R19 or R24: library order, all private fields, mulligan variants and RNG equivalence remain untested. Source inspection shows host restore reseeds RNG.

The current interface offers generic action JSON. Complex choices, target selection, combat controls, card detail inspection, mobile device measurement and terminal-game automation remain pending. A rejected action or timeout is shown as an error; the session must be reset after an indeterminate mutation. The fixture's card pool is intentionally small, and its card text is not redistributed as a committed artifact.

The CI browser job is configured to run the playground test against both dev and release WASM. Results for this new workflow revision are pending until the branch is pushed and Actions completes. The existing multiplayer release gate remains NO-GO.
