#!/bin/bash
# Copies this project (the app, the server and the shared game rules) into the app/ folder of the
# Pokemon-Rivals GitHub repository's local clone, ready to commit. It never pushes by itself.
# Usage: scripts/sync-to-github.sh [path-to-repo-clone]
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
REPO="${1:-${RIVALS_REPO:-$HOME/Documents/Codex/CodexOS/App Dev/Pokemon Rivals - Emerald Decomp/github-page}}"
[ -d "$REPO/.git" ] || { echo "Not a git clone: $REPO" >&2; exit 1; }
mkdir -p "$REPO/app"
rsync -a --delete --exclude-from="$SRC/scripts/sync-excludes.txt" \
  "$SRC/" "$REPO/app/"
echo "Copied to $REPO/app ($(du -sh "$REPO/app" | cut -f1)). Review with: git -C \"$REPO\" status"
