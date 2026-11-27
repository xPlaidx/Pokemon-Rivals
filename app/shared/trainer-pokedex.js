import { catalog, speciesData } from "./game-data.js";
import { regionOpen } from "./region-content.js";

// Trainer cards show cumulative National Dex progress for the regions opened by
// that trainer, not duplicate Pokémon in storage or the currently visited region.
const idsThrough = Object.fromEntries(
  [151, 251, 386, 493].map((total) => [
    total,
    new Set(
      Object.values(catalog.pokemon)
        .filter((s) => s.number > 0 && s.number <= total)
        .map((s) => s.id),
    ),
  ]),
);
export function trainerPokedex(p) {
  const total = regionOpen(p, "sinnoh")
    ? 493
    : regionOpen(p, "hoenn")
    ? 386
    : regionOpen(p, "johto")
      ? 251
      : 151;
  const caught = Array.isArray(p?.pokedex?.caught)
    ? p.pokedex.caught
    : p?.starterPending
      ? []
      : (p?.party || []).map((c) =>
          typeof c.species === "string" ? speciesData(c.species)?.id : null,
        );
  return {
    caught: new Set(caught.filter((id) => idsThrough[total].has(id))).size,
    total,
  };
}
