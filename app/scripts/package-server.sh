#!/bin/zsh
# Run on the Mac: bundles only what the PC game server needs into ~/Desktop/rivals-server.zip
set -eu
cd "$(dirname "$0")/.."
OUT="${1:-$HOME/Desktop/rivals-server.zip}"
rm -f "$OUT"
# Record which app version this server matches, so the app's Online settings can show it (see /api/health).
PBX="ios/App/App.xcodeproj/project.pbxproj"
VER="$(grep -m1 'MARKETING_VERSION' "$PBX" | sed 's/[^0-9.]//g')"
BLD="$(grep -m1 'CURRENT_PROJECT_VERSION' "$PBX" | sed 's/[^0-9]//g')"
printf '{"app":"%s","build":%s}\n' "$VER" "${BLD:-0}" > server/build-info.json
zip -rq "$OUT" server shared src public dist scripts/host.mjs scripts/pc \
  package.json package-lock.json vite.config.js index.html \
  -x "server/data/*" "server/*.test.js" "*.DS_Store"
echo "Wrote $OUT ($(du -h "$OUT" | cut -f1))"
