#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
profile="${1:-wasm-dev}"
case "$profile" in
  wasm-dev|release) ;;
  *) echo "Usage: $0 [wasm-dev|release]" >&2; exit 2 ;;
esac

out="$root/build/phase/$profile"
mkdir -p "$out"
if [[ "$profile" == release ]]; then
  (cd "$root/vendor/phase" && cargo build --locked -p engine-wasm --target wasm32-unknown-unknown --release)
else
  (cd "$root/vendor/phase" && cargo build --locked -p engine-wasm --target wasm32-unknown-unknown --profile wasm-dev)
fi
wasm-bindgen --target web --out-dir "$out" --out-name engine_wasm \
  "$root/vendor/phase/target/wasm32-unknown-unknown/$profile/engine_wasm.wasm"
revision="$(git -C "$root/vendor/phase" rev-parse HEAD)"
version="$(grep -m1 '^version = "' "$root/vendor/phase/Cargo.toml" | cut -d '"' -f 2)"
printf '{"sourceRevision":"%s","engineVersion":"%s","profile":"%s"}\n' \
  "$revision" "$version" "$profile" > "$out/manifest.json"
node "$root/scripts/phase-build/inspect-wasm.mjs" "$out/engine_wasm_bg.wasm" "$out/engine_wasm.js"
if [[ "$profile" == wasm-dev ]]; then
  mkdir -p "$root/apps/web/public/phase"
  cp "$out/engine_wasm.js" "$out/engine_wasm_bg.wasm" "$out/manifest.json" "$root/apps/web/public/phase/"
fi
