const normalize = (value) =>
  String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function bagRecipientSearch(pokemon, value, eligible, activeIds = []) {
  const terms = normalize(value).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const active = new Set(activeIds);
  return pokemon
    .filter((mon) => {
      const text = normalize([mon.nickname, mon.species, mon.form, mon.shiny && "shiny", mon.level && `lv ${mon.level}`].filter(Boolean).join(" "));
      return terms.every((term) => text.includes(term)) && eligible(mon);
    })
    .sort((a, b) => Number(active.has(b.id)) - Number(active.has(a.id)) ||
      String(a.nickname || a.species).localeCompare(String(b.nickname || b.species)) || b.level - a.level);
}
