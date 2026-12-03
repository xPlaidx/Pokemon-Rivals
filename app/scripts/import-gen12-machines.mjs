// Builds shared/data/gen12-machines.json: the Technical Machines of Red/Blue/Yellow (Gen 1) and Gold/Silver/Crystal
// (Gen 2), with their real prices and which species can learn each one, read from the pret disassemblies.
//
//   node scripts/import-gen12-machines.mjs /path/to/pokered /path/to/pokecrystal
//
// Sources (pinned in the JSON's provenance): pret/pokered constants/item_constants.asm, data/items/tm_prices.asm and
// data/pokemon/base_stats/*.asm; pret/pokecrystal constants/item_constants.asm, data/items/attributes.asm and
// data/pokemon/base_stats/*.asm. Nothing is invented: compatibility is each species' own `tmhm` line.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [redDir, crystalDir] = process.argv.slice(2);
if (!redDir || !crystalDir) throw Error("usage: import-gen12-machines.mjs <pokered> <pokecrystal>");
const here = dirname(fileURLToPath(import.meta.url));
const { catalog } = await import(join(here, "../shared/game-data.js"));

const rev = (dir) => execFileSync("git", ["-C", dir, "rev-parse", "HEAD"]).toString().trim();
const hashes = {};
const readTracked = (name, dir, file) => {
  const text = readFileSync(join(dir, file), "utf8");
  hashes[`${name}/${file}`] = createHash("sha256").update(text).digest("hex");
  return text;
};
// MEGA_PUNCH -> megapunch; the assembly calls Psychic PSYCHIC_M.
const moveId = (token) => (token === "PSYCHIC_M" ? "psychic" : token.toLowerCase().replace(/_/g, ""));
const speciesId = (file) => file.replace(/\.asm$/, "").replace(/_/g, "");

// The TMs in number order, from the add_tm lines of item_constants.asm.
const tmMoves = (text) => [...text.matchAll(/^\s*add_tm\s+(\w+)/gm)].map((m) => moveId(m[1]));
// Species -> the moves of its `tmhm` line (macro arguments run over `\` continuations until `; end`).
function learnsets(dir, name) {
  const out = {};
  for (const f of readdirSync(join(dir, "data/pokemon/base_stats")).filter((x) => x.endsWith(".asm")).sort()) {
    const id = speciesId(f);
    if (!catalog.pokemon[id]) continue;
    const text = readTracked(name, dir, `data/pokemon/base_stats/${f}`);
    const m = text.match(/^\s*tmhm\s+([\s\S]*?)^\s*; end/m);
    out[id] = m ? [...m[1].replace(/\\\s*\n/g, " ").matchAll(/[A-Z][A-Z0-9_]*/g)].map((x) => moveId(x[0])) : [];
  }
  return out;
}

// Gen 1: prices are nybbles in thousands.
const redConst = readTracked("pokered", redDir, "constants/item_constants.asm");
const redPrices = [...readTracked("pokered", redDir, "data/items/tm_prices.asm").matchAll(/nybble (\d+) ; TM(\d+)/g)].map((m) => +m[1] * 1000);
const gen1Moves = tmMoves(redConst);
const gen1Learn = learnsets(redDir, "pokered");
// Gen 2: prices sit under `; TMnn` comments in the item attribute table.
const crystalConst = readTracked("pokecrystal", crystalDir, "constants/item_constants.asm");
const attrs = readTracked("pokecrystal", crystalDir, "data/items/attributes.asm");
const crystalPrices = [];
for (let n = 1; n <= 50; n++) {
  const m = attrs.match(new RegExp(`^; TM${String(n).padStart(2, "0")}\\s*\\n\\s*item_attribute (\\d+),`, "m"));
  crystalPrices.push(+m[1]);
}
const gen2Moves = tmMoves(crystalConst);
const gen2Learn = learnsets(crystalDir, "pokecrystal");

const make = (moves, prices, learn) =>
  moves.map((move, i) => {
    if (!catalog.moves[move]) throw Error(`Unknown move ${move}`);
    return { n: i + 1, move, price: prices[i], species: Object.keys(learn).filter((s) => learn[s].includes(move)) };
  });
const gen1 = make(gen1Moves, redPrices, gen1Learn);
const gen2 = make(gen2Moves, crystalPrices, gen2Learn);
if (gen1.length !== 50 || gen2.length !== 50) throw Error("expected 50 TMs in each game");

writeFileSync(
  join(here, "../shared/data/gen12-machines.json"),
  JSON.stringify(
    {
      schema: 1,
      note: "Gen 1 (Red/Blue/Yellow) and Gen 2 (Gold/Silver/Crystal) TM01-50: move, real price, and the species whose tmhm learnset includes it.",
      provenance: {
        pokered: { repo: "https://github.com/pret/pokered", revision: rev(redDir) },
        pokecrystal: { repo: "https://github.com/pret/pokecrystal", revision: rev(crystalDir) },
        inputSha256: hashes,
      },
      gen1,
      gen2,
    },
    null,
    1,
  ) + "\n",
);
console.log(`gen1 ${gen1.length} TMs / ${Object.keys(gen1Learn).length} species, gen2 ${gen2.length} TMs / ${Object.keys(gen2Learn).length} species`);
