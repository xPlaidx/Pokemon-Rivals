// Daily Pokémart offers. The same Central midnight boundary governs shop stock
// and purchases. Offer IDs are slot IDs: opening a new region midday can upgrade
// the ball selection, but doesn't grant a second purchase for that slot.
import { gameDay, nextReset } from "./reset-clock.js";
import { SPECIAL_ORDER_PERMIT, projectReady } from "./items.js";
import { itemAvailable } from "./region-content.js";
import { MART, martLock, martMovedToOrders, martName, martPurchaseRoom } from "./mart.js";
import { recordItemUse } from "./item-usage.js";

export const SPECIAL_ORDERS_VERSION = 2;
const DAY_MS = 24 * 60 * 60 * 1000;
const pack = (items, quantity, tickets, normalStock = false) => Object.freeze({
  items: Object.freeze(Array.isArray(items) ? items : [items]),
  quantity, tickets, normalStock,
});
// Preserve every limited item's original progression requirements. The
// old Pokédollar quotas only remain for versions predating this shop policy.
const migratedPrice = { luckyegg: 5, choiceband: 5, sacredash: 5, destinyknot: 5 };
const MIGRATED_RARE = Object.keys(MART).filter(martMovedToOrders)
  .map(id => pack(id, MART[id].limit, migratedPrice[id] || 4, true));
const LEGACY_SPECIAL_ORDER_CATALOG = Object.freeze({
  common: Object.freeze([
    pack("torkoalcoal", 2, 1),
    pack("superrepel", 5, 1),
    pack("fullheal", 5, 1),
    pack("maxpotion", 2, 1),
    pack("revive", 3, 1),
    pack("sitrusberry", 4, 1),
    pack("leppaberry", 4, 1),
    pack("kelpsyberry", 5, 1),
    pack("pomegberry", 5, 1),
    pack("qualotberry", 5, 1),
    pack("hondewberry", 5, 1),
    pack("grepaberry", 5, 1),
    pack("tamatoberry", 5, 1),
    pack("escaperope", 5, 1),
    pack("hyperpotion", 4, 1, true),
    pack("paralyzeheal", 6, 1, true),
  ]),
  uncommon: Object.freeze([
    pack(["duskball", "timerball"], 3, 2),
    pack(["quickball", "netball"], 3, 2),
    pack("repeatball", 3, 2),
    pack("nestball", 4, 2),
    pack("diveball", 4, 2),
    pack("netball", 4, 2),
    pack("timerball", 4, 2),
    pack("fullrestore", 3, 3),
    pack(["maxether", "fullrestore"], 2, 2, true),
    pack("lumberry", 5, 2),
    pack(["maxrevive", "fullrestore"], 2, 3, true),
    pack(["elixir", "fullrestore"], 2, 3, true),
    pack("maxrepel", 6, 2, true),
    pack("shellbell", 1, 3, true),
  ]),
  rare: Object.freeze([
    pack("rarecandy", 4, 4),
    pack("ganlonberry", 4, 4),
    pack(["loveball", "luxuryball"], 6, 5),
    pack(["heavyball", "luxuryball"], 6, 5),
    pack("ppmax", 1, 5, true),
    pack("liechiberry", 4, 4),
    pack("petayaberry", 4, 4),
    ...MIGRATED_RARE,
  ]),
});
// A ticket represents an expedition opportunity, not a small Pokédollar coupon.
export const SPECIAL_ORDER_CATALOG = Object.freeze({
  common: Object.freeze([
    pack("torkoalcoal", 3, 1),
    pack("superrepel", 10, 1),
    pack("fullheal", 6, 1),
    pack("maxpotion", 3, 1),
    pack("revive", 4, 1),
    pack("sitrusberry", 6, 1),
    pack("leppaberry", 6, 1),
    pack("escaperope", 10, 1),
    pack("hyperpotion", 5, 1, true),
    pack("paralyzeheal", 15, 1, true),
    pack("shellbell", 1, 1, true),
    pack("centervoucher", 2, 1, true),
  ]),
  uncommon: Object.freeze([
    // All specialty-ball offers use the same worthwhile bulk quantity and cost.
    ...["duskball", "quickball", "repeatball", "nestball", "diveball", "netball", "timerball", "loveball", "heavyball", "luxuryball"].map(id => pack(id, 50, 2)),
    ...["kelpsyberry", "pomegberry", "qualotberry", "hondewberry", "grepaberry", "tamatoberry"].map(id => pack(id, 5, 2)),
    pack("fullrestore", 5, 2),
    pack("maxether", 5, 2, true),
    pack("lumberry", 6, 2),
    pack("maxrevive", 3, 2, true),
    pack("elixir", 4, 2, true),
    pack("maxrepel", 12, 2, true),
    pack("amuletcoin", 1, 2, true),
  ]),
  rare: Object.freeze([
    pack("rarecandy", 6, 4),
    pack("ganlonberry", 6, 4),
    pack("ppmax", 2, 4, true),
    pack("liechiberry", 6, 4),
    pack("petayaberry", 6, 4),
    pack("luckyegg", 1, 4, true),
    pack("leftovers", 1, 4, true),
    pack("choiceband", 1, 4, true),
    pack("maxelixir", 3, 4, true),
    pack("sacredash", 1, 4, true),
    pack("destinyknot", 1, 4, true),
  ]),
});
const mod = (n, size) => ((n % size) + size) % size;
// The date seeds fresh weighted draws, not a repeating calendar. Reopening
// the app, changing devices, or placing an order doesn't reroll the day.
function dailyRandom(day) {
  let state = (Date.parse(day + "T00:00:00Z") / DAY_MS) ^ 0x891fc563;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
function offerFor(p, id, rarity, index, seen, catalogs) {
  const catalog = catalogs[rarity];
  // If a region or a separate project still gates the usual stock, show an
  // eligible fallback. Scanning the tier also keeps a day's items distinct.
  for (let offset = 0; offset < catalog.length; offset++) {
    const pack = catalog[mod(index + offset, catalog.length)];
    const item = pack.items.find(item => !seen.has(item) && itemAvailable(p, item) &&
      (!pack.normalStock || item !== pack.items[0] || !martLock(p, item, 0)));
    if (!item) continue;
    seen.add(item);
    return { id, rarity, item, quantity: pack.quantity, tickets: pack.tickets };
  }
  throw Error("Special Orders has no eligible bundle for this slot.");
}
const title = (id, quantity) => `${quantity} × ${martName(id)}`;
const claimIds = (p, day) =>
  p.specialOrders?.day === day && Array.isArray(p.specialOrders?.claimed)
    ? p.specialOrders.claimed : [];

export function specialOrdersView(p, now = Date.now(), catalogVersion = SPECIAL_ORDERS_VERSION) {
  const catalogs = catalogVersion === 1 ? LEGACY_SPECIAL_ORDER_CATALOG : SPECIAL_ORDER_CATALOG;
  if (!projectReady(p, SPECIAL_ORDER_PERMIT)) return null;
  const day = gameDay(now);
  const next = dailyRandom(day);
  const seen = new Set();
  let rareDrawn = false;
  const rotation = ["supply", "bonus", "special"].map(id => {
    // Weights 58/35/7 per slot; after one Rare, sample only Common/Uncommon.
    const rolled = next() * (rareDrawn ? 93 : 100);
    const rarity = rolled < 58 ? "common" : rolled < 93 ? "uncommon" : "rare";
    rareDrawn ||= rarity === "rare";
    const index = Math.floor(next() * catalogs[rarity].length);
    return offerFor(p, id, rarity, index, seen, catalogs);
  });
  const claimed = claimIds(p, day);
  return {
    day,
    catalogVersion,
    resetsAt: nextReset(now),
    offers: rotation.map(offer => {
      const remaining = Number(!claimed.includes(offer.id));
      const deliveryQuantity = Math.min(offer.quantity, martPurchaseRoom(p, offer.item));
      const reason = !remaining ? "Ordered today"
        : (p.tickets || 0) < offer.tickets ? `Need ${offer.tickets} ticket${offer.tickets === 1 ? "" : "s"}`
        : null;
      return { ...offer, name: title(offer.item, offer.quantity), deliveryQuantity, remaining, reason };
    }),
  };
}

export function buySpecialOrder(p, body, now = Date.now()) {
  const { id, day, item, catalogVersion, tickets, quantity } = body || {};
  // Main and the current desktop client still send the original three-field
  // quote. Honor exactly the old catalog during Beta, sharing daily slot claims.
  const version = catalogVersion === undefined ? 1 : catalogVersion;
  if (version !== 1 && version !== SPECIAL_ORDERS_VERSION) throw Error("Special Orders pricing has changed. Update Rivals and review today’s offers.");
  const view = specialOrdersView(p, now, version);
  if (!view) throw Error("Finish the Special Order Permit at Oak’s Lab.");
  if (day !== view.day) throw Error("Special Orders have rotated. Review today’s offers.");
  const offer = view.offers.find(x => x.id === id && x.item === item);
  if (!offer || ((catalogVersion !== undefined || tickets !== undefined || quantity !== undefined) && (tickets !== offer.tickets || quantity !== offer.quantity))) throw Error("This offer changed. Review the current Special Orders.");
  if (offer.reason) throw Error(offer.reason + ".");
  // Validate every condition above before spending; persist only one day of claims.
  p.items ??= {};
  p.tickets -= offer.tickets;
  p.items[offer.item] = (p.items[offer.item] || 0) + offer.deliveryQuantity;
  p.specialOrders = { day, claimed: [...claimIds(p, day), id] };
  recordItemUse(p, "ticket", offer.tickets);
  return { id: offer.item, quantity: offer.deliveryQuantity };
}
