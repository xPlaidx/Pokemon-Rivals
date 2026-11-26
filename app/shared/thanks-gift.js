// One-time "Thanks for playing!" gifts. Every account receives each gift once, the first time it is loaded after the
// update that adds it (accounts created afterwards are exempt, see skipThanksGifts) (server accounts when the server loads the save, Guest saves when the app opens). The app then
// shows the gift in a popup; `seen` records that the player has dismissed it, so it never shows twice.
import { EV_BERRIES } from "./ev-berries.js";
import { ensureItems } from "./items.js";
import { STACK_MAX } from "./stack.js";
import { addEgg, ensureEggState, specialEggSpecies, rewardEggSpecies } from "./eggs.js";
import { addMoney } from "./money.js";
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
    text: "Free Battle Tower runs, on the house. Each run after the free one of the day costs 1 ticket, so here are 6.",
    items: {},
    tickets: 6,
    research: 0,
  },
  {
    id: "thanksgiving-2026",
    theme: "thanksgiving",
    title: "Happy Thanksgiving!",
    text: "Thankful for you Bros",
    items: {},
    tickets: 3,
    research: 0,
    money: 20000,
    master: 1,
    // Both hatch after a minute in an incubator. The Legendary Egg is always shiny (like the Grand Champion's eggs, it
    // does not say so until it hatches).
    eggs: [
      { kind: "special", needMs: 60_000 },
      { kind: "legendary", needMs: 60_000, shiny: true },
    ],
  },
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function giveEgg(p, { kind, needMs, shiny }, now) {
  let egg;
  if (kind === "special") {
    // A family only a Special Egg offers; once the player has them all, any Rare family.
    const missing = specialEggSpecies(p);
    egg = addEgg(p, { species: pick(missing.length ? missing : rewardEggSpecies(p, "rare")), exactSpecies: true, tier: "rare", source: "special", now });
    egg.special = true;
    // Counted as a Special Egg, so the ordinary "You received an egg" notice is only about the other one.
    const state = ensureEggState(p);
    state.specialReceivedCount = (state.specialReceivedCount || 0) + 1;
  } else egg = addEgg(p, { tier: kind, source: "reward", now });
  egg.needMs = needMs;
  if (shiny) egg.guaranteedShiny = true;
}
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
    if (g.money) addMoney(p, g.money);
    if (g.master) p.master = (p.master || 0) + g.master;
    for (const egg of g.eggs || []) giveEgg(p, egg, now);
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
