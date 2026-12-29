# Engine adapter

`WorkerEngineClient` is a browser-host-only bridge to the pinned Phase WASM. It uses a versioned request/reply protocol and serializes commands in the dedicated worker. Do not forward trusted methods or results (`loadCardDatabase`, `createGame`, `serialize`, `restore`) to a guest. Network guests must receive only `getPlayerView(seat)` plus the viewer-scoped legal actions for their authorized seat.

Call `initialize()` and check `sourceRevision`/`engineVersion`, load an engine-compatible binary card database, then call `createGame` with four legal deck lists and an engine format config. The worker calls the actual `initialize_multiplayer_host_game` export. `restore` uses `resume_multiplayer_host_state` and requires a fresh worker with the same card database loaded. The adapter deliberately passes Phase errors through; it does not supply fallback rules or synthetic state.

The root `pnpm phase:build` command generates the WASM bindings and a manifest in `apps/web/public/phase/`. The generated artifacts are ignored by Git. The browser diagnostic proves loading and `ping` only; game creation and all privacy boundaries still require end-to-end tests before use with guests.
