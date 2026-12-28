// Every single-battle trainer Emerald places in a Hoenn location (the line-of-sight trainers of its maps), in the shape of
// the other route trainers, with the cartridge party (IVs, nature, ability, moves, held items) and the stronger Match
// Call parties as `tiers`. The double-battle pairs are built by build-hoenn-double-trainers.mjs. Writes
// shared/data/hoenn-route-trainers.json.
// Usage: node scripts/build-hoenn-route-trainers.mjs   (run from the app folder)
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { speciesData } from "../shared/game-data.js";
import { NATURES, STAT_KEYS } from "../shared/individuals.js";
const source = "../../development/work/pokeemerald";
const git = (...args) => execFileSync("git", ["-C", source, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
const revision = git("rev-parse", "HEAD").trim();
if (revision !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881") throw Error("Unexpected Emerald source revision");
const show = (path) => git("show", `HEAD:${path}`);
const headers = show("src/data/trainers.h");
const parties = new Map([...show("src/data/trainer_parties.h").matchAll(/static const struct \w+ (sParty_\w+)\[\] = \{([\s\S]*?)\n\};/g)].map((m) => [m[1], m[2]]));
const names = new Map([...show("src/data/text/species_names.h").matchAll(/\[SPECIES_(\w+)\]\s*=\s*_\("([^"]*)"\)/g)].map((m) => [m[1], m[2]]));
const chars = new Map([...show("charmap.txt").matchAll(/^'([^']+)'\s*=\s*([\dA-F]{2})\s*$/gm)].map((m) => [m[1], parseInt(m[2], 16)]));
const textHash = (text) => [...text].reduce((sum, ch) => { if (!chars.has(ch)) throw Error("Unsupported source character " + ch); return sum + chars.get(ch); }, 0);
const blocks = new Map([...headers.matchAll(/\[TRAINER_(\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)].map((m) => [m[1], m[2]]));
const classText = new Map([...show("src/data/text/trainer_class_names.h").matchAll(/\[(TRAINER_CLASS_\w+)\]\s*=\s*_\("([^"]*)"\)/g)].map((m) => [m[1], m[2]]));
const id = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const title = (s) => s.toLowerCase().replace(/(^|[ '\-.&])([a-zé])/g, (_, a, b) => a + b.toUpperCase());
const className = (constant) => title(classText.get(constant).replace("{PKMN}", "Pokémon")).replace("Pokéfan", "Pokéfan").replace(" And ", " and ").replace("Pokémaniac", "Pokémaniac");

const places = new Set(JSON.parse(await readFile("shared/data/hoenn-areas.json")).areas.map((a) => a.id));
const hoenn = JSON.parse(await readFile("shared/data/hoenn-trainers.json"));
const taken = new Set([...hoenn.gyms, ...Object.values(hoenn.gymTrainers).flat(), ...hoenn.rival, ...hoenn.league, ...hoenn.post].map((t) => t.id));
// Map sections with no location of their own in the game belong to the town they stand in.
const WITHIN = { AQUA_HIDEOUT: "lilycove-city", AQUA_HIDEOUT_OLD: "lilycove-city", MT_CHIMNEY: "jagged-pass" };

function build(constant) {
  const body = blocks.get(constant);
  if (!body) throw Error("Missing trainer " + constant);
  const pic = body.match(/trainerPic = TRAINER_PIC_(\w+)/)[1].toLowerCase();
  const name = body.match(/\.trainerName = _\("([^"]*)"\)/)[1];
  const items = [...(body.match(/\.items = \{([^}]*)\}/)?.[1] || "").matchAll(/ITEM_(\w+)/g)].map((m) => id(m[1])).filter((x) => x !== "none");
  const partyBody = parties.get(body.match(/\.party = \w+\((\w+)\)/)[1]);
  const rows = [...partyBody.matchAll(/\{([\s\S]*?)\n\s*\}/g)].map((m) => m[1]).map((b) => ({
    iv: +b.match(/\.iv = (\d+)/)[1], level: +b.match(/\.lvl = (\d+)/)[1], species: b.match(/\.species = SPECIES_(\w+)/)[1],
    item: b.match(/\.heldItem = ITEM_(\w+)/)?.[1],
    moves: (b.match(/\.moves = \{([^}]*)\}/)?.[1] || "").split(",").map((x) => x.trim().replace("MOVE_", "").toLowerCase()).filter((x) => x && x !== "none"),
  }));
  let hash = 0;
  const low = /F_TRAINER_FEMALE/.test(body) ? 0x78 : 0x88; // the personality byte, as in Emerald's CreateNPCTrainerParty
  return {
    id: "hoenn-" + constant.toLowerCase(),
    class: className(body.match(/trainerClass = (TRAINER_CLASS_\w+)/)[1]),
    name: title(name),
    region: "hoenn",
    kind: "route",
    pic: "hoenn_" + pic,
    sourcePic: pic,
    items,
    party: rows.map((r) => {
      const data = speciesData(names.get(r.species));
      if (!data) throw Error("Unknown species " + r.species);
      hash += textHash(name) + textHash(names.get(r.species));
      const personality = ((hash << 8) + low) >>> 0, iv = Math.floor((r.iv * 31) / 255), threshold = data.genderThreshold ?? 255, abilitySlot = personality & 1;
      return {
        species: data.name,
        level: r.level,
        personality,
        nature: NATURES[personality % 25],
        gender: threshold === 255 ? "N" : threshold === 254 ? "F" : low < threshold ? "F" : "M",
        abilitySlot,
        ability: data.abilities[abilitySlot] || data.abilities[0],
        ivs: Object.fromEntries(STAT_KEYS.map((k) => [k, iv])),
        evs: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
        ...(r.moves.length ? { moveIds: r.moves.map((m) => ({ faintattack: "feintattack", hijumpkick: "highjumpkick" })[id(m)] || id(m)) } : {}),
        ...(r.item && r.item !== "NONE" ? { heldItem: id(r.item) } : {}),
      };
    }),
  };
}

const BATTLE = /^(\w+)::\s*\n\s*trainerbattle_\w+\s+TRAINER_(\w+)/gm;
const files = git("ls-tree", "-r", "--name-only", "HEAD", "data/maps", "data/scripts").split("\n");
const shared = new Map();
for (const file of files.filter((f) => f.startsWith("data/scripts/") && f.endsWith(".inc")))
  for (const m of show(file).matchAll(BATTLE)) shared.set(m[1], m[2]);
const found = new Map(); // trainer constant -> area
const unplaced = new Map();
for (const file of files.filter((f) => f.endsWith("/map.json"))) {
  const dir = file.slice(0, -"/map.json".length);
  if (/Gym|BattleFrontier|TrainerHill|BattlePyramid/.test(dir)) continue;
  const map = JSON.parse(show(file));
  const events = (map.object_events || []).filter((e) => e.trainer_type && e.trainer_type !== "TRAINER_TYPE_NONE");
  if (!events.length) continue;
  const local = new Map(shared);
  if (files.includes(`${dir}/scripts.inc`)) for (const m of show(`${dir}/scripts.inc`).matchAll(BATTLE)) local.set(m[1], m[2]);
  const section = String(map.region_map_section).replace("MAPSEC_", "");
  // The S.S. Tidal has no location of its own: its trainers wait at Slateport's harbor.
  const area = "hoenn-" + (/SSTidal/.test(dir) ? "slateport-city" : WITHIN[section] || section.toLowerCase().replaceAll("_", "-"));
  for (const event of events) {
    const constant = local.get(event.script);
    const body = constant && blocks.get(constant);
    if (!body || /\.doubleBattle = TRUE/.test(body) || found.has(constant) || taken.has("hoenn-" + constant.toLowerCase())) continue;
    if (/TRAINER_CLASS_(LEADER|ELITE_FOUR|CHAMPION|RIVAL|PKMN_TRAINER_3|SALON_MAIDEN)|WALLY|BRENDAN|MAY_/.test(body + constant)) continue;
    if (places.has(area)) found.set(constant, area);
    else unplaced.set(section, (unplaced.get(section) || 0) + 1);
  }
}
// Story battles the cartridge starts from a script: Team Aqua and Team Magma, the Winstrate family and others.
const STORY = {
  "petalburg-woods": ["GRUNT_PETALBURG_WOODS"], "rusturf-tunnel": ["GRUNT_RUSTURF_TUNNEL"], "slateport-city": ["GRUNT_MUSEUM_1", "GRUNT_MUSEUM_2"],
  "route-111": ["VICKY", "VICTOR", "VICTORIA", "VIVI"], "jagged-pass": ["GRUNT_JAGGED_PASS", "MAXIE_MT_CHIMNEY"], "mt-pyre": ["ATSUSHI", "TASHA"],
  "lilycove-city": ["MATT"], "magma-hideout": ["MAXIE_MAGMA_HIDEOUT"], "seafloor-cavern": ["ARCHIE"],
  "mossdeep-city": ["GRUNT_SPACE_CENTER_2", "GRUNT_SPACE_CENTER_5", "GRUNT_SPACE_CENTER_6", "GRUNT_SPACE_CENTER_7", "MAXIE_MOSSDEEP", "TABITHA_MOSSDEEP"],
};
for (const [area, constants] of Object.entries(STORY))
  for (const constant of constants) {
    if (!places.has("hoenn-" + area)) throw Error("No location " + area);
    if (!found.has(constant)) found.set(constant, "hoenn-" + area);
  }
const areas = {};
const strength = (party) => party.reduce((n, m) => n + m.level, 0) / party.length;
const total = (t) => t.party.reduce((n, m) => n + m.level, 0);
for (const [constant, area] of found) {
  const entry = build(constant);
  const base = constant.replace(/_1$/, "");
  const tiers = [];
  if (constant.endsWith("_1")) for (let n = 2; blocks.has(`${base}_${n}`); n++) tiers.push(build(`${base}_${n}`).party);
  const later = tiers.filter((t) => strength(t) > strength(entry.party)).sort((a, b) => strength(a) - strength(b));
  (areas[area] ??= []).push(later.length ? { ...entry, tiers: later } : entry);
}
for (const list of Object.values(areas)) list.sort((a, b) => total(a) - total(b) || a.id.localeCompare(b.id));
const ordered = Object.fromEntries([...places].filter((p) => areas[p]).map((p) => [p, areas[p]]));
await writeFile("shared/data/hoenn-route-trainers.json", JSON.stringify({ provenance: { revision, note: "Every Emerald single-battle map trainer in each Hoenn location, built by scripts/build-hoenn-route-trainers.mjs" }, areas: ordered }, null, 1) + "\n");
const all = Object.values(ordered).flat();
console.log(`${all.length} trainers in ${Object.keys(ordered).length} places`);
console.log(Object.entries(ordered).map(([a, l]) => `${a.replace("hoenn-", "")} ${l.length}`).join(", "));
console.log("sections with no location:", [...unplaced].join("; ") || "none");
console.log("classes:", [...new Set(all.map((t) => t.class))].sort().join(" | "));
console.log("pics:", [...new Set(all.map((t) => t.sourcePic))].sort().join(" "));
