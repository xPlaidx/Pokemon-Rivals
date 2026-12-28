// Emerald's Hoenn order, bounded at HOENN_DEX_COUNT (202), including the two event entries.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { catalog } from "../shared/game-data.js";
const source = "../../work/pokeemerald";
const commit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected Emerald revision");
const inputs = ["src/pokemon.c", "include/constants/pokedex.h"];
const [pokemon, constants] = await Promise.all(
  inputs.map((p) => readFile(`${source}/${p}`, "utf8")),
);
const enumBody = constants.slice(
  constants.indexOf("HOENN_DEX_TREECKO"),
  constants.indexOf("// End of Hoenn Dex"),
);
const count = [...enumBody.matchAll(/HOENN_DEX_(\w+)/g)].length;
const block = pokemon.match(
  /static const u16 sHoennToNationalOrder[^=]*=\s*\{([\s\S]*?)\n\};/,
)[1];
const species = [...block.matchAll(/HOENN_TO_NATIONAL\((\w+)\)/g)]
  .slice(0, count)
  .map((m) => m[1].toLowerCase().replaceAll("_", ""));
if (
  count !== 202 ||
  new Set(species).size !== 202 ||
  species.some((id) => !catalog.pokemon[id])
)
  throw Error("Incomplete Hoenn Dex");
await writeFile(
  "shared/data/hoenn-dex.json",
  JSON.stringify(
    {
      repository: "https://github.com/pret/pokeemerald",
      commit,
      sources: inputs.map((path, i) => ({
        path,
        sha256: createHash("sha256")
          .update([pokemon, constants][i])
          .digest("hex"),
      })),
      officialEntries: 202,
      fieldEntries: 200,
      species,
    },
    null,
    2,
  ) + "\n",
);
console.log(`Imported ${species.length} Hoenn Dex entries`);
