// Writes src/move-descriptions.json: a one-line description for every move in the game, from the
// gen 3 battle data, so the app can show what a move does.
import { Dex } from "@pkmn/sim";
import { writeFileSync } from "node:fs";
import { catalog } from "../shared/game-data.js";
const gen3 = Dex.mod("gen3");
const out = {};
for (const id of Object.keys(catalog.moves)) {
  const m = gen3.moves.get(id);
  const text = (m.exists && (m.shortDesc || m.desc)) || "";
  if (text) out[id] = text;
}
writeFileSync(new URL("../src/move-descriptions.json", import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, "of", Object.keys(catalog.moves).length, "moves described");
