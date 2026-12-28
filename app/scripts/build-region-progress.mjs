/**
 * Small per-region progress tables (badges and level caps) built from the locked regions' data, so the app can
 * apply them without loading the big region files. Same rule as Kanto's caps: a Pokémon cannot pass the ace
 * of the next Gym leader the player has not beaten (then the Champion's).
 * Usage: node scripts/build-region-progress.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
const ace = (party) => Math.max(...party.map((m) => m.level));
const out = {};
for (const id of ["johto", "hoenn"]) {
  const d = JSON.parse(await readFile(new URL(`../shared/data/${id}.json`, import.meta.url)));
  const champions = Array.isArray(d.champion) ? d.champion : [d.champion];
  out[id] = {
    badges: d.gyms.map((g) => ({ id: g.badge, name: g.badgeName, gym: g.id, leader: g.name, number: g.number, ace: ace(g.party) })),
    // Hoenn has two Champions' parties; the cap is the strongest Pokémon of any of them.
    championCap: Math.max(...champions.flatMap((c) => (c.party || Object.values(c.parties || {}).flat()).map((m) => m.level))),
  };
}
await writeFile(new URL("../shared/data/region-progress.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.badges.length} badges, champion cap ${v.championCap}`).join("; "));
