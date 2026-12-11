import { ownedMoves } from "./pokemon-growth.js";
import { catalog } from "./game-data.js";

// Sketch changes baseMoveSlots, whereas temporary moves such as Mimic change only moveSlots.
export function syncSketchedMoves(player, side) {
  let changed = false;
  for (const mon of side?.pokemon || []) {
    const pokemon = player.party?.find(c => c.id === mon.set?.rivalsId);
    if (!pokemon || String(pokemon.species).toLowerCase() !== "smeargle") continue;
    const original = mon.set?.moves || [];
    for (let i = 0; i < original.length; i++) {
      if (String(original[i]).toLowerCase().replace(/[^a-z0-9]/g, "") !== "sketch") continue;
      const learned = mon.baseMoveSlots?.[i]?.id;
      if (!learned || learned === "sketch" || !catalog.moves[learned]) continue;
      mon.rivalsSketchSynced ??= [];
      if (mon.rivalsSketchSynced.includes(i)) continue;
      const moves = [...ownedMoves(pokemon)];
      const slot = moves.indexOf("sketch");
      if (slot < 0 || moves.includes(learned)) continue;
      pokemon.learnedMoveIds ??= [...moves];
      moves[slot] = learned;
      pokemon.moveIds = moves;
      if (!pokemon.learnedMoveIds.includes(learned)) pokemon.learnedMoveIds.push(learned);
      mon.rivalsSketchSynced.push(i);
      changed = true;
    }
  }
  return changed;
}
