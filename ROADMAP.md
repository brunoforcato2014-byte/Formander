# Roadmap

1. **Engine feasibility:** compile pinned Phase; prove four seats, legal actions, privacy projections, save and restore, and Commander scenarios R03/R04/R05/R15/R16/R20/R24/R26. Record measurements and GO/NO-GO. Derive a Formander-maintained Rust tree only after the gate passes.
2. **Private lobby:** authenticated invitations, four seats, host lease, idempotent relay, reconnect and projected snapshots.
3. **Playable client:** mobile Commander table, required choices, deck import and coverage gate.
4. **Private beta:** two-hour sessions, recovery tests, cost and performance measurements, license audit, authorized staging.

Each stage requires passing tests and documented limits before the next stage.

The local Engine Playground now exercises one four-seat WASM start, projected views, a mulligan keep action and a basic restore/continuation path. See `docs/engine/playground.md`. This is partial evidence within stage 1, not completion of its rules or privacy gate.
