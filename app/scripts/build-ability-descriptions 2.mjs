// Writes src/ability-descriptions.json: a one-line description for every Gen III ability, from the battle engine's
// Gen III data (so it matches how the ability works in battle). Usage: node scripts/build-ability-descriptions.mjs
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { Dex } = createRequire(import.meta.url)("pokemon-showdown");
const out = {};
for (const a of Dex.mod("gen3").abilities.all()) if (a.exists && a.gen <= 3 && !a.isNonstandard && a.shortDesc) out[a.name] = a.shortDesc;
writeFileSync(new URL("../src/ability-descriptions.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(Object.keys(out).length, "abilities");
