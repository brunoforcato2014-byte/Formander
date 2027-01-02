# Changelog

## Unreleased — catalog candidate pipeline

- Added MTGJSON/Scryfall source checking, pinned Phase export and static coverage orchestration, source diffs, versioned candidate artifacts and persistent gap reports.
- Added manual and daily GitHub Actions candidate generation. No automatic gameplay promotion or deployment.
- Local full-corpus coverage remains unmeasured until the pipeline runs in a Rust environment.

## Unreleased — Engine Playground 02.2.1

- Added conservative Smart Auto-Pass, manual Full Control, pause controls, turn and step limits, and Auto-Follow for the local diagnostic table.
- Added a compact phase bar, selectable card instances, a contextual land action, and collapsible diagnostics.
- Verified four mulligans, eight automatic passes to the first main phase, and a land play through the real Phase WASM in Chromium. Spell, mana, combat and restore projection coverage remain partial.

## Unreleased

- Added a local Engine Playground with a reproducible 24-card Phase fixture, four diagnostic Commander decks, seat projections, legal-action controls and in-memory checkpoints.
- ADR 002 records the planned Formander Engine derivation, gated by original Phase tests.
- Added reproducible engine probes and corrected CI branch and local API proxy configuration.

## 0.1.0

- Initial monorepo, diagnostic Angular screen, local Cloudflare API and Phase submodule.
