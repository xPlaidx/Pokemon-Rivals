// Test tools for Simulated accounts: ways to reach slow things (waiting hours, hatching,
// fainting, badges) without playing for days. Every action refuses to run on a real account.
import { BADGES } from "./trainer-progress.js";
import { addEgg, TIER_ORDER, HOUR, ensureEggState, ensureEggs, breedSpecies, baseSpeciesOf, rollTier } from "./eggs.js";
import { valuesFor } from "./pokemon-details.js";

export const TIME_STEPS = [1, 6, 24, 72];
// Moves every stored clock back, as if that many hours had passed.
export function skipTime(p, hours, now = Date.now()) {
  const ms = hours * HOUR;
  const state = ensureEggState(p);
  for (const egg of state.list) {
    if (egg.since != null) egg.since -= ms;
    egg.createdAt = (egg.createdAt || now) - ms;
  }
  for (const pair of p.daycare?.pairs || []) {
    pair.last = (pair.last || now) - ms;
    pair.expAt = (pair.expAt || now) - ms;
    if (pair.cooldownUntil) pair.cooldownUntil -= ms;
    if (pair.egg) pair.egg.madeAt -= ms;
  }
  for (const c of p.party || []) {
    if (c.cond) {
      c.cond.at -= ms;
      if (c.cond.statusUntil) c.cond.statusUntil -= ms;
    }
  }
  for (const r of p.oakRequests?.slots || []) {
    r.createdAt -= ms;
    r.expiresAt -= ms;
  }
  if (p.idleExpedition) {
    p.idleExpedition.startedAt -= ms;
    p.idleExpedition.endsAt -= ms;
  }
  ensureEggs(p, now);
}
// Runs one test action and returns a short message about what happened.
export function runTestTool(p, action, body = {}, dex, now = Date.now()) {
  if (!p.simulated) throw Error("Test tools only work on Simulated accounts.");
  switch (action) {
    case "skip-time": {
      const hours = Number(body.hours);
      if (!TIME_STEPS.includes(hours)) throw Error("Choose how much time to skip.");
      skipTime(p, hours, now);
      return `Skipped ${hours >= 24 ? `${hours / 24} day${hours > 24 ? "s" : ""}` : `${hours} hour${hours > 1 ? "s" : ""}`}.`;
    }
    case "add-eggs": {
      for (const tier of TIER_ORDER) addEgg(p, { tier, source: "reward", now });
      return "Added one egg of every rarity.";
    }
    case "hatch-now":
    case "hatch-shiny": {
      const warm = ensureEggState(p).list.filter((e) => e.since != null);
      if (!warm.length) throw Error("Put an egg in an incubator first.");
      for (const egg of warm) {
        egg.doneMs = egg.needMs;
        egg.since = now;
        if (action === "hatch-shiny") egg.testShiny = true;
      }
      ensureEggs(p, now);
      return action === "hatch-shiny" ? "Hatched the incubating eggs as shiny." : "Hatched the incubating eggs.";
    }
    case "daycare-egg": {
      let made = 0;
      for (const pair of p.daycare?.pairs || []) {
        const x = p.party.find((c) => c.id === pair.a),
          y = p.party.find((c) => c.id === pair.b),
          species = x && y ? breedSpecies(x, y) : null;
        if (!species || pair.egg) continue;
        const parent = [x, y].find((c) => c.species !== "Ditto");
        pair.egg = { species: baseSpeciesOf(species), tier: rollTier(p, Math.random), nature: parent?.nature || null, madeAt: now };
        made++;
      }
      if (!made) throw Error("Leave a pair that can breed at the Day Care first.");
      return `${made} Day Care egg${made > 1 ? "s are" : " is"} ready to collect.`;
    }
    case "add-hatches": {
      const state = ensureEggState(p),
        n = Math.max(1, Math.min(100, Number(body.n) || 10));
      state.hatchedTotal = (state.hatchedTotal || 0) + n;
      if (body.rare) state.hatchedRare = (state.hatchedRare || 0) + n;
      return `Counted ${n} more ${body.rare ? "Rare or Legendary " : ""}hatches.`;
    }
    case "faint": {
      const c = p.party.find((x) => x.id === p.teamIds[0]);
      if (!c) throw Error("No Pokémon to faint.");
      c.cond = { hp: 0, maxhp: valuesFor(c, dex).stats.hp, pp: {}, at: now, test: true };
      return `${c.nickname || c.species} fainted. It revives in 30 minutes.`;
    }
    case "badges": {
      p.badges = BADGES.map((b) => b.id);
      return "Earned all the Gym badges.";
    }
    default:
      throw Error("Unknown test action.");
  }
}
