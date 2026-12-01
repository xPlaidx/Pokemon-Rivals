#!/bin/bash
# Frees disk space in the release folder. release-to-edith.sh calls this after each successful release; every 5th call
# removes dry-run folders and the src/ and server-src/ copies of older releases. IPAs, Xcode archives, logs and
# release.env stay. Nothing with the same or a newer build number as the release just made loses its source, except
# same-build dry runs. See docs/RELEASING.md.
#
#   scripts/prune-releases.sh <release-folder-just-published>
set -euo pipefail

EVERY=5
[ $# -eq 1 ] && [ -d "$1" ] || { echo "usage: prune-releases.sh <release-folder>" >&2; exit 2; }
CURRENT="$(cd "$1" && pwd -P)"
ROOT="$(dirname "$CURRENT")"
PATTERN='^[0-9]+\.[0-9]+\.[0-9]+-b([0-9]+)-[0-9]{8}-[0-9]{6}(-dryrun)?$'
[[ "$(basename "$CURRENT")" =~ $PATTERN ]] || { echo "Not a release folder: $CURRENT" >&2; exit 2; }
BUILD="${BASH_REMATCH[1]}"

COUNTER="$ROOT/.releases-since-cleanup"
count="$(cat "$COUNTER" 2>/dev/null || true)"
[[ "$count" =~ ^[0-9]+$ ]] || count=0
count=$((10#$count + 1))
if [ "$count" -lt "$EVERY" ]; then
  echo "$count" > "$COUNTER"
  echo "    Old release files are cleared in $((EVERY - count)) more release(s)."
  exit 0
fi

removed=0
for dir in "$ROOT"/*/; do
  dir="${dir%/}"
  [ ! -L "$dir" ] && [ "$dir" != "$CURRENT" ] && [[ "$(basename "$dir")" =~ $PATTERN ]] || continue
  build="${BASH_REMATCH[1]}"; dry="${BASH_REMATCH[2]}"
  if [ -n "$dry" ] && [ "$build" -le "$BUILD" ]; then
    rm -rf -- "$dir"; removed=$((removed + 1))
  elif [ -z "$dry" ] && [ "$build" -lt "$BUILD" ] && { [ -d "$dir/src" ] || [ -d "$dir/server-src" ]; }; then
    rm -rf -- "$dir/src" "$dir/server-src"; removed=$((removed + 1))
  fi
done
echo 0 > "$COUNTER"
echo "    Cleared old files from $removed release folder(s) in $ROOT."
