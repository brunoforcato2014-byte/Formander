# Release runbook

## Staging

The `CI` workflow tests pushes to `master` and `develop`. A push to `master` runs the staging job only after checks pass. It verifies the pinned Phase release artifact, builds the web client, tests the browser, and deploys `formander-edge-staging`. Pushes to `develop` run checks without deployment. The URL is `https://formander-edge-staging.brunoforcato2014.workers.dev/`.

The Worker serves Angular assets and `/api/*`, and owns the isolated `ROOMS` Durable Object binding. The Playground loads the generated four-seat card and deck fixture on staging. It is a host-only diagnostic. Cloudflare Access must protect the entire staging hostname before first deployment; allow only the developers' email addresses. Add the second developer when known. Check an unauthenticated private window redirects to Access before testing the app.

The release WASM is split into 20 MiB Static Asset parts because the single file exceeds the per-file limit. The browser worker checks each part and the combined SHA-256 digest before initializing Phase. No R2 bucket is used. The release cache key includes the pinned Phase revision, Cargo lockfile, toolchain config, and build script; a cache hit still passes manifest verification. On a cold cache for the current Phase revision, the workflow reuses the previously validated release artifact from Phase CI and checks its manifest. Other revisions build release from source. The fixture is generated from Phase's integration cards and contains only test data.

Create an account API token for GitHub Actions with **Workers Editor** scoped to `formander-edge-staging` after that Worker exists. Add repository Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (`2d3b30ed44c1fb5401d8f6278965d50b`). Never commit or paste the token into issues or chat. The deployment uses the commit SHA as `APP_VERSION`. A manual rollback is available from the staging Worker's **Deployments** page: select the previously healthy version, then rerun the browser smoke tests. This workflow does not deploy production.

For each deployment, verify `/api/v1/health`, `/api/v1/version`, desktop `/playground`, and a mobile viewport. Confirm the four-seat fixture loads and a Commander game can be created. The multiplayer gate remains NO-GO.
