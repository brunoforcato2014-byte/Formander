# Engine feasibility — in progress

Verdict: **NO-GO for multiplayer gameplay**. GitHub Actions run `52591173677` passed the selected upstream Commander integration test and three Formander Rust probes. The full Commander/privacy/restore matrix, WASM browser load, and a real four-player match are still pending. Do not promote a Formander Engine copy yet.

| Requirement                                               | Source evidence                                                     | Executed here | Status                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------- | ------------- | ---------------------------------------------------------- |
| Four seats, 40 life                                       | `GameScenario::new_with_format(FormatConfig::commander(), 4, seed)` | Yes           | Probe passed in GitHub Actions                             |
| Priority and checkpoint                                   | `GameRunner::act`, `PersistedGameState`                             | Yes           | Probe passed; pending decision contexts untested           |
| Private hands                                             | `filter_state_for_viewer`                                           | Yes           | Sentinel probe passed; logs/choices/library untested       |
| Stack and Commander replacement                           | Four-seat Aether Gale upstream test                                 | Yes           | Selected upstream test passed; not full Commander coverage |
| WASM in browser                                           | `engine-wasm` and build script                                      | No            | Build/browser test queued for CI                           |
| Tax, damage, concession, mulligan, multi-opponent effects | Engine source and assorted upstream tests                           | No            | R03/R15/R16/R20/R26 still pending                          |

Local environment: Windows, Node 22.13.0 and pnpm 11.25.0; no rustup, rustc, Cargo, wasm-bindgen or WSL Ubuntu. The Phase source pins nightly-2026-11-19, Node 24.22.1 and wasm-bindgen 0.2.121. No WASM size, load-time, memory or action latency has been measured. GitHub Actions run `52591173677` is compiling WASM after passing Rust tests. A Poco/Android run remains pending.

Next: run upstream and Formander probes; add deterministic R03/R04/R05/R15/R16/R20/R24/R26 cases, capture all four serialized views including logs, and compare trusted checkpoints through pending decisions. Only then consider vendoring a single maintained engine tree.
