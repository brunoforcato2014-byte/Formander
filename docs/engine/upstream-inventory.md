# Upstream inventory

- Remote: `https://github.com/phase-rs/phase`; pinned submodule `9de77673d732be407e80cacb187ed195abd94abc`.
- Workspace: `Cargo.toml` includes `crates/*`; production core is `phase-ast`, `phase-parser`, `phase-engine`, `engine-wasm`. `state-codec`, `server-core`, `phase-ai` and other crates are supporting or optional for this architecture. No pruning has occurred.
- Toolchain: `rust-toolchain.toml` selects `nightly-2026-11-19` and `wasm32-unknown-unknown`; `.nvmrc` selects Node `24.22.1`; README pins `wasm-bindgen-cli 0.2.121` to Cargo.lock.
- Build: `scripts/build-wasm.sh` builds `engine-wasm` and `draft-wasm`, generates `client/src/wasm/engine_wasm.js` and `engine_wasm_bg.wasm`, and checks the 16 MiB WASM shadow stack.
- Test harness: `crates/engine/src/game/scenario.rs` exports `GameScenario` and `GameRunner`. `crates/engine/tests/integration/shard_2.rs` includes a four-player Commander Aether Gale scenario. Our probe lives outside the submodule and is copied into its test tree only during the test command.
- Licenses: `LICENSE-MIT` and `LICENSE-APACHE` permit either license for code; original notices must remain. Card art and data are separate. No Phase source has been modified.
- React client, Tauri and upstream server remain in the submodule for build and reference purposes. Their removal could break scripts or bindings; no cleanup is approved by tests yet.
