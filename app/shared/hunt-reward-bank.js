// Resource payouts for an active hunt live with the authoritative save, independently of
// the on-screen Hunt summary. Wrap only the synchronous award site, after spending items.
import { isTM } from "./mart-data.js";

const fields = ["money", "research", "balls", "great", "ultra", "master", "tickets"];
const bags = ["items", "pokemonCandies"];
const activeBanks = new WeakMap();
const numeric = (n) => (Number.isFinite(n) ? n : 0);

export function openHuntBank(player, id) {
  // Never replace an unclaimed bank if the same device restarts or another device syncs.
  return (player.huntRewardBank ??= { id, amounts: {}, items: {}, pokemonCandies: {}, trainerXP: {}, fossils: [] });
}

export function markHuntRewardEncounter(player, kind, enabled) {
  if (enabled === true && kind === "wild" && player.encounter && !player.simulated) {
    player.encounter.bankHuntRewards = true;
  }
}

export function withHuntRewards(player, award) {
  const encounter = player.encounter;
  if (!encounter?.bankHuntRewards || player.simulated) return award();
  const bank = openHuntBank(player, encounter.id);
  bank.location ??= { areaId: encounter.area || player.expeditionLocation, method: encounter.method };
  return bankHuntResources(player, bank.id, award);
}

// A synchronous, per-award context: idle earnings and other actions never enter it.
export function holdHuntTrainerXp(player, amount, source) {
  const bank = activeBanks.get(player);
  if (!bank) return false;
  bank.trainerXP[source] = numeric(bank.trainerXP[source]) + amount;
  return true;
}

export function bankHuntResources(player, id, award) {
  const bank = player.huntRewardBank;
  if (!bank || bank.id !== id) return award();
  const amounts = Object.fromEntries(fields.map((key) => [key, numeric(player[key])]));
  const inventory = Object.fromEntries(bags.map((key) => [key, { ...(player[key] || {}) }]));
  const knownFossils = new Set(player.fossils?.held || []);
  activeBanks.set(player, bank);
  let result;
  try {
    result = award();
  } finally {
    activeBanks.delete(player);
  }
  if (player.fossils?.held) {
    player.fossils.held = player.fossils.held.filter((id) => {
      if (knownFossils.has(id)) return true;
      if (!bank.fossils.includes(id)) bank.fossils.push(id);
      return false;
    });
  }
  for (const key of fields) {
    const delta = numeric(player[key]) - amounts[key];
    if (delta > 0) {
      bank.amounts[key] = numeric(bank.amounts[key]) + delta;
      player[key] = amounts[key];
    }
  }
  for (const key of bags) {
    for (const [item, count] of Object.entries(player[key] || {})) {
      const before = numeric(inventory[key][item]);
      const delta = numeric(count) - before;
      if (delta <= 0) continue;
      bank[key][item] = key === "items" && isTM(item) ? 1 : numeric(bank[key][item]) + delta;
      if (Object.hasOwn(inventory[key], item)) player[key][item] = before;
      else delete player[key][item];
    }
  }
  return result;
}

// Caller persists the payout and bank removal in the same transaction/save. Retrying
// after loss of the response cannot pay twice. All caps belong to the actual award path.
export function settleHuntBank(player, id, credit) {
  const bank = player.huntRewardBank;
  if (!bank || bank.id !== id) return false;
  credit(bank);
  delete player.huntRewardBank;
  return true;
}

export function creditHuntBank(player, id, { moneyCap, stackMax, addTrainerXP }) {
  return settleHuntBank(player, id, (bank) => {
    for (const key of fields) {
      const award = numeric(bank.amounts[key]);
      if (!award) continue;
      const have = numeric(player[key]);
      const limit = key === "money" ? moneyCap : key === "research" || key === "tickets" ? Infinity : stackMax;
      player[key] = Math.max(have, Math.min(limit, have + award));
    }
    for (const key of bags) {
      for (const [item, award] of Object.entries(bank[key])) {
        const limit = key !== "items" ? Infinity : isTM(item) ? 1 : stackMax;
        player[key] ??= {};
        const have = numeric(player[key][item]);
        player[key][item] = key === "items" && isTM(item)
          ? Number(have > 0 || award > 0)
          : Math.max(have, Math.min(limit, have + award));
      }
    }
    for (const fossil of bank.fossils) {
      player.fossils ??= {};
      player.fossils.held ??= [];
      if (!player.fossils.held.includes(fossil)) player.fossils.held.push(fossil);
    }
    for (const [source, amount] of Object.entries(bank.trainerXP)) addTrainerXP(player, amount, source);
  });
}
