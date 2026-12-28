/**
 * Team Galactic's story battles from pret/pokeplatinum: the Commanders (Mars, Jupiter, Saturn), Cyrus, and every
 * Galactic Grunt that the route-trainer build does not already place. Teams, levels and moves are Platinum's (a
 * Pokémon the decomp gives no moves falls back to its level-up learnset, as the other trainers do).
 * The battles ship switched off: see shared/galactic.js. Usage: POKEPLATINUM=/path/to/pokeplatinum node scripts/build-sinnoh-galactic.mjs
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { speciesData } from "../shared/game-data.js";
import { movesFor } from "../shared/battle.js";
import { Dex } from "@pkmn/sim";
import routes from "../shared/data/sinnoh-route-trainers.json" with { type: "json" };
import base from "../shared/data/sinnoh-trainers.json" with { type: "json" };

const source = process.env.POKEPLATINUM || fileURLToPath(new URL("../../../development/work/pokeplatinum", import.meta.url));
const json = async (path) => JSON.parse(await readFile(`${source}/${path}`, "utf8"));
const dex = Dex.forGen(4);
const NATURES = ["Hardy", "Lonely", "Brave", "Adamant", "Naughty", "Bold", "Docile", "Relaxed", "Impish", "Lax", "Timid", "Hasty", "Serious", "Jolly", "Naive", "Modest", "Mild", "Quiet", "Bashful", "Rash", "Calm", "Gentle", "Sassy", "Careful", "Quirky"];
const CLASS_NAMES = { COMMANDER_MARS: "Commander", COMMANDER_JUPITER: "Commander", COMMANDER_SATURN: "Commander", GALACTIC_BOSS: "Galactic Boss", GALACTIC_GRUNT_MALE: "Galactic Grunt", GALACTIC_GRUNT_FEMALE: "Galactic Grunt" };

// Each file's place in the story: [app place, Gym badges Platinum has you at, stage]. The route build already
// places some grunts on the maps they stand on; those are skipped here.
const PLACES = [
  ["jubilife_city", "sinnoh-jubilife-city", 1], ["floaroma_meadow", "sinnoh-floaroma-town", 1], ["valley_windworks", "sinnoh-valley-windworks", 1],
  ["team_galactic_eterna_building", "sinnoh-eterna-city", 2], ["galactic_hq", "sinnoh-veilstone-city", 4], ["veilstone_city", "sinnoh-veilstone-city", 4],
  ["lake_verity", "sinnoh-lake-verity", 6], ["celestic_town", "sinnoh-celestic-town", 6], ["valor_lakefront", "sinnoh-valor-lakefront", 6],
  ["valor_cavern", "sinnoh-lake-valor", 6], ["lake_valor", "sinnoh-lake-valor", 6], ["iron_island", "sinnoh-iron-island", 6],
  ["stark_mountain", "sinnoh-stark-mountain", 7], ["spear_pillar", "sinnoh-spear-pillar", 8], ["distortion_world", "sinnoh-spear-pillar", 8], ["mt_coronet", "sinnoh-spear-pillar", 8],
];
// Battles that cannot start until the ones before them (the same place's grunts, then the Commanders) are won.
const GROUPS = [
  ["jubilife", "Jubilife City"], ["floaroma", "Floaroma Meadow"], ["windworks", "Valley Windworks"], ["eterna", "Team Galactic Eterna Building"],
  ["hq", "Galactic HQ"], ["verity", "Lake Verity"], ["celestic", "Celestic Town"], ["valor", "Lake Valor"], ["iron", "Iron Island"],
  ["spear", "Spear Pillar"], ["distortion", "Distortion World"], ["stark", "Stark Mountain"],
];
const groupOf = (file) => file.includes("jubilife") ? "jubilife" : file.includes("floaroma") ? "floaroma" : file.includes("windworks") ? "windworks" : file.includes("eterna") ? "eterna"
  : file.includes("galactic_hq") || file.includes("veilstone") ? "hq" : file.includes("verity") ? "verity" : file.includes("celestic") ? "celestic" : file.includes("valor") ? "valor"
  : file.includes("iron_island") ? "iron" : file.includes("stark") ? "stark" : file.includes("distortion") ? "distortion" : "spear";
const placeOf = (file) => PLACES.find(([key]) => file.includes(key));

const item = (constant) => (constant && constant !== "ITEM_NONE" ? dex.items.get(constant.slice(5).replace(/_/g, "")).name : null);
function member(entry, seed) {
  const data = speciesData(entry.species.slice("SPECIES_".length).toLowerCase().replace(/_/g, ""));
  if (!data) throw Error(`Unknown species ${entry.species}`);
  const roll = createHash("sha256").update(seed).digest().readUInt32LE(0);
  const iv = Math.floor((entry.iv_scale * 31) / 255);
  const abilitySlot = roll % data.abilities.length;
  const female = data.genderThreshold === 254 || (data.genderThreshold !== 255 && data.genderThreshold !== 0 && ((roll >>> 8) & 255) < data.genderThreshold);
  // The decomp's FAINT_ATTACK is Showdown's feintattack.
  const own = (entry.moves || []).map((m) => m.slice("MOVE_".length).toLowerCase().replace(/_/g, "").replace("faintattack", "feintattack")).filter((m) => m && dex.moves.get(m).exists);
  const moves = own.length ? own : movesFor(data.name, entry.level);
  const held = item(entry.item);
  return {
    species: data.name, level: entry.level, moves, moveIds: moves, personality: roll, nature: NATURES[roll % 25],
    gender: data.genderThreshold === 255 ? "N" : female ? "F" : "M", abilitySlot, ability: data.abilities[abilitySlot],
    ivs: Object.fromEntries(["hp", "atk", "def", "spa", "spd", "spe"].map((k) => [k, iv])),
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ...(held ? { item: held } : {}),
  };
}

const placed = new Set(Object.values(routes.areas).flat().map((t) => t.id));
const CAPS = [...base.gyms.map((g) => Math.max(...g.party.map((m) => m.level))), Math.max(...base.league.at(-1).party.map((m) => m.level))];
const files = (await readdir(`${source}/res/trainers/data`)).map((f) => f.slice(0, -5)).filter((f) => /^(galactic_|commander_)/.test(f)).sort();
const out = [];
for (const file of files) {
  const id = `sinnoh-${file}`;
  const place = placeOf(file);
  if (placed.has(id)) continue;
  if (!place) throw Error(`No place for ${file}`);
  const t = await json(`res/trainers/data/${file}.json`);
  const cls = CLASS_NAMES[t.class.slice("TRAINER_CLASS_".length)];
  if (!cls) throw Error(`Unknown class ${t.class}`);
  // The picture is the decomp's own class folder (galactic_grunt_male, commander_mars, ...).
  const pic = t.class.slice("TRAINER_CLASS_".length).toLowerCase();
  if (!existsSync(`${source}/res/trainers/classes/${pic}/front.png`)) throw Error(`No picture for ${pic}`);
  const party = t.party.map((m, i) => member(m, `${file}:${i}:${m.species}`));
  const top = Math.max(...party.map((m) => m.level));
  const capBadges = CAPS.findIndex((cap) => cap >= top);
  const boss = cls !== "Galactic Grunt";
  out.push({
    id, class: cls, name: t.name, party, region: "sinnoh", pic: `sinnoh_${pic}`, sourcePic: pic,
    items: (t.items || []).filter((i) => i !== "ITEM_NONE").map((i) => i.slice(5).toLowerCase().replace(/_/g, "")),
    kind: "galactic", area: place[1], group: groupOf(file), boss,
    // Platinum's story point, raised to what the team's level needs (as the route trainers are).
    minBadges: capBadges < 0 ? 8 : Math.max(place[2], capBadges), ...(capBadges < 0 ? { requiresChampion: true } : {}),
  });
}
const order = new Map(GROUPS.map(([g], i) => [g, i]));
const level = (t) => Math.max(...t.party.map((m) => m.level));
out.sort((a, b) => order.get(a.group) - order.get(b.group) || Number(a.boss) - Number(b.boss) || level(a) - level(b));
// A Commander or Cyrus waits for the grunts of their place (and any boss before them there); Spear Pillar waits for
// every earlier boss, and the Distortion World for Spear Pillar. Stark Mountain, after the Champion, waits for nothing.
const bossesBefore = (t) => out.filter((o) => o.boss && o.group !== "stark" && order.get(o.group) < order.get(t.group)).map((o) => o.id);
for (const [index, t] of out.entries()) {
  const same = out.filter((o, i) => o.group === t.group && (!o.boss || i < index)).map((o) => o.id);
  if (t.group === "stark") continue;
  if (t.group === "spear") t.requires = [...bossesBefore(t), ...(t.boss ? out.filter((o) => o.group === "spear" && !o.boss).map((o) => o.id) : [])];
  else if (t.group === "distortion") t.requires = [...bossesBefore(t), ...out.filter((o) => o.group === "spear").map((o) => o.id)];
  else if (t.boss) t.requires = same;
}
for (const t of out) {
  if (t.group === "stark") t.requiresChampion = true;
  if (!t.requires?.length) delete t.requires;
}
const commit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"]).toString().trim();
const provenance = { repository: "https://github.com/pret/pokeplatinum", commit, notice: "Generated by scripts/build-sinnoh-galactic.mjs. Off by default; see shared/galactic.js." };
await writeFile(new URL("../shared/data/sinnoh-galactic-trainers.json", import.meta.url), JSON.stringify({ provenance, groups: GROUPS.map(([id, name]) => ({ id, name })), trainers: out }, null, 1) + "\n");
console.log(`${out.length} Galactic battles (${out.filter((t) => t.boss).length} Commander/Boss) in ${new Set(out.map((t) => t.area)).size} places`);
