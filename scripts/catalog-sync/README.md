# Card catalog candidate pipeline

Run from the repository root:

| Command | Action |
|---|---|
| `pnpm catalog:check` | Query MTGJSON Meta and the Scryfall Oracle bulk index; report whether their published vintages differ from the last validated snapshot. |
| `pnpm catalog:sync` | Fetch AtomicCards and token-bearing set files, run pinned Phase `oracle-gen`, validate its export, run Phase `coverage-report`, and generate Scryfall image metadata. Requires Rust/Cargo, Bash and jq. On Windows, use Git Bash and a Visual Studio C++ developer environment with `cl.exe` and `link.exe`. |
| `pnpm catalog:coverage` | Print the last generated coverage summary. |
| `pnpm catalog:pending` | Print the current backlog. |

Raw downloads and candidate artifacts stay in ignored `build/catalog/`. Versioned reports and the compact diff snapshot are in `data/coverage/`; readable reports are in `docs/cards/`. Check these files into Git after a successful full sync to retain history and let the daily check skip unchanged sources. The workflow uploads a candidate artifact; it never deploys or changes an active match. The manifest pins Phase revision, source dates and hashes. A release must carry matching WASM and card data, and existing matches retain their chosen version.

The pinned Phase submodule is read-only. `parsed` in the Formander report means Phase static analysis found no gap; it is not verified gameplay. Runtime test evidence is required for `verified`. Unknown gaps remain separate. Source or parser failure aborts without updating reports.
