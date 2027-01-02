#!/usr/bin/env bash
set -euo pipefail

action="$1"
shift
if command -v cygpath >/dev/null 2>&1; then
  paths=()
  for path in "$@"; do paths+=("$(cygpath -u "$path")"); done
  set -- "${paths[@]}"
fi

case "$action" in
  check)
    for tool in curl gzip jq awk cygpath; do
      if [ "$tool" = cygpath ] && [ "${OSTYPE:-}" != cygwin* ] && [ "${MSYSTEM:-}" = "" ]; then continue; fi
      command -v "$tool" >/dev/null || { echo "$tool is required by Phase Scryfall scripts" >&2; exit 1; }
    done
    ;;
  fetch)
    source scripts/lib/scryfall-fetch.sh
    scryfall_fetch_bulk oracle_cards "$1"
    ;;
  images)
    export SCRYFALL_ORACLE_FILE="$1"
    export SCRYFALL_IMAGES_OUTPUT="$2"
    bash scripts/gen-scryfall-images.sh
    ;;
  *) echo "unknown Scryfall action: $action" >&2; exit 2 ;;
esac
