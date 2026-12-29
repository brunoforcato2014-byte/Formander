#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
(cd "$root/vendor/phase" && ./scripts/build-wasm.sh)
mkdir -p "$root/apps/web/public/phase"
cp "$root/vendor/phase/client/src/wasm/engine_wasm.js" "$root/apps/web/public/phase/"
cp "$root/vendor/phase/client/src/wasm/engine_wasm_bg.wasm" "$root/apps/web/public/phase/"
