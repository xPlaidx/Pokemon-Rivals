import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stage = readFileSync(new URL("../src/BattleStage.jsx", import.meta.url), "utf8");
const art = readFileSync(new URL("../src/CartridgeBattleArt.jsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/atlas.css", import.meta.url), "utf8");

test("the player's HP card is the same height and layout whether or not the EXP bar applies", () => {
  // One canvas height for yours (no branch on `experience`), and no compact (cropped) variant: the level cap only empties the strip.
  assert.match(stage, /const height = doubles \? \(hudTheme === "sinnoh" \? 40 : 28\) : opponent \? 40 : 48/);
  assert.match(stage, /<CartridgeCanvas\s+width=\{128\}\s+height=\{height\}/);
  assert.match(stage, /<HealthStatus [^>]*height=\{height\}/);
  assert.match(stage, /compact: false/);
  assert.match(stage, /progress: experience \? progress : 0/);
  assert.doesNotMatch(stage, /experience \|\| hudTheme === "sinnoh" \? 48 : 34/);
  assert.match(art, /else ctx\.drawImage\(opponent \? assets\.opponent : assets\.player, 0, 0\);/);
});

test("the player's HP card keeps one anchor per theme, with the art ending just above the text box", () => {
  const rule = (theme) => {
    const sel = theme ? `.battle-field .cartridge-health.hp-panel.ally[data-hud-theme="${theme}"]` : ".battle-field .cartridge-health.hp-panel.ally";
    const found = css.split("\n").filter((l) => l.startsWith(sel + " {") && /bottom: calc\(-?\d+ \/ 112/.test(l));
    assert.equal(found.length, 1, `exactly one anchor for ${theme || "emerald"}`);
    return Number(found[0].match(/bottom: calc\((-?\d+) \/ 112/)[1]);
  };
  // Rows of transparent canvas below each theme's box art (48 px canvas): Emerald 10, Johto 9, Sinnoh 7.
  const below = { emerald: 10, johto: 9, sinnoh: 7 };
  const gaps = Object.entries(below).map(([t, rows]) => rule(t === "emerald" ? null : t) + rows);
  for (const gap of gaps) assert.equal(gap, 4, "art sits 4px above the text box in every theme");
  // Nothing else repositions the singles ally card by EXP or level cap.
  assert.doesNotMatch(css, /\.hp-panel\.ally[^{]*(scaled|capped|has-exp)/);
});
