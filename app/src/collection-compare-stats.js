import { Dex } from "@pkmn/sim";
import { friendBattleSet } from "../shared/friend-battle.js";
import { valuesFor } from "../shared/pokemon-details.js";

const dex = Dex.mod("gen4");

// Same normalization and calculator as the game's Gen IV friend battle stats.
// Held items and battle modifiers are deliberately not part of the displayed stats.
export function collectionStatsAt50(pokemon) {
  return valuesFor(friendBattleSet(pokemon), dex, false).stats;
}
