// The battle engine's side of the Gen 4 move split: swaps the category of the moves in shared/data/move-split.json inside the
// simulator's Gen 3 data, so damage uses Attack or Sp. Atk the way each move now says. Runs once, when shared/battle.js loads.
import { Dex } from "@pkmn/sim";
import moveSplit from "./data/move-split.json" with { type: "json" };

export const MOVE_SPLIT = moveSplit.moves;
const done = new WeakSet();
// Applies the split to one simulator's Gen 3 data. The app bundles @pkmn/sim; the server's real battles run on the pokemon-showdown
// package, which has its own copy of the data, so both get patched.
export function applyMoveSplitTo(Dex) {
  const g3 = Dex.mod("gen3");
  if (done.has(g3)) return;
  done.add(g3);
  for (const [id, category] of Object.entries(MOVE_SPLIT)) {
    if (g3.data.Moves[id]) g3.data.Moves[id].category = category;
  }
  // Moves already looked up keep their old copy: forget them so the new category is read.
  g3.moves.moveCache?.clear?.();
}
export const applyMoveSplit = () => applyMoveSplitTo(Dex);
applyMoveSplit();
