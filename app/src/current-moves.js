import { conditionLater } from "../shared/condition.js";
// Preserve move data; attach current/max PP only to moves the Pokémon knows.
export function currentMoves(pokemon, now = Date.now()) {
  const condition = conditionLater(pokemon.condition, now);
  return (pokemon.moves || []).map((move) => ({
    ...move,
    currentPP: condition?.pp?.[move.id] ?? move.pp,
    maxPP: condition?.ppMax?.[move.id] ?? move.pp,
  }));
}
