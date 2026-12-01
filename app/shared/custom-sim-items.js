// Items the battle simulator does not know, added to its Gen 4 item table (the table both `gen4customgame` and
// `gen4doublescustomgame` use). Import this wherever a Battle is created. Safe to import and apply more than once.
import { Dex } from "@pkmn/sim";

// Fiwapa Berry: one berry for the Figy, Wiki, Mago, Aguav and Iapapa family. At the end of a turn, once the holder is
// at half HP or less, it eats the berry and heals a quarter of its max HP. Unlike those five it never confuses.
const fiwapaberry = {
  name: "Fiwapa Berry",
  num: 9001,
  gen: 3,
  spritenum: 140,
  isBerry: true,
  naturalGift: { basePower: 80, type: "Bug" },
  onUpdate(pokemon) {
    if (pokemon.hp <= pokemon.maxhp / 2) pokemon.eatItem();
  },
  onTryEatItem(item, pokemon) {
    if (!this.runEvent("TryHeal", pokemon, null, this.effect, pokemon.baseMaxhp / 4)) return false;
  },
  onEat(pokemon) {
    this.heal(pokemon.baseMaxhp / 4);
  },
};

export const CUSTOM_SIM_ITEMS = { fiwapaberry };
// Adds them to one simulator's data. The app bundles @pkmn/sim; the server's real battles run on the pokemon-showdown
// package, which has its own copy, so both get them (as with the move split).
export function applyCustomSimItemsTo(Dex) {
  for (const format of ["gen4customgame", "gen4doublescustomgame"]) {
    const items = Dex.forFormat(format).data.Items;
    for (const [id, item] of Object.entries(CUSTOM_SIM_ITEMS)) items[id] ??= item;
  }
}
applyCustomSimItemsTo(Dex);
