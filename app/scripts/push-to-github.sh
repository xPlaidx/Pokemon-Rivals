#!/bin/bash
# Syncs the app source into the Pokemon-Rivals repository clone (app/ folder), commits it and pushes.
# Run after each IPA build. Usage: scripts/push-to-github.sh "Source for Alpha 0.0.81"
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="${RIVALS_REPO:-$HOME/Documents/Codex/CodexOS/App Dev/Pokemon Rivals - Emerald Decomp/github-page}"
MSG="${1:-Update the app source}"
"$HERE/sync-to-github.sh" "$REPO"
cd "$REPO"
git add -A app
if git diff --cached --quiet; then
  echo "The repository already has the latest source. Nothing to commit."
else
  git commit -q -m "$MSG

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
fi
git push -q
echo "Pushed: $(git log -1 --format='%h %s')"
