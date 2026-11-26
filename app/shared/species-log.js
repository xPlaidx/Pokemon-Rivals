// Lifetime counts per species for species research. No imports: eggs and research both write to it.
export function noteSpecies(p, species, kind) {
  if (!species || !["caught", "hatched", "defeated"].includes(kind)) return;
  p.speciesLog ??= {};
  const row = (p.speciesLog[species] ??= {});
  row[kind] = (row[kind] || 0) + 1;
}
