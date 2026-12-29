#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"
for tool in git node pnpm rustup rustc cargo wasm-bindgen; do
  if command -v "$tool" >/dev/null; then printf '%s : %s\n' "$tool" "$(command -v "$tool")";
  else printf '%s : MISSING\n' "$tool"; fi
done
printf 'Phase commit: %s\n' "$(git -C vendor/phase rev-parse HEAD)"
printf 'Phase Node: %s\n' "$(cat vendor/phase/.nvmrc)"
grep 'channel =' vendor/phase/rust-toolchain.toml
if command -v rustup >/dev/null; then rustup target list --installed; fi
