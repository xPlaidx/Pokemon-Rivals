// Writes shared/data/move-split.json: every move whose category differs between Gen 3 (physical or special by TYPE) and Gen 4
// (each move has its own category). The game keeps Gen 3 rules for everything else and only swaps these categories.
// Usage: node scripts/build-move-split.mjs   (from the app folder)
import { writeFile } from "node:fs/promises";
import { Dex } from "@pkmn/sim";
import { catalog } from "../shared/game-data.js";
const g3 = Dex.mod("gen3"), g4 = Dex.mod("gen4");
const split = {};
for (const id of Object.keys(catalog.moves)) {
  const a = g3.moves.get(id), b = g4.moves.get(id);
  if (!a.exists || !b.exists || a.category === "Status" || b.category === "Status") continue;
  if (a.category !== b.category) split[id] = b.category;
}
const sorted = Object.fromEntries(Object.entries(split).sort(([x], [y]) => x.localeCompare(y)));
await writeFile("shared/data/move-split.json", JSON.stringify({ note: "Gen 4 move categories (physical or special per move) that replace Gen 3's per-type rule; see scripts/build-move-split.mjs", moves: sorted }, null, 2) + "\n");
console.log(Object.keys(sorted).length, "moves change category");
