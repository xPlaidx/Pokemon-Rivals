// Trainer ID cosmetics bought with Pokédollars. Purely visual: card styles, card backgrounds (the Emerald battle
// backdrops) and Poké Ball seals (up to three stuck on the card).
import { spendMoney } from "./money.js";
import { MAX_PINS, PIN_IDS, earnedPinIds } from "./trainer-pins.js";

export const MAX_SEALS = 3;
export const COSMETICS = {
  styles: [
    { id: "classic", name: "Classic", price: 0 },
    { id: "crimson", name: "Crimson", price: 6000 },
    { id: "ocean", name: "Ocean", price: 6000 },
    { id: "forest", name: "Forest", price: 6000 },
    { id: "sunset", name: "Sunset", price: 9000 },
    { id: "silver", name: "Silver", price: 15000 },
    { id: "gold", name: "Gold", price: 30000 },
  ],
  backgrounds: [
    { id: "none", name: "Plain", price: 0 },
    { id: "tall-grass", name: "Tall grass", price: 4000 },
    { id: "building", name: "Indoors", price: 4000 },
    { id: "cave", name: "Cave", price: 4000 },
    { id: "rock", name: "Mountain", price: 4000 },
    { id: "sand", name: "Desert", price: 4000 },
    { id: "water", name: "Open water", price: 5000 },
    { id: "underwater", name: "Underwater", price: 6000 },
  ],
  // `ball` is the Bag item whose picture is used.
  seals: [
    { id: "basic", name: "Poké Ball", price: 2000 },
    { id: "great", name: "Great Ball", price: 3000 },
    { id: "ultra", name: "Ultra Ball", price: 4000 },
    { id: "premierball", name: "Premier Ball", price: 4000 },
    { id: "netball", name: "Net Ball", price: 5000 },
    { id: "diveball", name: "Dive Ball", price: 5000 },
    { id: "nestball", name: "Nest Ball", price: 5000 },
    { id: "repeatball", name: "Repeat Ball", price: 5000 },
    { id: "timerball", name: "Timer Ball", price: 5000 },
    { id: "luxuryball", name: "Luxury Ball", price: 6000 },
    { id: "safariball", name: "Safari Ball", price: 8000 },
    { id: "master", name: "Master Ball", price: 40000 },
  ],
};
const KINDS = Object.keys(COSMETICS);
const find = (kind, id) => COSMETICS[kind]?.find((c) => c.id === id);
const FREE = { styles: "classic", backgrounds: "none" };

export function ensureCosmetics(p) {
  const c = (p.cosmetics ||= {});
  c.owned ||= {};
  for (const kind of KINDS) {
    const list = (c.owned[kind] = Array.isArray(c.owned[kind]) ? c.owned[kind] : []);
    if (FREE[kind] && !list.includes(FREE[kind])) list.unshift(FREE[kind]);
  }
  c.equipped ||= {};
  c.equipped.style = c.owned.styles.includes(c.equipped.style) ? c.equipped.style : "classic";
  c.equipped.background = c.owned.backgrounds.includes(c.equipped.background) ? c.equipped.background : "none";
  // Pins are achievements, so only earned ones stay on the card.
  const earned = new Set(p.simulated ? PIN_IDS : earnedPinIds(p));
  c.equipped.pins = (Array.isArray(c.equipped.pins) ? c.equipped.pins : []).filter((id, i, all) => earned.has(id) && all.indexOf(id) === i).slice(0, MAX_PINS);
  c.equipped.seals = (Array.isArray(c.equipped.seals) ? c.equipped.seals : []).filter((id, i, all) => c.owned.seals.includes(id) && all.indexOf(id) === i).slice(0, MAX_SEALS);
  return c;
}
// What is on the card now, for drawing it.
export const equippedCosmetics = (p) => ensureCosmetics({ ...p, cosmetics: structuredClone(p?.cosmetics || {}) }).equipped;

export function buyCosmetic(p, kind, id) {
  const item = find(kind, id);
  if (!item) throw Error("That is not for sale.");
  const c = ensureCosmetics(p);
  if (c.owned[kind].includes(id)) throw Error("You already own that.");
  if (!p.simulated || p.finiteSupplies) spendMoney(p, item.price);
  c.owned[kind].push(id);
  // A new style or background goes on at once; a seal is added if there is room.
  if (kind === "styles") c.equipped.style = id;
  else if (kind === "backgrounds") c.equipped.background = id;
  else if (c.equipped.seals.length < MAX_SEALS) c.equipped.seals.push(id);
  return item;
}
// Styles and backgrounds take one id; seals take the whole list you want shown (up to three).
export function equipCosmetic(p, kind, value) {
  const c = ensureCosmetics(p);
  if (kind === "pins") {
    if (!Array.isArray(value) || value.length > MAX_PINS || new Set(value).size !== value.length) throw Error(`Choose up to ${MAX_PINS} different pins.`);
    const earned = new Set(p.simulated ? PIN_IDS : earnedPinIds(p));
    if (!value.every((id) => earned.has(id))) throw Error("You have not earned that pin yet.");
    c.equipped.pins = [...value];
    return;
  }
  if (!KINDS.includes(kind)) throw Error("Choose a style, background or seals.");
  if (kind === "seals") {
    if (!Array.isArray(value) || value.length > MAX_SEALS || new Set(value).size !== value.length) throw Error(`Choose up to ${MAX_SEALS} different seals.`);
    if (!value.every((id) => c.owned.seals.includes(id))) throw Error("You do not own that seal.");
    c.equipped.seals = [...value];
    return;
  }
  if (!c.owned[kind].includes(value)) throw Error("You do not own that.");
  if (kind === "styles") c.equipped.style = value;
  else c.equipped.background = value;
}
