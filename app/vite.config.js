import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

// Version shown in Settings comes from the iOS project so it never drifts.
const pbx = readFileSync("ios/App/App.xcodeproj/project.pbxproj", "utf8");
const pick = (key) => pbx.match(new RegExp(`${key} = ([^;]+);`))?.[1].trim() ?? "?";
// Alpha 0.0.x, Beta 0.x.x, final x.x.x (old two-part alphas such as 0.38 stay alphas).
const raw = pick("MARKETING_VERSION");
const parts = raw.split(".").map((n) => parseInt(n, 10) || 0);
const version =
  parts.length < 3 || (parts[0] === 0 && parts[1] === 0)
    ? `Alpha ${raw}`
    : parts[0] === 0
      ? `Beta ${raw}`
      : `Version ${raw}`;
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILD__: JSON.stringify(Number(pick("CURRENT_PROJECT_VERSION")) || 0) },
  // Showdown's saved-state references use constructor names (Pokemon, Side, etc.).
  // Keep those names when minifying production bundles for WKWebView.
  esbuild: { keepNames: true },
  server: { proxy: { "/api": "http://127.0.0.1:3001" } },
});
