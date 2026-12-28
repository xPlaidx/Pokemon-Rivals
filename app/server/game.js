import { randomTraits } from "../shared/individuals.js";
import { rollShiny, shinyChance } from "../shared/trainer-actions.js";
import { randomInt, randomUUID } from "node:crypto";
export { day, refresh, gain, catchChance } from "../shared/economy.js";
export function creature(species, level = 5, chance = shinyChance()) {
  return {
    ...randomTraits(species, randomInt),
    id: randomUUID(),
    species,
    level,
    xp: 0,
    shiny: rollShiny(chance, randomInt),
  };
}
