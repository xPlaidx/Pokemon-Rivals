import { randomGender } from "./pokemon-identity.js";
import { refillItems } from "./items.js";
import { EV_STAT_MAX, EV_TOTAL_MAX } from "./ev-limits.js";
import { speciesData } from "./game-data.js";
import { hasForms, formOf, randomForm, formSpecies, syncHeldForm, BATTLE_ONLY } from "./forms.js";
export const STAT_KEYS = ["hp", "atk", "def", "spa", "spd", "spe"];
export const NATURES = [
  "Hardy",
  "Lonely",
  "Brave",
  "Adamant",
  "Naughty",
  "Bold",
  "Docile",
  "Relaxed",
  "Impish",
  "Lax",
  "Timid",
  "Hasty",
  "Serious",
  "Jolly",
  "Naive",
  "Modest",
  "Mild",
  "Quiet",
  "Bashful",
  "Rash",
  "Calm",
  "Gentle",
  "Sassy",
  "Careful",
  "Quirky",
];
export function randomTraits(species, randomInt) {
  const data = speciesData(species);
  if (!data) throw Error("Unknown Pokémon.");
  const abilitySlot = randomInt(data.abilities.length);
  return {
    // Unown's letter and Shellos' sea are rolled for good (an encounter then sets the sea from its place); the other forms
    // start as the base form. Species without forms have none.
    ...(hasForms(data.name) ? { form: randomForm(data.name, randomInt) } : {}),
    ...(data.id === "wurmple"
      ? { personality: randomInt(0x100000000) >>> 0 }
      : {}),
    gender: randomGender(species, randomInt),
    ivs: Object.fromEntries(STAT_KEYS.map((k) => [k, randomInt(32)])),
    evs: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
    nature: NATURES[randomInt(NATURES.length)],
    abilitySlot,
    ability: data.abilities[abilitySlot],
  };
}
export function abilityFor(c, dex) {
  const legal = Object.values(dex.species.get(formSpecies(c.species, c.form)).abilities);
  return legal.includes(c.ability)
    ? c.ability
    : legal[c.abilitySlot ?? 0] || legal[0];
}
// Gen 4's power items: 4 extra EVs in their stat from every defeat (the engine halves the holder's Speed).
export const POWER_ITEM_STATS = { powerweight: "hp", powerbracer: "atk", powerbelt: "def", powerlens: "spa", powerband: "spd", poweranklet: "spe" };
export function awardEVs(p, species, ids) {
  const yieldEV = speciesData(species)?.evYield;
  if (!yieldEV) return;
  for (const c of p.party.filter((c) => ids.includes(c.id))) {
    c.evs = Object.fromEntries(STAT_KEYS.map((k) => [k, c.evs?.[k] ?? 0]));
    let remaining = Math.max(
      0,
      EV_TOTAL_MAX - Object.values(c.evs).reduce((a, b) => a + b, 0),
    );
    // Pokérus (now or ever) doubles the EVs gained, as in Emerald.
    const mult = (c.pokerus ? 2 : 1) * (c.heldItem === "machobrace" ? 2 : 1);
    for (const k of STAT_KEYS) {
      const bonus = POWER_ITEM_STATS[c.heldItem] === k ? 4 : 0;
      const amount = Math.max(
        0,
        Math.min(((yieldEV[k] ?? 0) + bonus) * mult, EV_STAT_MAX - c.evs[k], remaining),
      );
      c.evs[k] += amount;
      remaining -= amount;
    }
  }
}
export function rememberParticipant(entry) {
  // Every Pokémon on the field takes part (two in a double battle).
  for (const mon of entry?.battle.p1.active || []) {
    const id = mon?.set.rivalsId;
    if (!id) continue;
    entry.participants ??= [];
    if (!entry.participants.includes(id)) entry.participants.push(id);
  }
}
export function ensureTraits(c, randomInt) {
  // Save once, including for older Pokémon. Wurmple never rerolls its branch.
  if (speciesData(c.species)?.id === "wurmple")
    c.personality ??= randomInt(0x100000000) >>> 0;
  c.gender ??= randomGender(c.species, randomInt);
  // Pokémon saved before forms existed take the base form (Unown's A, Shellos' West Sea); a form they already have is kept
  // (an invalid one is repaired). Giratina and Arceus follow what they hold, and Cherrim's Sunshine is never kept.
  if (hasForms(c.species)) {
    c.form = BATTLE_ONLY[c.species] ? 0 : formOf(c.species, c.form);
    syncHeldForm(c);
  }
  if (c.ivs && c.nature && c.ability !== undefined) return;
  const rolled = randomTraits(c.species, randomInt);
  c.ivs ??= rolled.ivs;
  c.evs ??= rolled.evs;
  c.nature ??= rolled.nature;
  if (c.ability === undefined) {
    c.abilitySlot ??= rolled.abilitySlot;
    c.ability =
      speciesData(c.species, c.form).abilities[c.abilitySlot] || rolled.ability;
  }
}
export function refillSimulated(p) {
  refillItems(p);
  if (p.simulated) {
    p.tickets = 999999;
    if (!p.finiteSupplies) {
      p.balls = Math.max(0, 50 - (p.idleExpedition?.balls || 0));
      p.great = Math.max(0, 50 - (p.idleExpedition?.great || 0));
      p.candies = 50;
      p.finiteSupplies = true;
    }
    p.research = 999999;
    p.money = 999999; // shown as ∞, like research points
  }
  return p;
}
