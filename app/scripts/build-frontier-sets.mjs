// Builds shared/data/frontier-sets.json: the Battle Factory and Battle Hall Pokémon sets and the Frontier trainer list of
// Pokémon Platinum, read from a checkout of the pret/pokeplatinum decompilation.
//   git clone --depth 1 https://github.com/pret/pokeplatinum.git /tmp/pokeplatinum
//   node scripts/build-frontier-sets.mjs /tmp/pokeplatinum
// Sources: res/prebuilt/battle/b_tower/btdpm.narc (950 Factory sets), res/prebuilt/battle/b_pl_stage/pl_bsdpm.narc (477
// Hall sets, which the game calls "stage" sets) and generated/frontier_trainers.txt. Each set row is
// [species, moves, item, nature, EV flags]; a set's id is its 1-based position, as in the game.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Dex } from "@pkmn/sim";

const root = path.resolve(process.argv[2] || "");
if (!process.argv[2] || !fs.existsSync(path.join(root, "generated/species.txt"))) {
  console.error("Usage: node scripts/build-frontier-sets.mjs <path to a pokeplatinum checkout>");
  process.exit(1);
}
const dex = Dex.mod("gen4");
const toId = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const list = (file, prefix) => fs.readFileSync(path.join(root, file), "utf8").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => l.slice(prefix.length));
const species = list("generated/species.txt", "SPECIES_");
const moves = list("generated/moves.txt", "MOVE_");
const items = list("generated/items.txt", "ITEM_");
const natures = list("generated/natures.txt", "NATURE_");

function narc(file) {
  const d = fs.readFileSync(path.join(root, file));
  if (d.toString("latin1", 0, 4) !== "NARC") throw Error(`${file} is not a NARC`);
  let off = 16;
  const btafSize = d.readUInt32LE(off + 4), count = d.readUInt16LE(off + 8);
  const entries = Array.from({ length: count }, (_, i) => [d.readUInt32LE(off + 12 + 8 * i), d.readUInt32LE(off + 16 + 8 * i)]);
  off += btafSize;
  off += d.readUInt32LE(off + 4); // BTNF
  const base = off + 8; // GMIF
  return entries.map(([a, b]) => d.subarray(base + a, base + b));
}
// struct FrontierPokemonBase { u16 species; u16 moves[4]; u8 evFlags; u8 nature; u16 item; u16 form; }
function sets(file) {
  return narc(file).slice(1).map((b) => {
    const form = b.readUInt16LE(14);
    if (form) return null; // Wormadam's cloaks: the game has only one Wormadam
    const sp = dex.species.get(toId(species[b.readUInt16LE(0)]));
    const mv = [1, 2, 3, 4].map((i) => moves[b.readUInt16LE(i * 2)]).filter((m) => m !== "NONE").map((m) => dex.moves.get(toId(m)).id);
    const itemName = items[b.readUInt16LE(12)];
    const item = itemName === "NONE" ? "" : dex.items.get(toId(itemName)).name;
    const nature = dex.natures.get(toId(natures[b.readUInt8(11)])).name;
    if (!sp.exists || mv.some((m) => !dex.moves.get(m).exists) || (item && !dex.items.get(toId(item)).exists)) throw Error(`Unknown set data in ${file}`);
    return [sp.name, mv, item, nature, b.readUInt8(10)];
  });
}
const commit = execFileSync("git", ["-C", root, "rev-parse", "HEAD"]).toString().trim();
const out = {
  source: { repo: "pret/pokeplatinum", commit, files: ["res/prebuilt/battle/b_tower/btdpm.narc", "res/prebuilt/battle/b_pl_stage/pl_bsdpm.narc", "generated/frontier_trainers.txt"] },
  // EV flags are bits of Platinum's stat order: HP, Attack, Defense, Speed, Sp. Atk, Sp. Def.
  factory: sets("res/prebuilt/battle/b_tower/btdpm.narc"),
  hall: sets("res/prebuilt/battle/b_pl_stage/pl_bsdpm.narc"),
  trainers: list("generated/frontier_trainers.txt", "FRONTIER_TRAINER_"),
};
const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "../shared/data/frontier-sets.json");
fs.writeFileSync(target, JSON.stringify(out) + "\n");
console.log(`Wrote ${out.factory.length} Factory sets, ${out.hall.length} Hall sets and ${out.trainers.length} trainers to ${target}`);
