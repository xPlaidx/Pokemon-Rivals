// Render the same vector used by OpeningAnimation, with no animation CSS.
// Chrome is the same system installation used by the app's browser tests.
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { PNG } from "pngjs";

export const sealSourcePath = "src/capture-seal.svg";

export async function renderCaptureSealIcons(backgrounds, sourcePath = sealSourcePath) {
  const source = await readFile(sourcePath, "utf8");
  const artwork = source.replace(/<svg /, '<svg x="82" y="82" width="860" height="860" ');
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
      <style>[data-intro-only] { display: none; }</style>
      <defs><radialGradient id="intro-background" cx="50%" cy="44%" r="65%">
        <stop stop-color="#224059"/><stop offset="1" stop-color="#101b2a"/>
      </radialGradient></defs>
      <rect id="backdrop" width="1024" height="1024" fill="url(#intro-background)"/>
      ${artwork}
    </svg>`;
    await page.setContent(`<!doctype html><body style="margin:0;background:transparent;line-height:0">${svg}</body>`);
    const render = async (fill, transparent = false) => {
      await page.locator("#backdrop").evaluate((rect, fill) => rect.setAttribute("fill", fill), fill);
      const screenshot = await page.screenshot({ omitBackground: transparent });
      // Strip the alpha channel from opaque iOS icons.
      return transparent ? screenshot : PNG.sync.write(PNG.sync.read(screenshot), { colorType: 2, deflateStrategy: 0 });
    };
    const primary = await render("url(#intro-background)");
    const mark = await render("none", true);
    const themes = {};
    for (const [name, fill] of Object.entries(backgrounds))
      themes[name] = await render(fill);
    return { primary, mark, themes };
  } finally {
    await browser.close();
  }
}
