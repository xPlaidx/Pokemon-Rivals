import { gainExperience } from "./pokemon-growth.js";
import { speciesData } from "./game-data.js";
import { gain } from "./economy.js";
import { awayIds } from "./condition.js";
import { awardEVs } from "./individuals.js";
import { awardWildResearch, breakChain } from "./trainer-actions.js";
import { recordResearch } from "./research-quests.js";
import { discoverItem, consumeHeld } from "./items.js";
import { spendBudget } from "./active-budget.js";
export function awardExpeditionBonus(p, rand) {
  if (!p.encounter?.expeditionBonusPending) return;
  delete p.encounter.expeditionBonusPending;
  gain(p, 25);
  if (rand(4) === 0 && spendBudget(p, "items")) p.great++;
}
// Cartridge experience for a wild Pokémon: base experience x level / (7 x
// participants), shared among the Pokémon that fought. EXP Share (always on)
// gives the rest of the active team half of that amount.
export function awardBattleXp(p, wild, participants = [], multiplier = 1) {
  const away = awayIds(p);
  const { baseExperience = 65 } = speciesData(wild.species) || {};
  const n = Math.max(1, participants.length);
  const xpAmount = Math.floor(
    (baseExperience * wild.level * multiplier) / (7 * n),
  );
  const recipients =
    participants.length > 0
      ? p.party.filter((mon) => participants.includes(mon.id))
      : p.party.filter((mon) => (!p.teamIds || p.teamIds.includes(mon.id)) && !away.has(mon.id));
  for (const mon of recipients) gainExperience(p, mon, xpAmount);
  // EXP Share is built in for every account: each other active-team member
  // earns half of what a Pokémon that fought earned.
  const share = Math.floor(xpAmount / 2);
  if (share > 0)
    for (const mon of p.party)
      if (
        (!p.teamIds || p.teamIds.includes(mon.id)) &&
        !away.has(mon.id) &&
        !recipients.includes(mon)
      )
        gainExperience(p, mon, share);
  return xpAmount;
}
export function settleWildResult(p, e, rand) {
  if (!e || e.kind !== "wild") return false;
  consumeHeld(p, e.battle);
  if (!e.battle.ended || !p.encounter) return false;
  const c = p.encounter;
  if (e.battle.p2.pokemon.every((c) => c.fainted)) {
    awardBattleXp(p, c, e.participants || []);
    awardExpeditionBonus(p, rand);
    awardWildResearch(p, "defeat", { active: true });
    awardEVs(p, c.species, e.participants || []);
    recordResearch(p, {
      kind: "defeat",
      species: c.species,
      level: c.level,
      area: c.area || p.expeditionLocation,
      expeditionId: c.id,
      active: true,
      legendary: c.legendaryQuest,
    });
    discoverItem(p, rand, false, () => spendBudget(p, "items"));
    // A small trickle of Poké Balls from active wins.
    if (rand(3) === 0 && spendBudget(p, "balls"))
      p.balls = Math.min(99, (p.balls || 0) + 1);
  }
  breakChain(p);
  p.encounter = null;
  return true;
}
