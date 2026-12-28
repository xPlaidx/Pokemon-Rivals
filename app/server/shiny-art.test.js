import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PNG } from "pngjs";
import { formCount } from "../shared/forms.js";
import { catalog } from "../shared/game-data.js";
import entry from "../src/platinum-entry.json" with { type: "json" };
import { spriteKey, spriteName } from "../src/sprites.js";

const read = path => PNG.sync.read(readFileSync(new URL(`../public/${path}.png`, import.meta.url)));
const stand = key => read(`sprites/${key}`);
const painted = png => png.data.some((x, i) => i % 4 === 3 && x !== 0);
function visibleDifference(a, b) {
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] === 0 && b[i + 3] === 0) continue;
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) return true;
  }
  return false;
}

test("every playable species, form and gender resolves to visible normal and shiny art", t => {
  // Emerald's Diglett and Dugtrio backs do not use any palette index which
  // changes between normal and shiny. Their front art and shiny markers differ.
  const originalIdenticalBacks = new Set(["gen3-back/diglett", "gen3-back/dugtrio"]);
  const checked = new Set();
  let forms = 0;
  for (const { name: species } of Object.values(catalog.pokemon)) {
    for (let form = 0; form < formCount(species); form++) {
      forms++;
      for (const style of ["gen3", "gen4"]) for (const back of [false, true]) for (const gender of ["M", "F"]) {
        const name = spriteName({ species, form, gender }, true);
        const normalKey = spriteKey(name, { style, back });
        if (checked.has(normalKey)) continue;
        checked.add(normalKey);
        const normal = stand(normalKey);
        const shiny = stand(spriteKey(name, { style, back, shiny: true }));
        assert.ok(painted(normal) && painted(shiny), `Blank sprite: ${normalKey}`);
        if (!originalIdenticalBacks.has(normalKey)) {
          assert.ok(visibleDifference(normal.data, shiny.data), `Normal and shiny match: ${normalKey}`);
        }
      }
    }
  }
  t.diagnostic(`${forms} species/forms, ${checked.size} unique normal/shiny pairs`);
});

const tile = key => {
  const [page, index, script] = entry.frames[key];
  const sheet = read(`platinum/entry/${page}`);
  const x = (index % 8) * 80, y = Math.floor(index / 8) * 80;
  assert.ok(x + 80 <= sheet.width && y + 80 <= sheet.height, key);
  assert.ok(entry.scripts[script][1].some(([frame]) => frame === 1), key);
  const image = new PNG({ width: 80, height: 80 });
  PNG.bitblt(sheet, image, x, y, 80, 80, 0, 0);
  assert.ok(painted(image), key);
  return image.data;
};

test("Platinum Plant Cloaks and West Sea forms preserve their shiny colors through entry poses", () => {
  for (const id of ["burmy", "wormadam", "shellos", "gastrodon"]) for (const side of ["", "-back"]) {
    assert.ok(visibleDifference(tile(`gen4${side}/${id}`), tile(`gen4${side}-shiny/${id}`)), `${id} ${side}`);
  }
});
