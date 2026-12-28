import { idleBallReservation } from "./idle-sessions.js";
import { gameDay, gameWeek } from "./reset-clock.js";
import { isBallId } from "./balls.js";
import { ticketCapacity } from "./ticket-capacity.js";
import { recordItemUse } from "./item-usage.js";
import { bump } from "./research-extra.js";
// The Poké Mart: buy with Pokédollars, sell for half price. Stock opens with Gym badges, Trainer level and
// Oak's Lab projects (see mart-data.js). Also teaching TMs. Shared by the server and the guest client.
import { STACK_MAX } from "./stack.js";
import {
  MART,
  MART_SECTIONS,
  TMS,
  tmId,
  HMS,
  hmId,
  GEN12_TMS,
  GEN12_SPECIES,
  priceOf,
  isTM,
  tmUnlocked,
  sellPrice,
} from "./mart-data.js";
import {
  ITEMS,
  PROJECTS,
  projectReady,
  ensureItems,
  idleReserved,
} from "./items.js";
import { badgeCount, trainerLevel } from "./trainer-progress.js";
import { spendMoney, addMoney } from "./money.js";
import { catalog, speciesData } from "./game-data.js";
import { ownedMoves } from "./pokemon-growth.js";
import { adjustFriendship } from "./friendship.js";
import { itemAvailable, regionChampion } from "./region-content.js";
import { WHIRLPOOL_ID, canLearnWhirlpool } from "./johto-hms.js";
import { SINNOH_HMS } from "./sinnoh-hms.js";

export { MART, MART_SECTIONS };
// Older app builds still buy the original finite stock. New app requests
// opt into this policy explicitly as the server is shared across both builds.
export const MART_ORDER_POLICY = 1;
export const martOrderPolicyOf = p => p?.martOrderPolicy === MART_ORDER_POLICY || p?.retiredItemsVersion === 1 ? MART_ORDER_POLICY : 0;
export const martLimitedStock = id => typeof id === "string" && Object.hasOwn(MART, id) && Number.isSafeInteger(MART[id].limit);
export const martMovedToOrders = id => id !== "ticket" && martLimitedStock(id);
const excludedFromMart = (id, policy) => policy === MART_ORDER_POLICY && martLimitedStock(id);
const migratedReason = id => id === "ticket"
  ? "Expedition Tickets are earned, not sold."
  : "This item has moved to Special Orders.";
const day = gameDay;
const week = gameWeek;
const periodKey = (id, e, now) =>
  `${id}:${e.period === "week" ? week(now) : day(now)}`;
// Where each kind of stock is kept on the player.
const FIELD = {
  basic: "balls",
  great: "great",
  ultra: "ultra",
  ticket: "tickets",
};
export function ownedCount(p, id) {
  if (isTM(id)) return Number(tmUnlocked(p, id));
  return FIELD[id] ? p[FIELD[id]] || 0 : p.items?.[id] || 0;
}
const capOf = (p, id) => (id === "ticket" ? ticketCapacity(p) : STACK_MAX);
export function martPurchaseRoom(p, id) {
  if (isTM(id)) return 1 - ownedCount(p, id);
  const reserved = isBallId(id) ? idleBallReservation(p, FIELD[id] || id) : 0;
  return Math.max(0, capOf(p, id) - ownedCount(p, id) - reserved);
}

// Why an item is not on sale yet (null when it is), e.g. "Badge 3", "Trainer Lv. 10", "Oak: Ultra Ball research".
export function martLock(p, id, policy = martOrderPolicyOf(p)) {
  if (excludedFromMart(id, policy)) return migratedReason(id);
  const e = MART[id];
  if (!e) return "Not sold here";
  if (!itemAvailable(p, id)) return "Open its region first";
  if (p.simulated) return null;
  if (e.badges && badgeCount(p) < e.badges) return `Badge ${e.badges}`;
  if (e.project && !projectReady(p, e.project))
    return `Oak: ${PROJECTS.find((g) => g.id === e.project)?.name || e.project}`;
  if (e.champion && !regionChampion(p, e.champion)) return `Become ${e.champion[0].toUpperCase() + e.champion.slice(1)} Champion`;
  if (e.level && trainerLevel(p) < e.level) return `Trainer Lv. ${e.level}`;
  return null;
}
export function martLimit(p, id) {
  const e = MART[id];
  if (!e?.limit) return 0;
  let limit = e.limit;
  for (const [project, boosted] of Object.entries(e.boost || {}))
    if (projectReady(p, project)) limit = Math.max(limit, boosted);
  return limit;
}
// How many more can be bought this day/week (the stack limit when there is none).
export function martRemaining(p, id, now = Date.now()) {
  const e = MART[id];
  if (!e) return 0;
  if (isTM(id)) return 1 - ownedCount(p, id);
  if (!e.limit) return STACK_MAX;
  return Math.max(
    0,
    martLimit(p, id) - (p.mart?.bought?.[periodKey(id, e, now)] || 0),
  );
}
export function martName(id) {
  return (
    {
      basic: "Poké Ball",
      great: "Great Ball",
      ultra: "Ultra Ball",
      ticket: "Expedition Ticket",
    }[id] ||
    ITEMS[id]?.name ||
    id
  );
}
// Everything the Mart shows, in section order: price, lock, how many you own and can still buy.
export function martView(p, now = Date.now(), policy = martOrderPolicyOf(p)) {
  return MART_SECTIONS.map((s) => ({
    ...s,
    items: Object.entries(MART)
      .filter(([id, e]) => e.section === s.id && !excludedFromMart(id, policy) && itemAvailable(p, id))
      .map(([id, e]) => ({
        id,
        name: martName(id),
        text:
          id === "ticket"
            ? "One idle expedition, rematch or Safari Zone run. You can hold 10."
            : ITEMS[id]?.text || "Used to catch wild Pokémon.",
        price: e.price,
        oneTime: isTM(id),
        lock: martLock(p, id, policy),
        owned: ownedCount(p, id),
        remaining: martRemaining(p, id, now),
        limit: e.limit ? `${martLimit(p, id)}/${e.period}` : null, // e.g. "3/day", shown beside the name
      })),
  }));
}
export function buyItem(p, id, quantity = 1, now = Date.now(), policy = 0) {
  if (p.retiredItemsVersion === 1) policy = MART_ORDER_POLICY;
  if (excludedFromMart(id, policy)) throw Error(migratedReason(id));
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > STACK_MAX)
    throw Error(`Choose a quantity between 1 and ${STACK_MAX}.`);
  ensureItems(p);
  const e = MART[id];
  if (!e || !itemAvailable(p, id))
    throw Error("The Poké Mart doesn't sell that.");
  if (isTM(id)) {
    if (tmUnlocked(p, id)) throw Error("That TM is already unlocked.");
    if (quantity !== 1) throw Error("TMs are one-time unlocks. Choose one.");
  }
  const lock = martLock(p, id, policy);
  if (lock) throw Error(`Not on sale yet (${lock}).`);
  if (quantity > martRemaining(p, id, now))
    throw Error("You've reached the limit for this item. Come back later.");
  if (id === "ticket" && p.simulated)
    throw Error("Simulated accounts have unlimited tickets.");
  if (quantity > martPurchaseRoom(p, id))
    throw Error(
      id === "ticket"
        ? `You can hold at most ${ticketCapacity(p)} tickets.`
        : `You can carry at most ${STACK_MAX} of an item.`,
    );
  // Simulated (test) saves shop for free, like their unlimited tickets.
  if (!p.simulated || p.finiteSupplies) spendMoney(p, e.price * quantity);
  if (FIELD[id]) p[FIELD[id]] = ownedCount(p, id) + quantity;
  else p.items[id] = ownedCount(p, id) + quantity;
  // Gen 3: the clerk adds a Premier Ball for every 10 balls of any kind bought at once (29 Repeat Balls give 2).
  let premier = 0;
  if (isBallId(id) && id !== "master" && id !== "premierball") {
    premier = Math.min(Math.floor(quantity / 10), Math.max(0, STACK_MAX - (p.items.premierball || 0) - idleBallReservation(p,"premierball")));
    if (premier) p.items.premierball = (p.items.premierball || 0) + premier;
  }
  if (e.limit) {
    p.mart ??= {};
    const key = periodKey(id, e, now),
      bought = {
        ...(p.mart.bought || {}),
        [key]: (p.mart.bought?.[key] || 0) + quantity,
      };
    // Keep only this period's counts.
    p.mart.bought = Object.fromEntries(
      Object.entries(bought).filter(
        ([k]) => k.endsWith(day(now)) || k.endsWith(week(now)),
      ),
    );
  }
  return { item: id, quantity, cost: e.price * quantity, premier };
}
// Only ordinary Poké Mart consumables are offered as bulk restocks.
export const restockEligible = (id, policy = 0) => typeof id === "string" && Object.hasOwn(MART, id)
  && !excludedFromMart(id, policy) && !isTM(id) && (isBallId(id) || ["medicine", "battle", "berries"].includes(MART[id].section));
export function restockStock(p, id, now = Date.now(), policy = martOrderPolicyOf(p)) {
  if (!restockEligible(id, policy)) return null;
  const owned = ownedCount(p, id), price = p.simulated && !p.finiteSupplies ? 0 : MART[id].price;
  const lock = martLock(p, id, policy);
  const room = lock ? 0 : Math.min(martPurchaseRoom(p, id), martRemaining(p, id, now));
  return { id, owned, price, room, lock, name: martName(id) };
}
export function buyRestock(p, lines, expectedTotal, now = Date.now(), policy = 0) {
  if (p.retiredItemsVersion === 1) policy = MART_ORDER_POLICY;
  if (!Array.isArray(lines) || !lines.length || lines.length > 99)
    throw Error("Choose items to restock.");
  const seen = new Set();
  let total = 0;
  for (const line of lines) {
    if (excludedFromMart(line?.id, policy)) throw Error(migratedReason(line.id));
    const row = restockStock(p, line?.id, now, policy);
    if (!row || seen.has(row.id) || !Number.isSafeInteger(line.quantity) || line.quantity < 1)
      throw Error("Choose valid restock quantities.");
    seen.add(row.id);
    if (line.owned !== row.owned || line.price !== row.price || line.room !== row.room || line.quantity > row.room)
      throw Error("Stock or prices changed. Review the updated restock before confirming.");
    total += line.quantity * row.price;
  }
  if (expectedTotal !== total) throw Error("Prices changed. Review the updated total before confirming.");
  if (total > (p.money || 0)) throw Error("Not enough Pokédollars. Nothing was purchased.");
  // Stage all side effects (including quotas and Premier Ball bonuses) before
  // replacing inventory. A failed line never commits the preceding lines.
  const staged = structuredClone(p);
  for (const line of lines) buyItem(staged, line.id, line.quantity, now, policy);
  for (const field of ["items", "balls", "great", "ultra", "money", "mart"]) {
    if (Object.hasOwn(staged, field)) p[field] = staged[field];
  }
}

// What can be sold: Bag items with a value, and Poké/Great/Ultra Balls. Not tickets, Master Balls or charms.
export const sellable = (id) =>
  sellPrice(id) > 0 && id !== "ticket" && ITEMS[id]?.kind !== "charm";
export function sellItem(p, id, quantity = 1) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > STACK_MAX)
    throw Error(`Choose a quantity between 1 and ${STACK_MAX}.`);
  ensureItems(p);
  if (!sellable(id)) throw Error("That can't be sold.");
  if (ownedCount(p, id) < quantity) throw Error("You don't have that many.");
  if (FIELD[id]) p[FIELD[id]] -= quantity;
  else p.items[id] -= quantity;
  const earned = addMoney(p, sellPrice(id) * quantity);
  return { item: id, quantity, earned };
}

// ── TMs ─────────────────────────────────────────────────────────────────────────────────────────────────
export const TM_MOVES = Object.fromEntries([
  ...TMS.map(([n, move]) => [tmId(n), move]),
  ...GEN12_TMS.map(({ id, move }) => [id, move]),
  ...HMS.map(([n, move]) => [hmId(n), move]),
  [WHIRLPOOL_ID, "whirlpool"],
  ["hm08", "dive"],
  ...SINNOH_HMS.map(({ id, move }) => [id, move]),
]);
// Whether a species can learn a TM's move (Emerald's TM/HM compatibility, "machine" in the learnset data).
export function canLearnTM(species, tm, form) {
  const move = TM_MOVES[tm];
  if (tm === WHIRLPOOL_ID) return canLearnWhirlpool(species);
  // Gen 1 and Gen 2 machines: the species list from that game's own TM compatibility (gen12-machines.json).
  if (GEN12_SPECIES[tm]) return !!move && GEN12_SPECIES[tm].has(speciesData(species)?.id);
  return (
    !!move &&
    !!speciesData(species, form)?.gen3Learnable?.some(
      (l) => l.move === move && l.methods.includes("machine"),
    )
  );
}
// Unlocked machines this Pokémon can be taught right now. The first compatible machine for a move wins.
export function machineMoves(player, pokemon, knownIds, { tmsOnly = false } = {}) {
  const out = new Map();
  for (const item of new Set([...Object.keys(player?.items || {}), ...Object.keys(player?.itemUsage || {})])) {
    const count = ownedCount(player, item);
    const kind = ITEMS[item]?.kind;
    const move = TM_MOVES[item];
    if (tmsOnly && kind !== "tm") continue;
    if (!move || (kind !== "tm" && kind !== "hm") || !(count > 0)) continue;
    if (knownIds.has(move) || out.has(move) || !catalog.moves?.[move]) continue;
    if (!itemAvailable(player, item) || !canLearnTM(pokemon.species, item, pokemon.form)) continue;
    out.set(move, { id: move, item, hm: kind === "hm", count });
  }
  return [...out.values()].sort((a, b) => a.item.localeCompare(b.item));
}

// Account unlocks are immediately selectable; they do not edit any Pokémon's moves.
export const unlockedTMMoves = (player, pokemon) =>
  machineMoves(player, pokemon, new Set(), { tmsOnly: true });

// Legacy teaching endpoint and HM use. TMs are reusable. With four moves, `replace` names the move to forget.
export function teachTM(p, monId, tm, replace = null) {
  ensureItems(p);
  const move = TM_MOVES[tm];
  if (!move || !(ownedCount(p, tm) > 0))
    throw Error(`You don't have that ${tm.startsWith("hm") ? "HM" : "TM"}.`);
  if (!itemAvailable(p, tm)) throw Error("Open that item’s region first.");
  const c = p.party.find((x) => x.id === monId);
  if (!c || idleReserved(p, monId))
    throw Error("Choose an owned Pokémon that is available.");
  if (!canLearnTM(c.species, tm, c.form))
    throw Error(`${c.nickname || c.species} can't learn that move.`);
  c.moveIds ??= ownedMoves(c);
  c.learnedMoveIds ??= [...c.moveIds];
  if (c.moveIds.includes(move))
    throw Error(`${c.nickname || c.species} already knows that move.`);
  if (c.moveIds.length >= 4) {
    const i = c.moveIds.indexOf(replace);
    if (i < 0) throw Error("Choose a move to forget.");
    c.moveIds[i] = move;
  } else c.moveIds.push(move);
  if (!c.learnedMoveIds.includes(move)) c.learnedMoveIds.push(move);
  recordItemUse(p, tm);
  bump(p, "tmsTaught");
  adjustFriendship(c, "learnTMHM");
  return move;
}
// Wild battles can turn up a TM the player can already buy: about 1 in 60 active wins, 1 in 90 idle ones.
export const TM_FIND_ODDS = { active: 60, idle: 90 };
export function findTM(p, rand, idle = false) {
  if (rand(idle ? TM_FIND_ODDS.idle : TM_FIND_ODDS.active) !== 0) return null;
  const open = [...TMS.map(([n]) => tmId(n)), ...GEN12_TMS.map((t) => t.id)].filter(
    (id) => !martLock(p, id) && !tmUnlocked(p, id) && !p.huntRewardBank?.items?.[id],
  );
  if (!open.length) return null;
  const id = open[rand(open.length)];
  p.items ??= {};
  p.items[id] = 1;
  return id;
}
export { priceOf, sellPrice };
