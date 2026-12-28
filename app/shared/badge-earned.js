// The badge a battle just won, for the rewards screen. Badges from every region share one list on the save, so it is
// looked up in all of them and counted within its own region.
import { REGION_IDS, regionBadges } from "./region-progress.js";

export function badgeEarned(before = [], after = []) {
  const id = after.find((b) => !before.includes(b));
  for (const region of REGION_IDS) {
    const list = regionBadges(region),
      badge = list.find((b) => b.id === id);
    if (badge) return { badge, have: list.filter((b) => after.includes(b.id)).length, total: list.length };
  }
  return null;
}
