# Phase integration inventory

ADR 002 selects a Formander-maintained Rust derivative after a passing feasibility gate. This file records the original Phase build and bindings; see `docs/engine/` for the current inventory and test status.

Pinned submodule: `9de77673d732be407e80cacb187ed195abd94abc` from `phase-rs/phase`. Upstream has MIT and Apache-2.0 licenses; third-party cards and art require separate review. The upstream `rust-toolchain.toml` pins `nightly-2026-11-19` and wasm32 target. README requires `wasm-bindgen-cli 0.2.121`, Node 24.22.1 (`.nvmrc`) and `scripts/build-wasm.sh`.

Inspected `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `docs/AI-CONTRIBUTOR.md`, `rust-toolchain.toml`, build script, licenses, and `crates/engine-wasm/src/lib.rs`. The exported bindings include `ping`, `create_initial_state`, `submit_action(actor, action)`, `get_game_state`, `get_filtered_game_state(viewer)`, `get_legal_actions_js`, `get_legal_actions_for_viewer_js(player_id)`, `get_viewer_snapshot_js(player_id)`, and `restore_game_state(json_str)`. This is an API inventory from source, not runtime proof. The full initialization and action signatures need further inspection before an EnginePort is implemented. No TypeScript game engine has been substituted.

Build and tests could not run on the current Windows environment: `rustc`, `cargo`, `rustup`, wasm target and wasm-bindgen CLI are absent. Node is 22.13.0, below upstream's 24.22.1. WSL2 is present but only the Docker Desktop distribution is installed. Use WSL2 Ubuntu and install the pinned toolchain, then run `pnpm phase:build` and upstream tests. The script copies the real generated JS and WASM into the Angular public directory. The browser worker imports them and invokes the actual `ping` export; without an artifact it reports a load error.

To update: create an integration branch, `git -C vendor/phase fetch`, checkout a reviewed commit, run upstream and Formander tests, update this document and coverage before merging.
