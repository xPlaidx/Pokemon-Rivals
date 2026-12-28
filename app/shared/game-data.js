import catalog from "./data/gen3.json" with { type: "json" };
import enhancements from "./data/gen3-enhancements.json" with { type: "json" };
import johtoSpecies from "./data/gen3-johto.json" with { type: "json" };
import hoennSpecies from "./data/gen3-hoenn.json" with { type: "json" };
import gen4Moves from "./data/gen4-moves.json" with { type: "json" };
import gen4Updates from "./data/gen4-updates.json" with { type: "json" };
import gen4Species from "./data/gen4-species.json" with { type: "json" };
import gen4Forms from "./data/gen4-forms.json" with { type: "json" };
import gen4Tutors from "./data/gen4-tutors.json" with { type: "json" };
import { formTypes } from "./forms.js";
import gen4Supplement from "./data/gen4-learnset-supplement.json" with { type: "json" };
// Kanto's own Gen II evolutions and babies are part of the game for everyone (the Johto plan: enhancements to Kanto are fine before Johto).
Object.assign(catalog.pokemon, enhancements.pokemon);
Object.assign(catalog.abilities, enhancements.abilities);
// Johto's own species are in the catalog for everyone, but nothing offers them until Johto is open (shared/johto-species.js).
Object.assign(catalog.pokemon, johtoSpecies.pokemon);
Object.assign(catalog.abilities, johtoSpecies.abilities);
// Hoenn follows Johto: loaded for lookups, offered only once the player's region opens.
Object.assign(catalog.pokemon, hoennSpecies.pokemon);
Object.assign(catalog.abilities, hoennSpecies.abilities);
// Gen 4 (Platinum) rules apply to everyone: move numbers and categories, the new moves, learnsets and abilities.
// New evolutions are not applied here: they unlock with Sinnoh.
for (const [id, m] of Object.entries(gen4Moves.moves)) {
  const old = catalog.moves[id];
  catalog.moves[id] = {
    ...(old || { id, effect: m.effect, target: m.target, flags: m.flags }),
    name: old?.name || m.name,
    type: m.type,
    category: m.category,
    power: m.power,
    cartridgePower: m.power,
    accuracy: m.accuracy,
    pp: m.pp,
    priority: m.priority,
    secondaryEffectChance: m.secondaryEffectChance,
  };
}
const abilityKey = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
for (const record of Object.values(catalog.pokemon)) {
  const platinum = gen4Updates.pokemon[record.id];
  if (!platinum || record.gen3LevelUp) continue;
  // Kept so Pokémon owned before the change keep the moves they had (shared/gen4-migration.js).
  record.gen3LevelUp = record.levelUp;
  const learnable = new Map(platinum.gen3Learnable.map((e) => [e.move, e]));
  // Machines the game already offers (Flash, Dive and others Platinum has no machine for) stay usable.
  for (const e of record.gen3Learnable || [])
    if (e.methods.includes("machine") && !learnable.get(e.move)?.methods.includes("machine"))
      learnable.set(e.move, { move: e.move, methods: [...(learnable.get(e.move)?.methods || []), "machine"] });
  record.levelUp = platinum.levelUp;
  record.gen3Learnable = [...learnable.values()];
  record.abilities = platinum.abilities;
  // Platinum changed a few species' EV yields and base experience.
  record.evYield = platinum.evYield;
  record.baseExperience = platinum.baseExperience;
  for (const name of platinum.abilities) catalog.abilities[abilityKey(name)] ??= { id: abilityKey(name), name };
}
// Gen 4's own species, and the new evolutions it gives older ones. Both are marked as Sinnoh's: loaded for
// lookups, offered and evolved into only once a player has opened Sinnoh.
const gen4Names = new Set(Object.values(gen4Species.pokemon).map((s) => s.name));
const sinnoh = (e) => ({ ...e, region: "sinnoh" });
for (const record of Object.values(catalog.pokemon)) {
  const added = (gen4Updates.pokemon[record.id]?.evolutions || []).filter((e) => gen4Names.has(e.target))
    .map((e) => e.target === "Lickilicky" ? { ...e } : sinnoh(e));
  if (added.length) record.evolutions = [...added, ...(record.evolutions || [])];
}
for (const [id, record] of Object.entries(gen4Species.pokemon))
  catalog.pokemon[id] = { ...record, evolutions: record.evolutions.map(sinnoh) };
for (const record of Object.values(gen4Species.pokemon))
  for (const name of record.abilities) catalog.abilities[abilityKey(name)] ??= { id: abilityKey(name), name };
// Preserve the Platinum encounter and automatic level-up sequence. The
// combined Gen IV level table is used by Move Learner, Dex and build imports.
function mergeGen4Learnset(record, addition) {
  if (!addition) return record;
  const learnable = new Map((record.gen3Learnable || []).map(e => [e.move, new Set(e.methods)]));
  function include(move, method) {
    if (!Object.hasOwn(catalog.moves, move)) throw Error(`Unknown Gen IV move: ${move}`);
    if (!learnable.has(move)) learnable.set(move, new Set());
    learnable.get(move).add(method);
  }
  for (const method of ["egg","machine","tutor"])
    for (const move of addition[method] || []) include(move, method);
  const naturalLevelUp = record.naturalLevelUp || record.levelUp;
  const levels = [...record.levelUp];
  for (const [move, level] of Object.entries(addition.level || {})) {
    include(move, "level");
    if (!levels.some(row => row.move === move && row.level <= level)) levels.push({ move, level });
  }
  const merged = {
    ...record,
    levelUp: addition.level ? levels.sort((a,b) => a.level - b.level) : record.levelUp,
    gen3Learnable: [...learnable].map(([move,methods]) => ({ move, methods:[...methods] })),
  };
  // Internal only; the owned/reference payload already carries the effective
  // learner table and must not duplicate every species' natural levels.
  if (addition.level && Object.keys(addition.level).length)
    Object.defineProperty(merged, "naturalLevelUp", { value:naturalLevelUp });
  return merged;
}
for (const [id, addition] of Object.entries(gen4Supplement.species))
  catalog.pokemon[id] = mergeGen4Learnset(catalog.pokemon[id], addition);
export { catalog };
// How a species name reads on screen: "Nidoran-M" becomes "Nidoran♂" (or plain "Nidoran" next to a gender icon).
export const speciesLabel = (name, plain = false) =>
  typeof name === "string"
    ? name.replace(/-([MF])$/, (_, g) => (plain ? "" : g === "M" ? "♂" : "♀"))
    : name;
const lookup = (name) => {
  const id = name
    .toLowerCase()
    .replace("♀", "f")
    .replace("♂", "m")
    .replace(/[^a-z0-9]/g, "");
  return (
    catalog.pokemon[id] ||
    (["castformsunny", "castformrainy", "castformsnowy"].includes(id)
      ? catalog.pokemon.castform
      : undefined)
  );
};
// A form's own data (stats, types, abilities, learnsets) laid over its species, built once per form.
const formViews = new Map();
function formView(base, form) {
  const key = `${base.id}:${form}`;
  if (!formViews.has(key)) {
    const own = gen4Forms.forms[base.id]?.[form];
    const types = formTypes(base.name, form);
    // Explicit forms have independent cartridge tables; never copy moves from
    // another cloak or permanently grant Rotom's appliance move.
    const record = own ? mergeGen4Learnset({ ...base, ...own }, gen4Supplement.forms[base.id]?.[form])
      : base;
    if (types) {
      const typed = { ...record, types };
      if (record.naturalLevelUp) Object.defineProperty(typed, "naturalLevelUp", {value:record.naturalLevelUp});
      formViews.set(key, typed);
    } else formViews.set(key, record);
  }
  return formViews.get(key);
}
// `form` (a Pokémon record's own, see shared/forms.js) picks the data of its alternate form: Rotom's appliances, Giratina
// Origin, Shaymin Sky, Wormadam's cloaks and Arceus' types. The base form, and species without forms, ignore it.
export function speciesData(name, form) {
  const base = lookup(name);
  return base && form > 0 ? formView(base, form) : base;
}

export const lightBallEggMoves = (species) => gen4Supplement.lightBallEggs[speciesData(species)?.id] || [];

// Tutor moves are not level-up, egg, or machine permissions. Use the form's Platinum data plus the rest of Gen 4's
// direct tutor sources (e.g. HGSS tutors, Draco Meteor, and the final starter evolutions' elemental moves).
const EMPTY_TUTORS = Object.freeze([]);
const TUTOR_FORMS = { wormadam: ["wormadam", "wormadamsandy", "wormadamtrash"] };
const tutorViews = new WeakMap();
export function tutorMoveIds(name, form) {
  const species = typeof name === "string" && speciesData(name, form);
  if (!species) return EMPTY_TUTORS;
  if (!tutorViews.has(species)) {
    const key = TUTOR_FORMS[species.id]?.[form] || species.id;
    const platinum = (species.gen3Learnable || []).filter(entry => entry.methods.includes("tutor")).map(entry => entry.move);
    const extra = gen4Tutors.species[key] || EMPTY_TUTORS;
    const moves = [...new Set([...platinum, ...extra])].filter(id => Object.hasOwn(catalog.moves, id));
    moves.sort((a, b) => catalog.moves[a].name.localeCompare(catalog.moves[b].name));
    tutorViews.set(species, Object.freeze(moves));
  }
  return tutorViews.get(species);
}

// Standard evolutions are supported once their target is loaded. Special Hoenn methods are implemented separately.
export const evolutionLive = (e) => !!speciesData(e.target);
export function evolutionCondition(e) {
  if (e.method === "level") return `Level ${e.parameter}`;
  if (e.method === "item") return e.parameter.replaceAll("_", " ");
  if (e.method === "trade_item")
    return `Trade holding ${e.parameter.replaceAll("_", " ")}`;
  if (e.method === "trade") return evolutionLive(e) ? "Linking Cord" : "Trade";
  if (e.method === "friendship") return "High friendship";
  if (e.method === "level_atk_gt_def")
    return `Level ${e.parameter}, Attack higher than Defense`;
  if (e.method === "level_atk_lt_def")
    return `Level ${e.parameter}, Defense higher than Attack`;
  if (e.method === "level_atk_eq_def")
    return `Level ${e.parameter}, Attack equal to Defense`;
  if (e.method === "level_silcoon" || e.method === "level_cascoon")
    return `Level ${e.parameter}, determined by personality`;
  if (e.method === "level_ninjask") return `Level ${e.parameter}`;
  if (e.method === "level_shedinja")
    return `Nincada evolves at Level ${e.parameter}, with a free party slot`;
  if (e.method === "beauty") return `Beauty ${e.parameter}, then level up`;
  if (e.method === "know_move") return `Level up while knowing ${catalog.moves[e.parameter]?.name || e.parameter}`;
  if (e.method === "friendship_day") return "High friendship during daytime";
  if (e.method === "friendship_night") return "High friendship at night";
  return e.method.replaceAll("_", " ");
}
