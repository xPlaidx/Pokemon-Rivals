import { idleReservationIds, frontierReservationReason } from "./idle-sessions.js";
import { bump } from "./research-extra.js";
// Trading between friends (online accounts only). The server keeps open trades; the rules for what can be
// traded and what happens to the two Pokémon live here so they can be tested on their own.
//
// A trade: one friend offers a Pokémon, the other picks one in return, both confirm, then the two swap.
// The Pokémon you receive keeps its first trainer's name (`ot`), its stats, moves, nature, friendship and
// held item, takes the place of the one you sent (in your party or box), and evolves if trading evolves it
// (Kadabra, Machoke, Graveler and Haunter in Kanto; held-item trades like Onix with a Metal Coat later).
import { speciesData, evolutionLive } from "./game-data.js";
import { regionOpen } from "./region-content.js";
import { evolvePokemon, evolutionOpen } from "./pokemon-growth.js";
import { registerDex } from "./trainer-progress.js";
import { daycareIds } from "./daycare.js";
import { collectionSlots } from "./storage.js";
import { logMoment } from "./timeline.js";

// Why a Pokémon can't be traded right now (null when it can).
export function tradeBlock(p, id) {
  const c = p.party?.find((x) => x.id === id);
  if (!c) return "Choose a Pokémon you own.";
  const away = idleReservationIds(p);
  if(frontierReservationReason(p,id)) return "Retire this Pokémon’s Frontier run before trading it.";
  if (away.has(id)) return "That Pokémon is on an idle expedition.";
  if (daycareIds(p).includes(id)) return "Take it back from the Day Care first.";
  if ((p.gymRun?.active || p.leagueRun?.active) && p.teamIds?.includes(id)) return "Finish or leave your Gym or League run first.";
  if (p.party.length <= 1) return "You can't trade your only Pokémon.";
  if (p.teamIds?.includes(id) && p.teamIds.length <= 1) return "Keep at least one Pokémon in your party.";
  return null;
}
// What the other trainer sees of a Pokémon on offer.
export function tradeCard(c) {
  return c
    ? {
        id: c.id,
        species: c.species,
        ...(c.form !== undefined ? { form: c.form } : {}),
        nickname: c.nickname || null,
        level: c.level,
        shiny: !!c.shiny,
        gender: c.gender || null,
        heldItem: c.heldItem || null,
        nature: c.nature || null,
        ot: c.ot || null,
      }
    : null;
}
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
// The evolution a trade causes for this Pokémon, if any (the held item has to match for item trades).
export function tradeEvolution(c, p = null) {
  if (c.heldItem === "everstone") return null;
  return (
    speciesData(c.species)?.evolutions?.find(
      (e) => evolutionLive(e) && evolutionOpen(e, p, c) && (e.method === "trade" || (e.method === "trade_item" && norm(e.parameter) === norm(c.heldItem))),
    ) || null
  );
}
function take(p, id) {
  const c = p.party.find((x) => x.id === id);
  const slot = p.teamIds.indexOf(id);
  p.party = p.party.filter((x) => x.id !== id);
  p.teamIds = p.teamIds.filter((x) => x !== id);
  const box = Array.isArray(p.boxSlots) ? p.boxSlots.indexOf(id) : -1;
  if (box >= 0) p.boxSlots[box] = null;
  return { c, slot, box };
}
function give(p, c, from, { slot, box }) {
  c.ot ??= from;
  c.tradedAt = Date.now();
  c.acquiredAt = c.tradedAt;
  p.party.push(c);
  if (slot >= 0) p.teamIds.splice(Math.min(slot, p.teamIds.length), 0, c.id);
  else if (box >= 0 && Array.isArray(p.boxSlots)) p.boxSlots[box] = c.id;
  p.boxSlots = collectionSlots(p);
  registerDex(p, c.species, true, false);
  const evo = tradeEvolution(c, p);
  if (!evo) return null;
  if (evo.method === "trade_item") c.heldItem = null; // the item is used up, as in the games
  const from2 = c.species;
  evolvePokemon(p, c, evo.target);
  return { from: from2, to: evo.target };
}
// Swaps the two Pokémon between the trainers. Checks both first so nothing changes if either can't go.
export function executeTrade(a, aId, b, bId) {
  if (a.name === b.name) throw Error("You can't trade with yourself.");
  const blockA = tradeBlock(a, aId),
    blockB = tradeBlock(b, bId);
  if (blockA) throw Error(`${a.name}: ${blockA}`);
  if (blockB) throw Error(`${b.name}: ${blockB}`);
  // Trading is allowed before a region opens: a later-region species received this way registers in the Pokédex
  // and waits in the collection (it just is not offered or sold anywhere until its region opens).
  const fromA = take(a, aId),
    fromB = take(b, bId);
  // Cards as the Pokémon left (before any trade evolution), for the trade animation.
  const cardA = tradeCard(fromA.c),
    cardB = tradeCard(fromB.c);
  const aEvolved = give(a, fromB.c, b.name, fromA),
    bEvolved = give(b, fromA.c, a.name, fromB);
  bump(a, "trades");
  bump(b, "trades");
  logMoment(a, "trade", { with: b.name, gave: cardA.species, got: cardB.species, evolved: aEvolved?.to || null });
  logMoment(b, "trade", { with: a.name, gave: cardB.species, got: cardA.species, evolved: bEvolved?.to || null });
  return {
    [a.name]: { sent: cardA, received: cardB, evolved: aEvolved },
    [b.name]: { sent: cardB, received: cardA, evolved: bEvolved },
  };
}
