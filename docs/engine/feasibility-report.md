# Engine feasibility — in progress

Verdict: **NO-GO for multiplayer gameplay**. GitHub Actions run `52747247923` on Ubuntu 24.04 passed the selected upstream Commander integration test, three Formander Rust probes, independent `engine-wasm` development and production builds, Angular build, and the real Playwright browser loading test. The earlier run `52593303161` failed only at Playwright 1.58.2's Chromium installation on Ubuntu 26.04, after Rust/WASM and Angular had built. The full Commander/privacy/restore matrix and a real four-player browser match are still pending. Do not promote a Formander Engine copy yet.

| Requirement                                               | Source evidence                                                     | Executed here | Status                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------- |
| Four seats, 40 life                                       | `GameScenario::new_with_format(FormatConfig::commander(), 4, seed)` | Yes           | Probe passed in GitHub Actions                                   |
| Priority and checkpoint                                   | `GameRunner::act`, `PersistedGameState`                             | Yes           | Probe passed; pending decision contexts untested                 |
| Private hands                                             | `filter_state_for_viewer`                                           | Yes           | Sentinel probe passed; logs/choices/library untested             |
| Stack and Commander replacement                           | Four-seat Aether Gale upstream test                                 | Yes           | Selected upstream test passed; not full Commander coverage       |
| WASM in browser                                           | `engine-wasm` and build script                                      | Yes           | Chromium loaded pinned WASM in dedicated Web Worker; ping passed |
| Tax, damage, concession, mulligan, multi-opponent effects | Engine source and assorted upstream tests                           | No            | R03/R15/R16/R20/R26 still pending                                |

Local environment: Windows, Node 22.13.0 and pnpm 11.25.0; no rustup, rustc, Cargo, wasm-bindgen or WSL Ubuntu. The Phase source pins nightly-2026-11-19, Node 24.22.1 and wasm-bindgen 0.2.121. The original joint `wasm-dev` build took 26m24s. Its `du -h` output was 236M for `engine_wasm_bg.wasm` and 56M for `draft_wasm_bg.wasm`; these are rounded file sizes, not transfer size or memory use.

The isolated `engine-wasm` build in run `52747247923` measured:

| Profile    |  WASM bytes |    MiB | JS bytes | Initial memory | Build time |
| ---------- | ----------: | -----: | -------: | -------------: | ---------: |
| `wasm-dev` | 247,153,694 | 235.70 |   95,869 |      416 pages |     18m41s |
| `release`  |  64,833,876 |  61.83 |  119,545 |      373 pages |     21m58s |

These times are cold-profile build steps, excluding toolchain and CLI setup. `wasm-dev` inherits debug line tables from `dev`; `release` uses size optimization, LTO, one codegen unit and stripping. This explains the dominant size difference, although a section-by-section byte audit remains pending. Building only `engine-wasm` did not materially change its development size, but omitted the separate 56M draft module and its build work. The Formander worker imports only `engine_wasm.js`; `draft-wasm` is a separate draft-session crate and is not needed for the current Commander browser diagnostic. All `engine-wasm` dependencies, including the rules engine and state codec, remain. The upstream submodule was not changed.

The 24.04 browser job downloaded the development artifact, checked its manifest against pinned Phase revision `9de77673d732be407e80cacb187ed195abd94abc`, installed Chromium, built Angular, and passed its one real Playwright WASM loading test. This proves WASM initialization and `ping`, not a complete Commander game. Browser load time, peak runtime memory and action latency remain unmeasured. A Poco/Android run remains pending.

Next: run upstream and Formander probes; add deterministic R03/R04/R05/R15/R16/R20/R24/R26 cases, capture all four serialized views including logs, and compare trusted checkpoints through pending decisions. Only then consider vendoring a single maintained engine tree.

The EnginePort now stops further mutations after a timed-out mutation because the worker may still complete it. Three infrastructure tests cover timeout, a concurrent mutation and `postMessage` failure. This does not advance the gameplay or privacy gate. `SPEC.md` was synchronized with the user-provided v0.2 technical specification; its historical test claims remain evidence for the referenced earlier runs, not for a new Commander browser game.

Source inspection found a possible R24 blocker: `resume_multiplayer_host_state_inner` in the pinned Phase WASM code replaces the checkpoint RNG seed with fresh randomness before installing the restored state. A deterministic continuation after restore is therefore not established. The actual gameplay effect requires a WASM save/restore test. The CI browser job now runs against both `wasm-dev` and `release` artifacts, and new manifests include SHA-256 hashes for JS and WASM. Those new CI results are pending and should not be described as passed.

Prompt 02.2 added a local Engine Playground. Local Chromium tests with both pinned release and wasm-dev WASM artifacts created a four-seat Commander game from a reproducible 24-card Phase fixture and four 100-card decks, showed seven-card opening hands and correct P1/P2 hand masking, submitted a P1 keep, restored a checkpoint in a fresh worker, then submitted a P2 keep. This is a concrete gameplay step, but it does not satisfy full R03/R19/R24 or the promotion gate. The new CI browser matrix result remains pending.

Prompt 02.2.1 extends that local test: Chromium with the pinned wasm-dev artifact completed all four keep decisions, executed eight individual automatic `PassPriority` actions, stopped at P1's first main phase when `PlayLand` became available, and played a land through the contextual card menu. Smart Auto-Pass checks the actual Priority prompt and exact sole legal action before every pass. This does not establish stack response, mana, casting, combat or full turn correctness. After restore, P1's own hand appeared as `Hidden Card` in the projection despite legal land actions; investigate the Phase projection and restore path before treating this UI as reliable for that case. Multiplayer remains NO-GO.
