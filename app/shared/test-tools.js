import { idleSessions } from "./idle-sessions.js";
import { syncChampionCharm } from "./charms.js";
// Test tools for Simulated accounts: ways to reach slow things (waiting hours, hatching,
// fainting, badges) without playing for days. Every action refuses to run on a real account.
import { BADGES } from "./trainer-progress.js";
import { addEgg, TIER_ORDER, HOUR, ensureEggState, ensureEggs, breedSpecies, baseSpeciesOf, rollTier, ensureDaycare, DAYCARE_EGG_CAPACITY } from "./eggs.js";
import { valuesFor } from "./pokemon-details.js";
import { ensureTrainerBattles, grandChampion, GRAND_CHAMPION_BONUS } from "./trainers.js";
import { grantRewards } from "./rewards.js";
import { regionBadges, PREVIOUS_REGION } from "./region-progress.js";
import { regionOpen } from "./region-content.js";

const championDone = (p, r) => (r === "kanto" ? !!p?.trainerBattles?.rival?.done?.includes("champion") : !!p?.regionChampions?.includes(r));
const CHAMPION = { kanto: "champion", johto: "champion-johto", hoenn: "champion-hoenn", sinnoh: "champion-sinnoh" };
// Simulated accounts used to have every region open. Once, lock Johto and Hoenn again so the
// unlock (Champion, Oak's offer, the new partner) can be tested. Test tools can reopen them.
export function lockSimulatedRegions(p) {
  if (!p?.simulated || p.simRegionLock) return false;
  p.simRegionLock = true;
  p.regionsOpen = [];
  p.regionChampions = [];
  p.regionStarters = {};
  p.currentRegion = "kanto";
  return true;
}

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
    for (const egg of pair.eggs || (pair.egg ? [pair.egg] : [])) egg.madeAt -= ms;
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
  for (const session of idleSessions(p)) {
    session.startedAt -= ms;
    session.endsAt -= ms;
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
      for (const pair of ensureDaycare(p).pairs) {
        const x = p.party.find((c) => c.id === pair.a),
          y = p.party.find((c) => c.id === pair.b),
          species = x && y ? breedSpecies(x, y) : null;
        if (!species || pair.eggs.length >= DAYCARE_EGG_CAPACITY) continue;
        const parent = [x, y].find((c) => c.species !== "Ditto");
        pair.eggs.push({ species: baseSpeciesOf(species), tier: rollTier(p, Math.random), nature: parent?.nature || null, madeAt: now });
        pair.egg = pair.eggs[0];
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
    case "beat-champion": {
      syncChampionCharm(p);
      const region = String(body.region || "kanto");
      if (!CHAMPION[region]) throw Error("Choose a region.");
      // Beating a later region's Champion from a locked account also takes care of everything before it: the earlier
      // Champions are beaten and the regions opened (without Oak's offer and the partner pick, which the step-by-step
      // buttons still show: beat Kanto, pick Johto's partner, beat Johto, and so on).
      const order = ["kanto", "johto", "hoenn", "sinnoh"],
        upTo = order.slice(0, order.indexOf(region) + 1),
        opened = [],
        beaten = [];
      p.badges ??= [];
      for (const r of upTo) {
        if (r !== "kanto" && !regionOpen(p, r)) {
          p.regionsOpen = [...new Set([...(p.regionsOpen || []), r])];
          opened.push(r);
        }
        if (!championDone(p, r)) {
          for (const b of regionBadges(r)) if (!p.badges.includes(b.id)) p.badges.push(b.id);
          if (r === "kanto") {
            const done = ensureTrainerBattles(p).rival.done;
            if (!done.includes("champion")) done.push("champion");
          } else p.regionChampions = [...new Set([...(p.regionChampions || []), r])];
          beaten.push(r);
        }
      }
      syncChampionCharm(p);
      let bonusError = "";
      if ((region === "hoenn" || region === "sinnoh") && grandChampion(p) && !p.grandChampionAt) {
        p.grandChampionAt = now;
        try {
          grantRewards(p, GRAND_CHAMPION_BONUS);
        } catch (error) {
          // The Champion records stand even if a reward could not be paid; say so.
          bonusError = ` The Grand Champion bonus could not be fully paid (${error.message}).`;
        }
      }
      const name = (r) => r[0].toUpperCase() + r.slice(1),
        list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0]),
        next = Object.keys(PREVIOUS_REGION).find((r) => PREVIOUS_REGION[r] === region);
      return (
        (beaten.length ? `You are now ${list(beaten.map((r) => `${name(r)}'s`))} Champion.` : `You were already ${name(region)}'s Champion.`) +
        (opened.length ? ` Opened ${opened.map(name).join(" and ")}.` : "") +
        (next && !regionOpen(p, next) ? " Professor Oak will offer the next region." : "") +
        (region === "hoenn" && p.grandChampionAt ? " You are a Grand Champion." : "") +
        bonusError
      );
    }
    case "unlock-regions": {
      p.regionsOpen = [...new Set([...(p.regionsOpen || []), "johto", "hoenn", "sinnoh"])];
      return "Opened Johto and Hoenn.";
    }
    case "lock-regions": {
      delete p.grandChampionAt; // so beating Hoenn again is a fresh Grand Champion
      p.regionsOpen = [];
      p.regionChampions = [];
      p.regionStarters = {};
      p.currentRegion = "kanto";
      const done = p.trainerBattles?.rival?.done;
      if (done) p.trainerBattles.rival.done = done.filter((id) => !String(id).startsWith("champion"));
      return "Locked Johto and Hoenn and cleared the Champion records.";
    }
    default:
      throw Error("Unknown test action.");
  }
}
