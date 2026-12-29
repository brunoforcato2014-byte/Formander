#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
target="$root/vendor/phase/crates/engine/tests/formander_commander_probe.rs"
if [ -e "$target" ]; then
  echo "Refusing to overwrite $target" >&2
  exit 1
fi
cp "$root/tests/engine/commander_probe.rs" "$target"
trap 'rm -f "$target"' EXIT
cd "$root/vendor/phase"
cargo test --locked -p phase-engine --test formander_commander_probe "${1:-}"
