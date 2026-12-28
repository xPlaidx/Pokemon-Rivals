import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spriteKey, spriteStyleFor } from "../src/sprites.js";
import gen4 from "../src/gen4-sprites.json" with { type: "json" };
import { catalog } from "../shared/game-data.js";

const file = (key) => new URL(`../public/sprites/${key}.png`, import.meta.url);

test("the chosen art set is used where it exists, and what we have otherwise", () => {
  assert.equal(spriteStyleFor("Pikachu"), "gen3");
  assert.equal(spriteStyleFor("Pikachu", "gen4"), "gen4");
  assert.equal(spriteStyleFor("Turtwig", "gen3"), "gen4"); // no Gen 3 art exists
  assert.equal(spriteStyleFor("Castform-Sunny", "gen4"), "gen3"); // no Gen 4 file for this form
  assert.equal(spriteKey("Pikachu", { back: true, shiny: true }), "gen3-back-shiny/pikachu"); // battles default to the region's art
  assert.equal(spriteKey("Mime Jr.", { shiny: true }), "gen4-shiny/mimejr");
});

test("every Gen 4 picture and new cry is there", () => {
  // 493 species, plus the 27 Unown letters (scripts/import-unown-forms.py), the 30 other forms and the female pictures
  // (scripts/import-form-sprites.py); forms share their species' cry.
  const extra = new Set(JSON.parse(readFileSync(new URL("../public/sprites/manifest-forms.json", import.meta.url), "utf8")).sprites.map((x) => x.id));
  assert.equal(gen4.ids.filter((id) => !/^unown./.test(id) && !extra.has(id)).length, 493);
  for (const id of gen4.ids) for (const set of ["gen4", "gen4-back", "gen4-shiny", "gen4-back-shiny"]) assert.ok(existsSync(file(`${set}/${id}`)), `${set}/${id}`);
  for (const id of gen4.only.filter((id) => !extra.has(id))) assert.ok(existsSync(new URL(`../public/emerald/audio/cries/${id}.wav`, import.meta.url)), id);
  for (const record of Object.values(catalog.pokemon)) assert.ok(existsSync(file(spriteKey(record.name, { style: "gen4" }))), record.name);
});
