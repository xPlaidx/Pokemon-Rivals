import assert from "node:assert/strict";
import { createGuestClient, GUEST_KEY } from "../../src/guest.js";
import { regionBadges } from "../../shared/region-progress.js";
import { trainerThreshold } from "../../shared/trainer-progress.js";
import { Dex } from "@pkmn/sim";
const dex = Dex.mod("gen4");
const storage = () => {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) || null,
    setItem: (k, v) => data.set(k, v),
  };
};
const oldBadges = [
  ...regionBadges("kanto"),
  ...regionBadges("johto"),
  ...regionBadges("hoenn"),
].map((b) => b.id);
export function setup() {
  const store = storage();
  const client = createGuestClient(store);
  client.start();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  // An intentionally strong, funded QA fixture avoids grinding. In battle the team is scaled down to Sinnoh's level cap,
  // so it is given every IV and EV (more than a real save allows) and Leftovers to keep winning the whole journey.
  Object.assign(data.player, {
    name: "JourneyQA",
    areaQuests: { version: 2, legacyGoodRod: true, legacyRods: ["old-rod", "good-rod", "super-rod"], baitCatches: [], catches: [], superCatches: [], eeveeExpedition: null, claimed: {} },
    starterPending: false,
    rivalPending: false,
    regionsOpen: ["johto", "hoenn"],
    regionChampions: ["johto", "hoenn"],
    currentRegion: "hoenn",
    trainerBattles: {
      trainers: {},
      rival: { done: ["champion", "champion-johto", "champion-hoenn"] },
    },
    badges: oldBadges,
    tickets: 7,
    money: 99999,
    trainer: {
      xp: trainerThreshold(150),
      sources: {},
      areas: [],
      monLevels: {},
    },
    party: ["Mewtwo", "Dragonite", "Tyranitar", "Lugia", "Ho-Oh", "Zapdos"].map(
      (species, i) => ({
        id: `qa-${i}`,
        species,
        level: 100,
        xp: 0,
        growthVersion: 1,
        region: "kanto",
        ivs: Object.fromEntries(["hp", "atk", "def", "spa", "spd", "spe"].map((k) => [k, 31])),
        evs: Object.fromEntries(["hp", "atk", "def", "spa", "spd", "spe"].map((k) => [k, 252])),
        heldItem: "leftovers",
        moveIds: ["Mewtwo", "Lugia"].includes(species)
          ? ["psychic", "thunderbolt", "icebeam", "flamethrower"]
          : species === "Zapdos"
            ? ["thunderbolt", "drillpeck", "steelwing", "return"]
            : ["earthquake", "rockslide", "strength", "flamethrower"],
      }),
    ),
    teamIds: ["qa-0", "qa-1", "qa-2", "qa-3", "qa-4", "qa-5"],
    items: { centervoucher: 100 },
  });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  return { store, client, oldBadges };
}

// A double battle : one action per Pokémon, each move aimed at a living foe, replacements picked in order.
function doublesChoice(b) {
  const request = b.request,
    used = new Set(),
    foe = Math.max(0, (b.opponentActive || []).findIndex((m) => m && !m.fainted)) + 1;
  return request.side.pokemon
    .slice(0, 2)
    .map((own, i) => {
      if (request.forceSwitch) {
        if (!request.forceSwitch[i]) return "pass";
        const target = request.side.pokemon.findIndex((m, k) => !m.active && !/fnt/.test(m.condition) && !used.has(k));
        if (target < 0) return "pass";
        used.add(target);
        return `switch ${target + 1}`;
      }
      if (/fnt/.test(own.condition) || !request.active?.[i]) return "pass";
      const moves = request.active[i].moves;
      // The strongest move against the target (Earthquake aside, which would hit the partner).
      const types = (b.opponentActive || [])[foe - 1]?.types || [];
      const mine = (b.selfActive || [])[i]?.types || [];
      const score = (m) => {
        const move = dex.moves.get(m.id);
        if (m.disabled || !m.pp) return -2;
        if (m.id === "earthquake" || !dex.getImmunity(move.type, types)) return -1;
        return move.basePower * 2 ** dex.getEffectiveness(move.type, types) * (mine.includes(move.type) ? 1.5 : 1);
      };
      const pick = moves.map((m, k) => [score(m), k]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0]?.[1] ?? -1;
      const aimed = ["normal", "any", "adjacentFoe"].includes(moves[pick < 0 ? 0 : pick].target);
      return `move ${(pick < 0 ? 0 : pick) + 1}${aimed ? ` ${foe}` : ""}`;
    })
    .join(", ");
}
export function battleChoice(b) {
  if (b.format === "doubles") return doublesChoice(b);
  const request = b.request;
  let choice;
  if (request.forceSwitch?.[0]) {
    const target = request.side.pokemon.findIndex(
      (m) => !m.active && !/fnt/.test(m.condition),
    );
    assert.ok(target >= 0, "A healthy switch must exist");
    choice = `switch ${target + 1}`;
  } else {
    const usable = request.active[0].moves.flatMap((m, i) =>
      !m.disabled && m.pp ? [i] : [],
    );
    const score = (i) => {
      const move = dex.moves.get(request.active[0].moves[i].id);
      if (!dex.getImmunity(move.type, b.opponent.types)) return 0;
      return (
        move.basePower *
        2 ** dex.getEffectiveness(move.type, b.opponent.types) *
        (b.self.types.includes(move.type) ? 1.5 : 1)
      );
    };
    const pick = usable.length
      ? usable.sort((a, b) => score(b) - score(a))[0]
      : 0;
    choice = `move ${pick + 1}`;
  }
  return choice;
}
