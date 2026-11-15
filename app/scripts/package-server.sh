#!/bin/zsh
# Run on the Mac: bundles only what the PC game server needs into ~/Desktop/rivals-server.zip
set -eu
cd "$(dirname "$0")/.."
OUT="${1:-$HOME/Desktop/rivals-server.zip}"
rm -f "$OUT"
zip -rq "$OUT" server shared src public dist scripts/host.mjs scripts/pc \
  package.json package-lock.json vite.config.js index.html \
  -x "server/data/*" "server/*.test.js" "*.DS_Store"
echo "Wrote $OUT ($(du -h "$OUT" | cut -f1))"
