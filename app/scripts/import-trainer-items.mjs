/**
 * The items each trainer carries into battle (Emerald's trainer AI uses them: Potions, Full Restores, status cures, X items),
 * written to shared/data/trainer-items.json as { trainer id: [item ids] }.
 *   Kanto: from pokefirered's trainers.h (the same pinned FireRed commit as the Kanto trainers), matched by trainer name
 *          (a name that appears with and without items, or with different items, is skipped);
 *   Johto: from the HeartGold/SoulSilver decomp's trainers.json by trainer index (exact).
 * Items the AI does not recognise (Revives and the like) are left out, as the cartridge's AI stops at the first one anyway.
 * Usage: node scripts/import-trainer-items.mjs [/path/to/pokefirered]
 */
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const firered = process.argv[2] || new URL("../../../work/pokefirered/", import.meta.url).pathname;
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: firered, encoding: "utf8" }).trim();
if (commit !== "ce6406d8c2eaf46d543c8a2606de0c3cb1951982") throw Error("Unexpected FireRed revision " + commit);
const ID = { POTION: "potion", SUPER_POTION: "superpotion", HYPER_POTION: "hyperpotion", MAX_POTION: "maxpotion", FULL_RESTORE: "fullrestore", FULL_HEAL: "fullheal",
  ANTIDOTE: "antidote", PARALYZE_HEAL: "paralyzeheal", AWAKENING: "awakening", BURN_HEAL: "burnheal", ICE_HEAL: "iceheal",
  X_ATTACK: "xattack", X_DEFEND: "xdefend", X_SPEED: "xspeed", X_SPECIAL: "xspecial", X_ACCURACY: "xaccuracy", DIRE_HIT: "direhit", GUARD_SPEC: "guardspec" };
const known = (list) => list.map((i) => ID[i.replace(/^ITEM_/, "")]).filter(Boolean);
const trainers = JSON.parse(await readFile(new URL("../shared/data/trainers.json", import.meta.url)));
const johto = JSON.parse(await readFile(new URL("../shared/data/johto-trainers.json", import.meta.url)));
const out = { notice: "Trainer items from the pinned FireRed and HeartGold decomps; see scripts/import-trainer-items.mjs." };

// Kanto, by name.
const text = await readFile(new URL("src/data/trainers.h", `file://${firered}/`), "utf8");
const byName = new Map();
for (const [, , body] of text.matchAll(/\[(TRAINER_\w+)\]\s*=\s*\{(.*?)\n    \},/gs)) {
  const name = body.match(/\.trainerName = _\("([^"]*)"\)/)?.[1];
  const items = (body.match(/\.items = \{([^}]*)\}/)?.[1] || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!name) continue;
  const cls = body.match(/\.trainerClass = TRAINER_CLASS_(\w+)/)?.[1];
  (byName.get(name) || byName.set(name, []).get(name)).push({ cls, items: known(items) });
}
const kantoDefs = [
  ...trainers.gyms,
  ...Object.values(trainers.areas).flat(),
  ...Object.values(trainers.gymTrainers || {}).flat(),
  ...trainers.rival.map((r) => (r.kind === "champion" ? { ...r, name: "Terry" } : r)),
];
out.kanto = {};
for (const def of kantoDefs) {
  let entries = byName.get(def.name.toUpperCase());
  if (!entries) continue;
  // Gym leaders, the Elite Four and the Champion are matched by class too (Giovanni is also a Rocket boss without items).
  const wanted = def.kind === "gym" || trainers.gyms.includes(def) ? "LEADER" : def.kind === "elite" ? "ELITE_FOUR" : def.kind === "champion" ? "CHAMPION" : null;
  if (wanted) entries = entries.filter((e) => e.cls === wanted);
  if (!entries.length) continue;
  const first = JSON.stringify(entries[0].items);
  if (entries.every((e) => JSON.stringify(e.items) === first) && entries[0].items.length) out.kanto[def.id] = entries[0].items;
}

// Johto, by HeartGold trainer index.
const hg = (await (await fetch("https://raw.githubusercontent.com/ctrl-cheeb-del/pokeheartgold/6d2947303134256e90144b6aaedc5c3cf6a593d2/files/poketool/trainer/trainers.json")).json()).trainers;
const itemsAt = (index) => known(hg[index].items || []);
out.johto = {};
for (const def of [...johto.gyms, ...Object.values(johto.gymTrainers).flat(), ...johto.league]) {
  const items = itemsAt(def.trainerIndex);
  if (items.length) out.johto[def.id] = items;
}
for (const r of johto.rival) {
  const items = itemsAt(Object.values(r.trainerIndexes)[0]);
  if (items.length) out.johto[r.id] = items;
}
await writeFile(new URL("../shared/data/trainer-items.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(`Kanto: ${Object.keys(out.kanto).length} trainers carry items; Johto: ${Object.keys(out.johto).length}`);
