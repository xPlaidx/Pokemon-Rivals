import { finishRegionalActivity } from "./regional-activities.js";
import { withHuntRewards } from "./hunt-reward-bank.js";
import { battleRegionFor, capInRegion, isScaled } from "./level-scale.js";
import { STACK_MAX } from "./stack.js";
import { gainExperience } from "./pokemon-growth.js";
import { speciesData } from "./game-data.js";
import { awayIds, isFaintedNow } from "./condition.js";
import { awardEVs } from "./individuals.js";
import { awardWildResearch, breakChain } from "./trainer-actions.js";
import { recordResearch } from "./research-quests.js";
import { discoverItem, consumeHeld } from "./items.js";
import { rollFossil } from "./fossils.js";
import { spendBudget } from "./active-budget.js";
import { addMoney, wildPrize } from "./money.js";
import { findTM } from "./mart.js";
import { findFieldItem } from "./field-finds.js";
import { adjustFriendship, faintEvent } from "./friendship.js";
import { luckyEggXp } from "./held-effects.js";
import { afterBattlePokerus } from "./pokerus.js";
import { settleCloaks } from "./form-change.js";
export function awardExpeditionBonus(p, rand) {
  if (!p.encounter?.expeditionBonusPending) return;
  delete p.encounter.expeditionBonusPending;
  // (The flat +25 team EXP that used to be paid here is gone; EXP comes only from the cartridge split.)
  if (rand(4) === 0 && spendBudget(p, "items")) p.great++;
}
// Cartridge experience for a wild Pokémon: base experience x level / (7 x
// participants), shared among the Pokémon that fought. EXP Share (always on)
// gives the rest of the active team half of that amount.
// The ids of your Pokémon that have fainted in a battle. On the cartridge they earn no EXP and do not count in the split.
// Who earns nothing from a battle: the fainted, and those scaled down to a level cap.
export const noExpIds = (battle) => {
  const ids = faintedIds(battle);
  for (const m of battle?.p1?.pokemon || []) if (isScaled(m)) ids.add(m.set.rivalsId);
  return ids;
};
export const faintedIds = (battle) =>
  new Set(
    (battle?.p1?.pokemon || [])
      .filter((m) => m.fainted || m.hp <= 0)
      .map((m) => m.set?.rivalsId)
      .filter(Boolean),
  );
// Cartridge EXP (Gen III, Exp. Share built in for the whole party). The foe pays E = base EXP x level / 7. Half of E is
// split equally among the Pokémon that fought and are still standing; the other half is split equally among every
// standing party member (the Exp. Share holders). A Pokémon that did both gets both amounts. Fainted Pokémon get
// nothing and do not count. `multiplier` covers trainer battles (x1.5), catches (x0.5) and idle type bonuses.
export function splitExperience({ base, level, multiplier = 1, fighters = [], standing = [] }) {
  const E = Math.floor((base * level) / 7),
    half = Math.floor(E / 2),
    each = (n) => (n > 0 ? Math.max(1, Math.floor(half / n)) : 0),
    fightPart = each(fighters.length),
    sharePart = each(standing.length);
  const out = new Map();
  for (const id of standing) {
    const amount = Math.floor(((fighters.includes(id) ? fightPart : 0) + sharePart) * multiplier);
    if (amount > 0) out.set(id, amount);
  }
  return out;
}
// At the cap of this battle's region (or Lv. 100), skip EXP and don't dilute the others' share.
export function awardBattleXp(p, wild, participants = [], multiplier = 1, fainted = new Set(), region = battleRegionFor(p, wild?.area)) {
  const away = awayIds(p);
  const cap = capInRegion(p, region);
  const { baseExperience = 65 } = speciesData(wild.species) || {};
  const team = p.party.filter(
    (mon) => (!p.teamIds || p.teamIds.includes(mon.id)) && !away.has(mon.id) && !fainted.has(mon.id) && !isFaintedNow(mon, Date.now(), !!p.simulated) && mon.level < cap,
  );
  const standing = team.map((mon) => mon.id);
  // The Pokémon that fought and are still standing (an older save with no record counts the whole team).
  const fighters = participants.length ? standing.filter((id) => participants.includes(id)) : standing;
  const amounts = splitExperience({ base: baseExperience, level: wild.level, multiplier, fighters, standing });
  for (const mon of team) {
    const amount = amounts.get(mon.id);
    if (amount) gainExperience(p, mon, luckyEggXp(mon, amount), undefined, undefined, true, cap);
  }
  // What a Pokémon that fought earned (shown to the player).
  const lead = fighters.find((id) => amounts.has(id));
  return lead ? amounts.get(lead) : 0;
}
// After a battle: Pokémon that fainted lose a little friendship (more if the foe was 30+ levels higher), and
// exploring counts as walking for the ones that fought (a 50% chance of +1 each).
export function battleFriendship(p, e, foeLevel, rand) {
  const fainted = faintedIds(e.battle);
  for (const id of fainted) {
    const mon = p.party.find((c) => c.id === id);
    if (mon) adjustFriendship(mon, faintEvent(mon.level, foeLevel));
  }
  if (rand) afterBattlePokerus(p, rand); // Emerald rolls Pokérus after every battle
  if (e.kind !== "wild" || !rand) return;
  for (const id of e.participants || [])
    if (!fainted.has(id)) adjustFriendship(p.party.find((c) => c.id === id), "walking", rand);
}
export function settleWildResult(p, e, rand) {
  if (!e || e.kind !== "wild") return false;
  consumeHeld(p, e.battle);
  if (!e.battle.ended || !p.encounter) return false;
  const c = p.encounter;
  battleFriendship(p, e, c.level, rand);
  settleCloaks(p, e.participants, e.environment?.terrain, "wild"); // Burmy takes the cloak of the place
  if (e.battle.p2.pokemon.every((c) => c.fainted)) {
    awardBattleXp(p, c, e.participants || [], 1, noExpIds(e.battle));
    withHuntRewards(p, () => {
      awardExpeditionBonus(p, rand);
      awardWildResearch(p, "defeat", { active: true });
      addMoney(p, wildPrize(c.level, p));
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
      rollFossil(p, c.area || p.expeditionLocation, rand);
      findFieldItem(p, rand); // Pickup and Honey Gather on the lead
      findTM(p, rand); // a small chance of a TM the player can already buy
      // A small trickle of Poké Balls from active wins.
      if (rand(3) === 0 && spendBudget(p, "balls"))
        p.balls = Math.min(STACK_MAX, (p.balls || 0) + 1);
    });
  } else if (c.bankHuntRewards && p.huntRewardBank) {
    p.huntRewardBank.ready = true;
  }
  if (c.regionalActivity) finishRegionalActivity(p, c.regionalActivity, "ended");
  else breakChain(p);
  p.encounter = null;
  return true;
}
