# Engine feasibility — in progress

Verdict: **NO-GO for multiplayer gameplay**. Source inspection confirms candidate APIs and existing tests, but local Rust/WASM execution and the critical Commander/privacy/restore matrix have not passed. Do not promote a Formander Engine copy yet.

| Requirement                                               | Source evidence                                                     | Executed here | Status                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------- | ------------- | ----------------------------------------------------------- |
| Four seats, 40 life                                       | `GameScenario::new_with_format(FormatConfig::commander(), 4, seed)` | No            | Probe queued for CI                                         |
| Priority and checkpoint                                   | `GameRunner::act`, `PersistedGameState`                             | No            | Probe queued for CI; pending decision contexts untested     |
| Private hands                                             | `filter_state_for_viewer`                                           | No            | Sentinel probe queued for CI; logs/choices/library untested |
| Stack and Commander replacement                           | Four-seat Aether Gale upstream test                                 | No            | Selected for CI; not full Commander coverage                |
| WASM in browser                                           | `engine-wasm` and build script                                      | No            | Build/browser test queued for CI                            |
| Tax, damage, concession, mulligan, multi-opponent effects | Engine source and assorted upstream tests                           | No            | R03/R15/R16/R20/R26 still pending                           |

Local environment: Windows, Node 22.13.0 and pnpm 11.25.0; no rustup, rustc, Cargo, wasm-bindgen or WSL Ubuntu. The Phase source pins nightly-2026-11-19, Node 24.22.1 and wasm-bindgen 0.2.121. No WASM size, load-time, memory or action latency has been measured. The GitHub Actions engine job is an alternate validation environment; its outcome must be recorded here after execution. A Poco/Android run remains pending.

Next: run upstream and Formander probes; add deterministic R03/R04/R05/R15/R16/R20/R24/R26 cases, capture all four serialized views including logs, and compare trusted checkpoints through pending decisions. Only then consider vendoring a single maintained engine tree.
