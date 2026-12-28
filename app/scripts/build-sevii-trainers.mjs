// Generate the Sevii Islands post-game trainers (Kanto) from the pinned pret/pokefirered data.
// Usage: node scripts/build-sevii-trainers.mjs [path to a local pokefirered checkout of that revision]
// Same parsing as import-trainers.mjs, but over every Sevii map; all of them stand in one location, "sevii-islands".
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { catalog } from "../shared/game-data.js";

const localSource = process.argv[2];
const revision = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982";
const raw = (file) => `https://raw.githubusercontent.com/pret/pokefirered/${revision}/${file}`;
const cache = "/tmp/rivals-sevii";
mkdirSync(cache, { recursive: true });
const sources = [];
async function get(file) {
  const path = `${cache}/${file.replaceAll("/", "__")}`;
  if (localSource && !existsSync(path)) writeFileSync(path, readFileSync(`${localSource}/${file}`));
  if (!existsSync(path)) {
    const res = await fetch(raw(file));
    if (!res.ok) throw Error(`${file}: ${res.status}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  const buf = readFileSync(path);
  if (!sources.some((s) => s.file === file)) sources.push({ file, sha256: createHash("sha256").update(buf).digest("hex") });
  return buf.toString("utf8");
}
const title = (s) => s.toLowerCase().replace(/(^|[ '\-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\{pkmn\}/gi, "Pokémon");

const trainersC = await get("src/data/trainers.h");
const partiesC = await get("src/data/trainer_parties.h");
const classC = await get("src/data/text/trainer_class_names.h");
const groups = JSON.parse(await get("data/maps/map_groups.json"));
const trainerScripts = new Map([...(await get("data/scripts/trainers.inc")).matchAll(/^(\w+)::\s*\n\s*trainerbattle_\w+\s+(TRAINER_\w+)/gm)].map((m) => [m[1], m[2]]));
const classNames = Object.fromEntries([...classC.matchAll(/\[(TRAINER_CLASS_\w+)\]\s*=\s*_\("([^"]+)"\)/g)].map((m) => [m[1], title(m[2])]));
const trainerDefs = {};
for (const m of trainersC.matchAll(/\[(TRAINER_\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)) {
  const body = m[2], pick = (re) => body.match(re)?.[1];
  trainerDefs[m[1]] = {
    cls: classNames[pick(/\.trainerClass\s*=\s*(\w+)/)] || "Trainer",
    name: title(pick(/\.trainerName\s*=\s*_\("([^"]*)"\)/) || ""),
    pic: pick(/\.trainerPic\s*=\s*TRAINER_PIC_(\w+)/)?.toLowerCase(),
    double: /\.doubleBattle\s*=\s*TRUE/.test(body),
    party: pick(/\.party\s*=\s*\w+\((\w+)\)/),
  };
}
const partyBlocks = Object.fromEntries([...partiesC.matchAll(/static const struct \w+ (sParty_\w+)\[\] = \{((?:(?!static const)[\s\S])*?)\n\};/g)].map((m) => [m[1], m[2]]));
const missingSpecies = new Set();
function partyOf(name) {
  const body = partyBlocks[name];
  if (!body) return null;
  const mons = [];
  for (const m of body.matchAll(/\{([\s\S]*?)\n    \},?/g)) {
    const lvl = Number(m[1].match(/\.lvl\s*=\s*(\d+)/)?.[1]), sp = m[1].match(/\.species\s*=\s*SPECIES_(\w+)/)?.[1];
    if (!lvl || !sp) continue;
    const species = catalog.pokemon[sp.toLowerCase().replaceAll("_", "")];
    if (!species) { missingSpecies.add(sp); return null; }
    mons.push({ species: species.name, level: lvl });
  }
  return mons.length ? mons : null;
}
const sumOf = (party) => party.reduce((n, m) => n + m.level, 0);
// Classes with no Kanto portrait in the app use the closest Emerald (or earlier Kanto) one.
const PIC_FALLBACK = {
  cool_couple: "cooltrainer_m", crush_kin: "black_belt", crush_girl: "black_belt", rocker: "hoenn_guitarist", scientist: "super_nerd",
  sis_and_bro: "swimmer_m", young_couple: "hoenn_young_couple", painter: "hoenn_pokefan_f", pokemon_breeder: "hoenn_pokemon_breeder_f",
  ruin_maniac: "hoenn_ruin_maniac", pokemon_ranger_f: "hoenn_pokemon_ranger_f", pokemon_ranger_m: "hoenn_pokemon_ranger_m",
  aroma_lady: "hoenn_aroma_lady", lady: "hoenn_lady", rocket_grunt_f: "rocket_grunt_m", tuber_f: "hoenn_tuber_f", psychic_f: "hoenn_psychic_f",
};

// Every map of the Sevii Islands and the dungeons on them (Trainer Tower and Navel Rock hold no map trainers).
const SEVII = /^(OneIsland|TwoIsland|ThreeIsland|FourIsland|FiveIsland|SixIsland|SevenIsland|MtEmber|Prototype_SeviiIsle)/;
const PLACE = [
  [/^MtEmber/, "Mt. Ember"], [/^OneIsland_KindleRoad/, "Kindle Road"], [/^OneIsland_TreasureBeach/, "Treasure Beach"],
  [/^OneIsland/, "One Island"], [/^TwoIsland_CapeBrink/, "Cape Brink"], [/^TwoIsland/, "Two Island"],
  [/^ThreeIsland_BerryForest/, "Berry Forest"], [/^ThreeIsland_BondBridge/, "Bond Bridge"], [/^ThreeIsland_DunsparceTunnel/, "Dunsparce Tunnel"],
  [/^ThreeIsland/, "Three Island"], [/^FourIsland_IcefallCave/, "Icefall Cave"], [/^FourIsland/, "Four Island"],
  [/^FiveIsland_RocketWarehouse/, "Rocket Warehouse"], [/^FiveIsland_LostCave/, "Lost Cave"], [/^FiveIsland_ResortGorgeous/, "Resort Gorgeous"],
  [/^FiveIsland_WaterLabyrinth/, "Water Labyrinth"], [/^FiveIsland_Meadow/, "Five Isle Meadow"], [/^FiveIsland_MemorialPillar/, "Memorial Pillar"],
  [/^FiveIsland/, "Five Island"], [/^SixIsland_OutcastIsland/, "Outcast Island"], [/^SixIsland_GreenPath/, "Green Path"], [/^SixIsland_WaterPath/, "Water Path"],
  [/^SixIsland_RuinValley/, "Ruin Valley"], [/^SixIsland_PatternBush/, "Pattern Bush"], [/^SixIsland_AlteringCave/, "Altering Cave"],
  [/^SixIsland_DottedHole/, "Dotted Hole"], [/^SixIsland/, "Six Island"], [/^SevenIsland_TanobyRuins/, "Tanoby Ruins"],
  [/^SevenIsland_SevaultCanyon/, "Sevault Canyon"], [/^SevenIsland_TrainerTower/, "Trainer Tower"], [/^SevenIsland/, "Seven Island"],
];
const dirs = Object.values(groups).filter(Array.isArray).flat().filter((x) => typeof x === "string" && SEVII.test(x));
const found = new Map();
for (const dir of [...new Set(dirs)]) {
  let events;
  try { events = JSON.parse(await get(`data/maps/${dir}/map.json`)).object_events; } catch (error) { console.log("skip", dir, error.message); continue; }
  const local = new Map(trainerScripts);
  try { for (const t of (await get(`data/maps/${dir}/scripts.inc`)).matchAll(/^(\w+)::\s*\n\s*trainerbattle_\w+\s+(TRAINER_\w+)/gm)) local.set(t[1], t[2]); } catch {}
  for (const event of events) {
    const constant = local.get(event.script);
    if (!constant || event.trainer_type === "TRAINER_TYPE_NONE") continue;
    const def = trainerDefs[constant];
    if (!def || /RIVAL|CHAMPION/.test(constant)) continue;
    const party = partyOf(def.party);
    if (!party) { console.log("no party", constant); continue; }
    found.set(constant, {
      id: "sevii-" + constant.replace(/^TRAINER_/, "").toLowerCase().replaceAll("_", "-"),
      name: def.name, class: def.cls, pic: PIC_FALLBACK[def.pic] || def.pic,
      ...(def.double ? { double: true } : {}),
      place: PLACE.find(([re]) => re.test(dir))?.[1] || "Sevii Islands",
      requiresChampion: true,
      party,
    });
  }
}
// Weakest first, like every other Kanto place.
const all = [...found.values()].sort((a, b) => sumOf(a.party) - sumOf(b.party) || a.id.localeCompare(b.id));
const out = {
  notice: "Every trainer standing in the FireRed/LeafGreen Sevii Islands maps (One to Seven Island, their routes and dungeons), generated from pret/pokefirered with default level-up moves. They all stand in one location, \"sevii-islands\", and wait for the Kanto Champion.",
  sources,
  areas: { "sevii-islands": all },
};
writeFileSync(new URL("../shared/data/sevii-trainers.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`${all.length} Sevii trainers`, missingSpecies.size ? `missing species: ${[...missingSpecies]}` : "");
const byPlace = {}; for (const t of all) byPlace[t.place] = (byPlace[t.place] || 0) + 1; console.log(byPlace);
console.log("classes:", [...new Set(all.map((t) => t.class))].join(", "));
console.log("pics:", [...new Set(all.map((t) => t.pic))].join(", "));
console.log("levels", Math.min(...all.map((t) => t.party[0].level)), Math.max(...all.flatMap((t) => t.party.map((m) => m.level))));
