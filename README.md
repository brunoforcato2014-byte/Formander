# Formander

Commander web project. The current screen diagnoses the local API, browser worker and Phase WASM availability. It is not yet a playable game. ADR 002 chooses a future Formander-maintained Rust engine derived from Phase; its feasibility gate has not passed, so the pinned upstream submodule remains the only engine source.

## Local start

Requires Git, Node 22.12+ (22.13 tested), pnpm 11.25.0. Run `git submodule update --init`, `pnpm install`, then `pnpm dev`. Open http://localhost:4200. The API listens on http://localhost:8787. Run `pnpm build`, `pnpm typecheck`, and `pnpm test` for checks. No Cloudflare account is needed for local Wrangler development.

On Windows, if `pnpm` is not recognized, run `npm install --global pnpm@11.25.0` in PowerShell and open a new terminal. Verify with `pnpm --version`. The npm user bin directory (`%APPDATA%\npm`) must be on your user PATH. Use `pnpm install --frozen-lockfile` to install the repository dependencies.

Phase itself pins Rust `nightly-2026-11-19`, wasm target, `wasm-bindgen-cli 0.2.121`, and Node 24.22.1. Run `pnpm phase:build` after installing these tools. See [integration notes](docs/phase-integration.md). On Windows use WSL2 Ubuntu for the Bash build. The current machine lacks Rust and has Node 22.13, so the WASM diagnostic remains unavailable.

Run `powershell -File scripts/setup/check-environment.ps1` (or `bash scripts/setup/check-environment.sh`) to inspect prerequisites. The `scripts/engine-build/test.sh` probe uses the original Phase code and lockfile; it does not modify the pinned commit. The engine validation workflow runs on `feature/formander-engine` and relevant pull requests. See [feasibility status](docs/engine/feasibility-report.md).

No deployment is configured or authorized. `apps/edge/wrangler.jsonc` contains placeholder domains for staging and production; replace them before any manually authorized deployment. Put secrets in Wrangler secrets, never in the repository.

## Local Engine Playground

After preparing a compatible Phase WASM artifact, run `pnpm playground` and open `http://localhost:4200/playground`. Load the generated `build/playground/cards.json` and `decks.json` in the page. The table offers Full Control, Smart Auto-Pass, Auto-Follow, and contextual land play. See [playground instructions](docs/engine/playground.md). The route is local-only and diagnostic; multiplayer remains NO-GO.
