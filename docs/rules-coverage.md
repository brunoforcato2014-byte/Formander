# Commander rules coverage

Status: **NO-GO for multiplayer**. CI run `52747247923` passed the selected upstream test and three Formander Rust probes on Phase `9de77673d732be407e80cacb187ed195abd94abc`. Its browser test only called `ping`. A later local Playground test created a four-seat game in real WASM with both dev and release artifacts; the new CI run is pending.

| Requirement | Evidence executed                                                                  | Remaining proof                                                                              |
| ----------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| R01/R02/R22 | None complete                                                                      | Deck validation, format legality, terminal outcomes                                          |
| R03         | Four-deck WASM start, seven cards per hand and four keep decisions                 | Free/multiple mulligans, bottoming, first draw                                               |
| R04         | Rust probe plus eight individual WASM priority passes to first main; one land play | Full turn, responses and priority sequence through WASM                                      |
| R05         | Selected upstream four-seat Aether Gale test                                       | Multi-player responses, counterspell, LIFO and invalid action                                |
| R13         | None                                                                               | Split attacks, defenders, blocks and damage                                                  |
| R15/R16     | None                                                                               | Commander zone/tax and identity-based combat damage                                          |
| R19         | Rust sentinel; WASM P2 view shows P2 hand and redacts P1 hand                      | Libraries, choices, logs, IDs and all transitions; P1 own hand after restore appeared hidden |
| R20         | None                                                                               | Concession and elimination during pending resolution                                         |
| R24         | Rust round-trip; WASM restore after P1 keep, then P2 continued                     | Pending choice detail, stack, RNG equivalence; host resume reseeds RNG                       |
| R26         | Selected upstream Aether Gale scenario only                                        | Each opponent/player and scopes after elimination                                            |

No requirement in this table is complete. Other scenarios R06–R12, R14, R17–R18, R21, R23, R25 and R27 from `SPEC.md` remain unverified. Group decks, a pinned official Comprehensive Rules edition, production card-data provenance and a full four-player game remain unavailable. The diagnostic fixture has a recorded Phase revision and hashes in `build/playground/manifest.json`.

Reproduce existing probes with `pnpm engine:test` on the pinned Rust toolchain. Run `pnpm playground:prepare`, place a verified WASM artifact, then run `pnpm exec playwright test tests/e2e/playground.spec.ts`. See `docs/engine/feasibility-report.md` for CI evidence and measured artifact sizes.
