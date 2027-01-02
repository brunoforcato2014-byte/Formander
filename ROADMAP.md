# Roadmap

1. **Engine feasibility:** compile pinned Phase; prove four seats, legal actions, privacy projections, save and restore, and Commander scenarios R03/R04/R05/R15/R16/R20/R24/R26. Record measurements and GO/NO-GO. Derive a Formander-maintained Rust tree only after the gate passes.
2. **Private lobby:** authenticated invitations, four seats, host lease, idempotent relay, reconnect and projected snapshots.
3. **Playable client:** mobile Commander table, required choices, deck import and coverage gate.
   The catalog candidate pipeline runs independently of deck import. Phase static coverage and gaps feed the later per-deck gate; runtime verification remains necessary.
4. **Private beta:** two-hour sessions, recovery tests, cost and performance measurements, license audit, authorized staging.

Each stage requires passing tests and documented limits before the next stage.

The local Engine Playground now exercises a four-seat WASM start, projected views, mulligan keep actions, basic restore/continuation, conservative automatic passes and a land play. See `docs/engine/playground.md`. Stage 02.2.1 remains partial: mana, spell, stack and combat interaction, diversified fixtures, and restore projection behavior still need work. This is partial evidence within stage 1, not completion of its rules or privacy gate.
