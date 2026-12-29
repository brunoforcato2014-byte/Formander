# ADR 001 — Initial foundation

Angular 21 runs on local Node 22.13. Cloudflare Worker handles diagnostics and a local experimental SQLite Durable Object. Phase is a fixed upstream submodule. A dedicated browser worker initializes independently of Angular, but cannot load Phase until a real upstream WASM artifact is built. GO/NO-GO: **NO-GO for gameplay architecture** pending four-player engine, projection and checkpoint proof. This does not block local infrastructure work.

Local verification: Angular production build and unit tests passed; Worker typecheck and dry run passed; `/api/v1/health` returned `ok`, `/api/v1/version` returned `0.1.0`, Durable Object probe persisted count 1, and its hibernation API WebSocket echoed `hello`. Phase tests and WASM build were not run. Wrangler 4.50.0 was selected because current Wrangler 4.177.0 requires Node 22.19.0, above the installed 22.13.0. This pins a 2025-11-18 compatibility date; upgrade Node and Wrangler together before deployment.

Playwright Chromium E2E passed for the local diagnostic screen and verified backend and dedicated worker indicators. The Phase WASM indicator correctly remained unavailable because no artifact was built.
