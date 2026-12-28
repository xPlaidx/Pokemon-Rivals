import { withAreaProgression } from "../shared/area-progression.js";
// Playable Hoenn destinations. Region unlocking, trainer battles and rewards are separate rollout steps.
import { readFile, writeFile } from "node:fs/promises";
const source = JSON.parse(await readFile(new URL("../shared/data/hoenn.json", import.meta.url)));
const postgame = new Set(["hoenn-desert-underpass", "hoenn-artisan-cave", "hoenn-altering-cave"]);
const areas = source.areas.map((a) => withAreaProgression({
  ...a,
  badges: ({ "hoenn-route-103": 0, "hoenn-route-116": 0, "hoenn-granite-cave": 1 })[a.id] ?? a.badges,
  ...(postgame.has(a.id) ? { requiresChampion: true } : {}),
  tables: a.tables.map((t) => ({
    ...t,
    ...(/^MAP_SAFARI_ZONE_(SOUTHEAST|NORTHEAST)$/.test(t.map) ? { requiresChampion: true } : {}),
  })),
}));
await writeFile(new URL("../shared/data/hoenn-areas.json", import.meta.url), JSON.stringify({ areas }) + "\n");
console.log(`${areas.length} Hoenn destinations`);
