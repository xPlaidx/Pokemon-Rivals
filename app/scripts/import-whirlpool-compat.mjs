/**
 * Which species can learn HM Whirlpool (HeartGold/SoulSilver HM05), read from the HeartGold decomp's personal data
 * (files/poketool/personal/personal.json: the `hms` list; HM05 is Whirlpool per src/item.c). Gen 3 has no
 * Whirlpool HM, so Emerald's data cannot say. Writes shared/data/whirlpool-compat.json for every species Rivals
 * knows (Kanto in gen3.json, Johto and Hoenn in gen3-later.json).
 * Usage: node scripts/import-whirlpool-compat.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const repo = "ctrl-cheeb-del/pokeheartgold";
const commit = (await (await fetch(`https://api.github.com/repos/${repo}/commits/master`)).json()).sha;
const url = `https://raw.githubusercontent.com/${repo}/${commit}/files/poketool/personal/personal.json`;
const text = await (await fetch(url)).text();
const base = JSON.parse(text).baseStats;
const key = (s) => s.toLowerCase().replace(/_f$/, "f").replace(/_m$/, "m").replace(/[^a-z0-9]/g, "");
const known = new Set([
  ...Object.keys(JSON.parse(await readFile(new URL("../shared/data/gen3.json", import.meta.url))).pokemon),
  ...Object.keys(JSON.parse(await readFile(new URL("../shared/data/gen3-later.json", import.meta.url))).pokemon),
]);
const species = base.filter((m) => (m.hms || []).includes(5)).map((m) => key(m.species)).filter((id) => known.has(id)).sort();
await writeFile(
  new URL("../shared/data/whirlpool-compat.json", import.meta.url),
  JSON.stringify({ source: `https://github.com/${repo}/blob/${commit}/files/poketool/personal/personal.json`, sha256: createHash("sha256").update(text).digest("hex"), hm: "HM05 Whirlpool (HeartGold/SoulSilver)", species }, null, 2) + "\n",
);
console.log(`${species.length} species can learn Whirlpool`);
