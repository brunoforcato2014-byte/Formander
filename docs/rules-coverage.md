# Commander proof status

The Etapa 01.1 probe in `tests/engine/commander_probe.rs` covers only four seats, 40 life, a priority transition, one hand-identity sentinel and a basic trusted checkpoint round-trip. It has not run locally; the GitHub Actions result is pending. This is not evidence for the complete rules matrix below.

No Phase runtime scenario was executed. Four simultaneous players, 40 life, libraries, draw, mulligan, turn order, priority, spells, targets, commander tax and damage, elimination, private views, and save/restore are all **not tested**. Source symbols do not prove behavior. The Rust and WASM toolchain is missing on this machine. Do not admit real decks or claim rules support until deterministic tests and private-view capture pass.
