import { Dex } from "@pkmn/sim";

// In Gen 4, Truant's residual handler advances during the recharge turn.
// Keep its volatile until that handler runs so recharge and loafing overlap.
export function applyTruantRechargeFix(simDex) {
  const gen4 = simDex.mod("gen4");
  // The online Showdown build toggles on residual even on the turn a
  // Pokémon switches in. The local Gen IV engine guards activeTurns.
  // Use that same guard in both engines; switching resets activeTurns
  // to zero until the next turn begins. Recharge/loaf overlap stays intact.
  const truant = gen4.data.Abilities.truant;
  if (truant) {
    truant.onResidual = function (pokemon) {
      if (!pokemon.removeVolatile("truant") && pokemon.activeTurns) {
        pokemon.addVolatile("truant");
      }
    };
    gen4.abilities.abilityCache?.delete?.("truant");
  }
  const recharge = gen4.data.Conditions.mustrecharge;
  if (!recharge) return;
  recharge.onBeforeMove = function (pokemon) {
    this.add("cant", pokemon, "recharge");
    pokemon.removeVolatile("mustrecharge");
    return null;
  };
  gen4.conditions.conditionCache?.delete?.("mustrecharge");
}
applyTruantRechargeFix(Dex);
