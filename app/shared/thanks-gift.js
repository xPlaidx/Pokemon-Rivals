// One-time "Thanks for playing!" gifts. Every account receives each gift once, the first time it is loaded after the
// update that adds it (accounts created afterwards are exempt, see skipThanksGifts) (server accounts when the server loads the save, Guest saves when the app opens). The app then
// shows the gift in a popup; `seen` records that the player has dismissed it, so it never shows twice.
import { EV_BERRIES } from "./ev-berries.js";
import { ensureItems } from "./items.js";
import { STACK_MAX } from "./stack.js";
export const THANKS_GIFTS = [
  {
    id: "thanks-2026-11",
    title: "Thanks for playing!",
    text: "Thank you for playing Pokémon Rivals. Here is a little something for your next adventure.",
    items: Object.fromEntries(Object.keys(EV_BERRIES).map((id) => [id, 2])),
    tickets: 5, // may take you above your ticket capacity; the daily refill never removes them
    research: 1000,
  },
  {
    id: "tower-passes-2026-11",
    title: "For that whiny bitch Scott",
    text: "Three free Battle Tower runs, on the house. Each run after the free one of the day costs 2 tickets, so here are 6.",
    items: {},
    tickets: 6,
    research: 0,
  },
];
// Gives every gift this save has not had yet. Returns true when something was given (the save needs writing).
export function grantThanksGifts(p, now = Date.now()) {
  if (!p || p.simulated) return false; // test accounts have unlimited everything
  let given = false;
  for (const g of THANKS_GIFTS) {
    if (p.thanksGifts?.[g.id]) continue;
    ensureItems(p);
    for (const [id, n] of Object.entries(g.items)) p.items[id] = Math.min(STACK_MAX, (p.items[id] || 0) + n);
    p.tickets = (p.tickets || 0) + g.tickets;
    p.research = (p.research || 0) + g.research;
    p.thanksGifts = { ...(p.thanksGifts || {}), [g.id]: { at: now, seen: false } };
    given = true;
  }
  return given;
}
// The first gift received but not yet shown, or null.
export const pendingThanks = (p) => THANKS_GIFTS.find((g) => p?.thanksGifts?.[g.id] && !p.thanksGifts[g.id].seen) || null;
// Brand-new trainers have nothing to be thanked for yet: the gifts that exist today are recorded as already handled.
export function skipThanksGifts(p, now = Date.now()) {
  p.thanksGifts = Object.fromEntries(THANKS_GIFTS.map((g) => [g.id, { at: now, seen: true, skipped: true }]));
  return p;
}
export function markThanksSeen(p, id) {
  if (!THANKS_GIFTS.some((g) => g.id === id) || !p.thanksGifts?.[id]) throw Error("Unknown gift.");
  p.thanksGifts[id].seen = true;
}
