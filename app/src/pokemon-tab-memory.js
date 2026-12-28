// Pokémon tab state is view-only and scoped by CollectionFilters to the current trainer.
export const pokemonSections = ["party", "all", "dex"];
const safeScroll = value => Number.isFinite(value) ? Math.max(0, Math.min(1e7, Math.round(value))) : 0;
export function normalizePokemonTabMemory(value) {
  return {
    section: pokemonSections.includes(value?.section) ? value.section : "party",
    scrolls: Object.fromEntries(pokemonSections.map(section => [section, safeScroll(value?.scrolls?.[section])])),
    dex: {
      region: ["all", "kanto", "johto", "hoenn", "sinnoh"].includes(value?.dex?.region) ? value.dex.region : "all",
      statusFilter: ["all", "seen", "unknown"].includes(value?.dex?.statusFilter) ? value.dex.statusFilter : "all",
      shinyMode: value?.dex?.shinyMode === true,
      query: typeof value?.dex?.query === "string" ? value.dex.query.slice(0, 100) : "",
    },
  };
}
export function mergePokemonTabMemory(previous, patch) {
  return normalizePokemonTabMemory({
    ...previous,
    ...patch,
    scrolls: { ...previous?.scrolls, ...patch?.scrolls },
    dex: { ...previous?.dex, ...patch?.dex },
  });
}
