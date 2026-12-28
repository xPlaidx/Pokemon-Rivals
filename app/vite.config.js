import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { verifyReleaseTour } from "./scripts/verify-release-tour.mjs";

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
// The style sheets' Reduce Motion rules only apply while the player has not chosen "play animations anyway".
const motionScope = () => ({
  postcssPlugin: "rivals-motion-scope",
  AtRule: {
    media(at) {
      if (at.__scoped || !/prefers-reduced-motion:\s*reduce/.test(at.params)) return;
      at.__scoped = true;
      at.walkRules((rule) => {
        if (rule.parent?.type === "atrule" && /keyframes/i.test(rule.parent.name)) return;
        rule.selectors = rule.selectors.map((sel) =>
          /^(html|:root)(?![\w-])/.test(sel)
            ? sel.replace(/^(html|:root)/, ':root:not([data-motion="full"])')
            : `:root:not([data-motion="full"]) ${sel}`,
        );
      });
    },
  },
});
export default defineConfig(({ command }) => {
  if (command === "build") verifyReleaseTour(raw);
  return {
    css: { postcss: { plugins: [motionScope()] } },
    define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILD__: JSON.stringify(Number(pick("CURRENT_PROJECT_VERSION")) || 0) },
    // Showdown's saved-state references use constructor names (Pokemon, Side, etc.).
    // Keep those names when minifying production bundles for WKWebView.
    esbuild: { keepNames: true },
    server: { proxy: { "/api": "http://127.0.0.1:3001" } },
  };
});
