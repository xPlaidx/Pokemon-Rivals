// Four Shiny Charms exist: one for each Pokédex (Kanto, Johto, Hoenn) and one for becoming Sinnoh Champion.
// Every charm doubles the shiny odds again, so all four make them 16 times higher (1 in 8,192 becomes 1 in 512). The best chance with charms and a chain together is capped at 1 in 25.
export const MAX_SHINY_CHARMS = 4;
export const CHARM_MULTIPLIERS = [1, 2, 4, 8, 16];
export const charmMultiplier = (p) => CHARM_MULTIPLIERS[Math.min(MAX_SHINY_CHARMS, Math.max(0, p?.items?.shinycharm || 0))];

// This source is one lifetime reward. Old Grand Champion receipts are retained as
// the earlier form of that reward, so migrating or rematching cannot pay twice.
export function syncChampionCharm(p) {
  if (!p) return false;
  let changed = false;
  if (p.championCharmSource == null) {
    p.championCharmSource = p.grandChampionAt ? "legacy-hoenn" : "pending";
    changed = true;
  }
  const sinnoh = p.regionChampions?.includes("sinnoh") || p.trainerBattles?.rival?.done?.includes("champion-sinnoh");
  if (p.championCharmSource === "pending" && sinnoh) {
    p.items ??= {};
    const before = p.items.shinycharm || 0;
    if (before < MAX_SHINY_CHARMS) p.items.shinycharm = Math.min(MAX_SHINY_CHARMS, before + 1);
    p.championCharmSource = "sinnoh";
    changed = true;
  }
  return changed;
}
