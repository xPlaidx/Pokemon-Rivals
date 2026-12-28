import { catalog } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { canLearnTM, MART, martLock, ownedCount, TM_MOVES } from "../shared/mart.js";
import { itemAvailable } from "../shared/region-content.js";

// Each machine stays addressable even when two editions teach the same move.
export function moveLearnerMachines(player, pokemon, known, relearnable) {
  const options = [];
  for (const [item, id] of Object.entries(TM_MOVES)) {
    const kind = ITEMS[item]?.kind;
    if ((kind !== "tm" && kind !== "hm") || known.has(id) || !catalog.moves[id]) continue;
    const count = ownedCount(player, item);
    const shop = kind === "tm" && MART[item]?.section === "tms"
      && !martLock(player, item) && player.itemUnlocks?.[item] !== false;
    if (!(count > 0 || shop) || !itemAvailable(player, item) || !canLearnTM(pokemon.species, item, pokemon.form)) continue;
    options.push({ id, item, hm: kind === "hm", count, shop, ...(shop ? { price: MART[item].price } : {}), relearn: relearnable.has(id) });
  }
  return options.sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || a.item.localeCompare(b.item));
}

export const moveOptionKey = (option) => option.item || option.id;
export const canTeachChoice = (option) => !!option && (!option.item || option.relearn || option.count > 0);
