# Commander rules coverage

Status: **NO-GO for multiplayer**. CI run `52747247923` passed the selected upstream test and three Formander Rust probes on Phase `9de77673d732be407e80cacb187ed195abd94abc`. The browser test loaded WASM and called `ping`; it did not create a game. The previous claim that no Phase runtime scenario was executed was incorrect: the Rust probes did execute, but used `GameScenario`, not the WASM initialization path.

| Requirement | Evidence executed                                               | Remaining proof                                                                  |
| ----------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| R01/R02/R22 | None complete                                                   | Deck validation, format legality, terminal outcomes                              |
| R03         | None                                                            | Real four-deck WASM start, mulligan and first draw                               |
| R04         | One Rust priority pass and restore in a four-seat scenario      | Full turn and priority sequence through WASM                                     |
| R05         | Selected upstream four-seat Aether Gale test                    | Multi-player responses, counterspell, LIFO and invalid action                    |
| R13         | None                                                            | Split attacks, defenders, blocks and damage                                      |
| R15/R16     | None                                                            | Commander zone/tax and identity-based combat damage                              |
| R19         | One hand-name sentinel hidden from three other Rust projections | Libraries, choices, logs, IDs and actual WASM/EnginePort payloads                |
| R20         | None                                                            | Concession and elimination during pending resolution                             |
| R24         | One Rust checkpoint round-trip after a priority pass            | New WASM instance, pending choices and stack; host resume explicitly reseeds RNG |
| R26         | Selected upstream Aether Gale scenario only                     | Each opponent/player and scopes after elimination                                |

No requirement in this table is complete. Other scenarios R06–R12, R14, R17–R18, R21, R23, R25 and R27 from `SPEC.md` remain unverified. Group decks, a pinned official Comprehensive Rules edition, card-data provenance and a full four-player game remain unavailable. `SPEC.md` now contains the user-provided v0.2 document; its historical CI claims remain subject to verification against current code and runs.

Reproduce existing probes with `pnpm engine:test` on the pinned Rust toolchain. Run `pnpm exec playwright test tests/e2e/engine-wasm.spec.ts` only after building and placing a verified WASM artifact. See `docs/engine/feasibility-report.md` for CI evidence and measured artifact sizes.
