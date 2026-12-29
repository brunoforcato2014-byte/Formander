# Dependency map

```text
phase-ast ────────┐
                 ├─> phase-engine ─> engine-wasm ─> generated JS/WASM ─> Formander worker
phase-parser ─────┘          │
                             ├─> state-codec (snapshot/delta transport)
                             └─> phase-ai (optional, not MVP)
```

The pinned Phase `Cargo.toml` also includes draft, server, broker and utility crates. Its `build-wasm.sh` currently builds both engine and draft WASM in one Cargo invocation to share feature resolution; a future Formander-only build must verify that removing draft does not change the engine artifact or required tests. No dependency has been removed.
