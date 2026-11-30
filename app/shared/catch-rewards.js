import { addMoney, catchPrize } from "./money.js";
import { LEGENDARIES } from "./research-quests.js";
import { awardWildResearch, huntResearchDone } from "./trainer-actions.js";
import { awardBattleXp, noExpIds } from "./wild-result.js";
import { CATCH_XP_MULTIPLIER } from "./idle-bonus.js";
import { spendBudget } from "./active-budget.js";
import { ensureItems } from "./items.js";

const isLegendary = (species) => LEGENDARIES.some((l) => l.species === species) || ["Regirock","Regice","Registeel","Latias","Latios","Groudon","Kyogre","Rayquaza"].includes(species);

/**
 * Rewards for a successful catch. Call before the Pokédex is updated.
 * - First catch of a species: 30 research, no rare candy.
 * - Another copy of an owned species: 15 research and 1 rare candy.
 * - Every catch: half the cartridge experience of a win for the Pokémon that fought.
 * Every catch is kept with its own stats, except a second legendary (only one
 * of each can be owned), which pays the duplicate rewards instead.
 */
export function applyCatchRewards(p, wild, participants = [], battle = null) {
  const owned = (species) =>
    p.party.some((c) => c.species === species) ||
    !!p.pokedex?.caught?.includes(species);
  const first = !owned(wild.species);
  // Only one of each legendary is kept; a repeat pays the duplicate rewards instead. A rematch's shiny is the
  // exception: it is kept (once) so the player can actually collect it.
  const keep = !(
    isLegendary(wild.species) &&
    p.party.some((c) => c.species === wild.species && (!wild.shiny || c.shiny))
  );
  // A new species always pays in full; repeat catches use the hidden budgets.
  const research = first
    ? awardWildResearch(p, "firstCatch")
    : awardWildResearch(p, "catch", { active: true, capped: huntResearchDone(p, wild.species) });
  const candy = first || !spendBudget(p, "items") ? 0 : 1;
  ensureItems(p);
  p.items.rarecandy = (p.items.rarecandy || 0) + candy;
  // A catch pays half the EXP of a win (so the Exp. Share on others is a quarter).
  const xp = awardBattleXp(p, wild, participants, CATCH_XP_MULTIPLIER, noExpIds(battle));
  const money = addMoney(p, catchPrize(wild.level, p));
  return { first, keep, research, candy, xp, money };
}

export function catchMessage(species, r) {
  const parts = r.research ? [`+${r.research} research`] : [];
  if (r.money) parts.push(`+₽${r.money}`);
  if (r.candy) parts.push(`+${r.candy} rare candy`);
  parts.push("party EXP");
  return r.keep
    ? `Caught ${species}! Added to your collection. ${parts.join(", ")}.`
    : `Caught ${species}! You already have one, so you get ${parts.join(", ")} instead.`;
}
