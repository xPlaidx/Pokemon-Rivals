import { idleAwayIds } from "./idle-sessions.js";
// Abilities that work outside battle, from the Pokémon leading the party (or the one on an idle expedition), as in Gen 3-4:
//  Synchronize        50%: the wild Pokémon has the lead's Nature.
//  Static / Magnet Pull  50%: the wild Pokémon is Electric / Steel, when the area has any.
//  Cute Charm         2 in 3: the wild Pokémon is the opposite gender of the lead (species with both genders only).
//  Compound Eyes      wild held items show up more often (common 50% to 60%, rare 5% to 20%).
//  Intimidate / Keen Eye  50%: wild Pokémon 5 or more levels below the lead are passed over when anything else lives there.
//  Pressure / Hustle / Vital Spirit  50%: the area's highest-level wild Pokémon are chosen.
//  Pickup / Honey Gather  after a won wild battle: 10% / 5% chance to find an item (see findFieldItem).
import { speciesData } from "./game-data.js";
import { genderInfo } from "./pokemon-identity.js";

export const FIELD_ABILITIES = Object.freeze({
  synchronize: { chance: 50 },
  static: { type: "Electric", chance: 50 },
  magnetpull: { type: "Steel", chance: 50 },
  cutecharm: { chance: 67 },
  compoundeyes: {},
  intimidate: { chance: 50 },
  keeneye: { chance: 50 },
  pressure: { chance: 50 },
  hustle: { chance: 50 },
  vitalspirit: { chance: 50 },
  pickup: { chance: 10 },
  honeygather: { chance: 5 },
});
export const LOW_LEVEL_GAP = 5;
export const abilityKey = (name) => String(name || "").toLowerCase().replace(/[^a-z]/g, "");
export function abilityOf(mon) {
  if (!mon) return "";
  if (mon.ability) return abilityKey(mon.ability);
  return abilityKey(speciesData(mon.species)?.abilities?.[mon.abilitySlot ?? 0]);
}
// The Pokémon leading the party: the first of the chosen team that is home.
export function leadMon(p) {
  const away = idleAwayIds(p); // as awayIds in condition.js, which cannot be imported here (import cycle)
  for (const id of p?.teamIds || []) {
    if (away.has(id)) continue;
    const c = p.party?.find((m) => m.id === id);
    if (c) return c;
  }
  return null;
}
// What the encounter roll needs to know about the lead. `mon` defaults to the party lead.
export function fieldContext(p, mon = leadMon(p)) {
  const key = abilityOf(mon);
  if (!FIELD_ABILITIES[key]) return null;
  return { ability: key, level: mon.level, nature: mon.nature, gender: mon.gender };
}
const typesOf = (species) => speciesData(species)?.types || [];
// Narrows the slots of an area's tables before one is drawn. `randomInt` is only used when the ability applies.
export function filterSlots(tables, ctx, randomInt) {
  if (!ctx) return tables;
  const rule = FIELD_ABILITIES[ctx.ability];
  const narrow = (keep) => {
    const next = tables.map((t) => ({ ...t, slots: t.slots.filter(keep) })).filter((t) => t.slots.length);
    return next.length ? next : tables;
  };
  if (rule.type) {
    if (!tables.some((t) => t.slots.some((s) => typesOf(s.species).includes(rule.type)))) return tables;
    return randomInt(100) < rule.chance ? narrow((s) => typesOf(s.species).includes(rule.type)) : tables;
  }
  if (ctx.ability === "intimidate" || ctx.ability === "keeneye") {
    if (!(ctx.level > 0) || randomInt(100) >= rule.chance) return tables;
    return narrow((s) => s.maxLevel > ctx.level - LOW_LEVEL_GAP);
  }
  if (["pressure", "hustle", "vitalspirit"].includes(ctx.ability)) {
    if (randomInt(100) >= rule.chance) return tables;
    const top = Math.max(...tables.flatMap((t) => t.slots.map((s) => s.maxLevel)));
    return narrow((s) => s.maxLevel === top);
  }
  return tables;
}
// Synchronize and Cute Charm change the wild Pokémon itself.
export function applyFieldTraits(mon, ctx, randomInt) {
  if (!mon || !ctx) return mon;
  if (ctx.ability === "synchronize" && ctx.nature && randomInt(100) < FIELD_ABILITIES.synchronize.chance) mon.nature = ctx.nature;
  if (ctx.ability === "cutecharm" && (ctx.gender === "M" || ctx.gender === "F")) {
    const { female, male } = genderInfo(mon.species);
    if (female > 0 && male > 0 && randomInt(100) < FIELD_ABILITIES.cutecharm.chance) mon.gender = ctx.gender === "M" ? "F" : "M";
  }
  return mon;
}
export const heldBoost = (ctx) => ctx?.ability === "compoundeyes";
