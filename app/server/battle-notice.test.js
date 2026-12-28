import { test } from "node:test";
import assert from "node:assert/strict";
import { battleLine } from "../src/battle-line.js";
test("notices shown in the battle text box keep only what was learned", () => {
  // The case from the screenshot: level line + evolution + move.
  assert.equal(
    battleLine("", {
      title: "Metapod reached Lv. 7",
      category: "unlock",
      details: ["Evolved from Caterpie into Metapod", "Metapod learned Harden!"],
    }),
    "Metapod learned Harden!",
  );
  assert.equal(
    battleLine("", {
      title: "Ivysaur reached Lv. 16",
      category: "unlock",
      details: ["Ivysaur learned Poison Powder!", "Ivysaur learned Sleep Powder!"],
    }),
    "Ivysaur learned Poison Powder and Sleep Powder!",
  );
  assert.equal(
    battleLine("", {
      title: "Bulbasaur reached Lv. 8",
      category: "unlock",
      details: ["Bulbasaur wants to learn Leech Seed"],
    }),
    "Bulbasaur wants to learn Leech Seed",
  );
  // A level-only notice is not repeated in the battle box.
  assert.equal(battleLine("", { title: "Pidgey reached Lv. 11", category: "level", details: [] }), "");
  // Other notices keep their meaning.
  assert.equal(
    battleLine("Daily · Catch report", {
      title: "Research objective complete",
      category: "unlock",
      details: ["Claim your reward in the Journal."],
    }),
    "Research objective complete Daily · Catch report Claim your reward in the Journal.",
  );
});
