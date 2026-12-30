# Upstream inventory

- Remote: `https://github.com/phase-rs/phase`; pinned submodule `9de77673d732be407e80cacb187ed195abd94abc`.
- Workspace: `Cargo.toml` includes `crates/*`; production core is `phase-ast`, `phase-parser`, `phase-engine`, `engine-wasm`. `state-codec`, `server-core`, `phase-ai` and other crates are supporting or optional for this architecture. No pruning has occurred.
- Toolchain: `rust-toolchain.toml` selects `nightly-2026-11-19` and `wasm32-unknown-unknown`; `.nvmrc` selects Node `24.22.1`; README pins `wasm-bindgen-cli 0.2.121` to Cargo.lock.
- Upstream build: `scripts/build-wasm.sh` builds `engine-wasm` and `draft-wasm` together, generates bindings in `client/src/wasm/`, and checks the 16 MiB WASM shadow stack. Formander's `scripts/phase-build/build.sh` builds only `engine-wasm`, preserving the upstream source and the same stack guard. `draft-wasm` is a separate draft-session module with `draft-core` and `phase-llm/draft`; the Formander worker imports only `engine_wasm.js`. `engine-wasm` itself still depends on `phase-ai`, `phase-llm`, `state-codec`, and the rules engine.
- Test harness: `crates/engine/src/game/scenario.rs` exports `GameScenario` and `GameRunner`. `crates/engine/tests/integration/shard_2.rs` includes a four-player Commander Aether Gale scenario. Our probe lives outside the submodule and is copied into its test tree only during the test command.
- Licenses: `LICENSE-MIT` and `LICENSE-APACHE` permit either license for code; original notices must remain. Card art and data are separate. No Phase source has been modified.
- React client, Tauri and upstream server remain in the submodule for build and reference purposes. Their removal could break scripts or bindings; no cleanup is approved by tests yet.
