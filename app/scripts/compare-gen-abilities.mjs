// Lists the older abilities whose engine code differs between Gen 3 and Gen 4, with both versions, so each difference
// can be read and described in shared/data/gen4-ability-behaviour.json.
// Usage: node scripts/compare-gen-abilities.mjs [out.txt]
import { writeFileSync } from "node:fs";
import { Dex } from "@pkmn/sim";

const a = Dex.mod("gen3"), b = Dex.mod("gen4");
const sig = (x) => Object.entries(x).filter(([k]) => k.startsWith("on") || k === "suppressWeather").map(([k, v]) => `${k}=${String(v)}`).sort().join("\n");
const out = [];
for (const ab of a.abilities.all()) {
  if (!ab.exists || ab.gen > 3 || ab.isNonstandard) continue;
  const y = b.abilities.get(ab.id);
  if (sig(ab) !== sig(y)) out.push(`######## ${ab.name}\n---- gen3\n${sig(ab)}\n---- gen4\n${sig(y)}`);
}
if (process.argv[2]) writeFileSync(process.argv[2], out.join("\n\n"));
console.log(out.length, out.map((o) => o.split("\n")[0].slice(9)).join(", "));
process.exit(0);
