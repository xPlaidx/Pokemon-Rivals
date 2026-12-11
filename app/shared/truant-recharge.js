import { Dex } from "@pkmn/sim";

// In Gen 4, Truant's residual handler advances during the recharge turn.
// Keep its volatile until that handler runs so recharge and loafing overlap.
export function applyTruantRechargeFix(simDex) {
  const gen4 = simDex.mod("gen4");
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
