# Coverage reports

`report.mjs` converts pinned Phase `coverage-report` JSON into Formander coverage and backlog files. Backlog IDs derive from Phase gap handlers. The prior `implementationStatus` survives regeneration. Phase `single_gap_cards` measures how many cards one fix would unlock; deck usage can become a separate ranking input later.

Run `node --test scripts/coverage/report.test.mjs` for deduplication, persisted state and source-diff tests. Test fixtures are not real catalog metrics.
