import catalog from "./data/gen3.json" with { type: "json" };
import enhancements from "./data/gen3-enhancements.json" with { type: "json" };
import johtoSpecies from "./data/gen3-johto.json" with { type: "json" };
import hoennSpecies from "./data/gen3-hoenn.json" with { type: "json" };
import moveSplit from "./data/move-split.json" with { type: "json" };
// Kanto's own Gen II evolutions and babies are part of the game for everyone (the Johto plan: enhancements to Kanto are fine before Johto).
Object.assign(catalog.pokemon, enhancements.pokemon);
Object.assign(catalog.abilities, enhancements.abilities);
// Johto's own species are in the catalog for everyone, but nothing offers them until Johto is open (shared/johto-species.js).
Object.assign(catalog.pokemon, johtoSpecies.pokemon);
Object.assign(catalog.abilities, johtoSpecies.abilities);
// Hoenn follows Johto: loaded for lookups, offered only once the player's region opens.
Object.assign(catalog.pokemon, hoennSpecies.pokemon);
Object.assign(catalog.abilities, hoennSpecies.abilities);
// Gen 4 move split: each move has its own physical or special category (Gen 3 decided it by type). Only the category changes.
for (const [id, category] of Object.entries(moveSplit.moves)) if (catalog.moves[id]) catalog.moves[id].category = category;
export { catalog };
// How a species name reads on screen: "Nidoran-M" becomes "Nidoran♂" (or plain "Nidoran" next to a gender icon).
export const speciesLabel = (name, plain = false) =>
  typeof name === "string"
    ? name.replace(/-([MF])$/, (_, g) => (plain ? "" : g === "M" ? "♂" : "♀"))
    : name;
export function speciesData(name) {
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
  if (e.method === "friendship_day") return "High friendship during daytime";
  if (e.method === "friendship_night") return "High friendship at night";
  return e.method.replaceAll("_", " ");
}
