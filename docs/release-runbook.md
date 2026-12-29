# Release runbook

No automatic deployment. Before a manually approved release, validate the pinned Phase build, privacy and rules tests, dependency lockfile, CORS origin, Wrangler environment bindings and migration. Set secrets with Wrangler; never put tokens in client bundles. Pin engine and catalog versions per match and avoid caching mismatched artifacts.
