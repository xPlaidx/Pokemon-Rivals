// Generate Kanto route trainers and the rival from the pinned pret/pokefirered data.
// Usage: node scripts/import-trainers.mjs   (fetches raw files, cached in /tmp/rivals-trainers)
// After regenerating, run scripts/apply-kanto-movesets.mjs: this script writes level-up moves, that one adds the hand-picked FRLG sets.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const localSource = process.argv[2];
import { catalog } from "../shared/game-data.js";
import kanto from "../shared/data/kanto.json" with { type: "json" };

const revision = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982";
const raw = (file) =>
  `https://raw.githubusercontent.com/pret/pokefirered/${revision}/${file}`;
const cache = "/tmp/rivals-trainers";
mkdirSync(cache, { recursive: true });
const sources = [];
async function get(file) {
  const path = `${cache}/${file.replaceAll("/", "__")}`;
  // A local checkout of that revision: read its files (nothing is fetched).
  if (localSource) writeFileSync(path, readFileSync(`${localSource}/${file}`));
  if (!existsSync(path)) {
    const res = await fetch(raw(file));
    if (!res.ok) throw Error(`${file}: ${res.status}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  const buf = readFileSync(path);
  if (!sources.some((s) => s.file === file))
    sources.push({
      file,
      sha256: createHash("sha256").update(buf).digest("hex"),
    });
  return buf.toString("utf8");
}
const title = (s) =>
  s
    .toLowerCase()
    .replace(/(^|[ '\-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\{pkmn\}/gi, "Pokémon");
const norm = (s) => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

const trainersC = await get("src/data/trainers.h");
const partiesC = await get("src/data/trainer_parties.h");
const classC = await get("src/data/text/trainer_class_names.h");
const groups = JSON.parse(await get("data/maps/map_groups.json"));
// Event script name -> trainer constant (e.g. Route3_EventScript_Robin -> TRAINER_LASS_ROBIN).
const trainerScripts = new Map(
  [
    ...(await get("data/scripts/trainers.inc")).matchAll(
      /^(\w+)::\s*\n\s*trainerbattle_\w+\s+(TRAINER_\w+)/gm,
    ),
  ].map((m) => [m[1], m[2]]),
);
const classNames = Object.fromEntries(
  [...classC.matchAll(/\[(TRAINER_CLASS_\w+)\]\s*=\s*_\("([^"]+)"\)/g)].map(
    (m) => [m[1], title(m[2])],
  ),
);
const trainerDefs = {};
for (const m of trainersC.matchAll(
  /\[(TRAINER_\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g,
)) {
  const body = m[2];
  const pick = (re) => body.match(re)?.[1];
  trainerDefs[m[1]] = {
    cls: classNames[pick(/\.trainerClass\s*=\s*(\w+)/)] || "Trainer",
    name: title(pick(/\.trainerName\s*=\s*_\("([^"]*)"\)/) || ""),
    pic: pick(/\.trainerPic\s*=\s*TRAINER_PIC_(\w+)/)?.toLowerCase(),
    double: /\.doubleBattle\s*=\s*TRUE/.test(body),
    party: pick(/\.party\s*=\s*\w+\((\w+)\)/),
  };
}
const partyBlocks = Object.fromEntries(
  [...partiesC.matchAll(/static const struct \w+ (sParty_\w+)\[\] = \{((?:(?!static const)[\s\S])*?)\n\};/g)].map(
    (m) => [m[1], m[2]],
  ),
);
const missingSpecies = new Set();
function partyOf(name) {
  const body = partyBlocks[name];
  if (!body) return null;
  const mons = [];
  for (const m of body.matchAll(/\{([\s\S]*?)\n    \},?/g)) {
    const b = m[1];
    const lvl = Number(b.match(/\.lvl\s*=\s*(\d+)/)?.[1]);
    const sp = b.match(/\.species\s*=\s*SPECIES_(\w+)/)?.[1];
    if (!lvl || !sp) continue;
    const id = sp.toLowerCase().replaceAll("_", "");
    const species = catalog.pokemon[id];
    if (!species) {
      missingSpecies.add(sp);
      return null;
    }
    mons.push({ species: species.name, level: lvl });
  }
  return mons.length ? mons : null;
}

// Map constants -> directory names, then collect trainers from each map's scripts.
const dirs = Object.values(groups)
  .filter(Array.isArray)
  .flat()
  .filter((x) => typeof x === "string");
const dirByNorm = new Map(dirs.map((d) => [norm(d), d]));
const maxOf = (party) => Math.max(...party.map((m) => m.level));
const sumOf = (party) => party.reduce((n, m) => n + m.level, 0);
const areaTrainers = {};
// Buildings with trainers but no location of their own: the Rocket Hideout is under Celadon, and Silph Co. and the
// Fighting Dojo (Saffron has no town location in the game) are listed on Route 7, beside it.
const BUILDINGS = { "celadon-city": /^(CeladonCity_GameCorner$|RocketHideout_)/, "route-7": /^(SaffronCity_Dojo$|SilphCo_)/ };
// Classes with no portrait of their own in the app use the closest one.
const PIC_FALLBACK = { cool_couple: "cooltrainer_m", crush_kin: "black_belt", rocker: "hoenn_guitarist", scientist: "super_nerd", sis_and_bro: "swimmer_m", young_couple: "hoenn_young_couple" };
for (const area of kanto.areas) {
  const maps = area.id === "ss-anne"
    ? dirs.filter(d => /^SSAnne_/.test(d))
    : [...new Set(area.tables.map((t) => t.map)), ...dirs.filter((d) => BUILDINGS[area.id]?.test(d))];
  const found = new Map();
  for (const map of maps) {
    const dir = dirByNorm.get(norm(map.replace(/^MAP_/, "")));
    if (!dir) continue;
    let events;
    try {
      events = JSON.parse(await get(`data/maps/${dir}/map.json`)).object_events;
    } catch (error) {
      console.log("skip", dir, error.message);
      continue;
    }
    // Some maps define their trainers in their own scripts.inc.
    const local = new Map(trainerScripts);
    try {
      for (const t of (await get(`data/maps/${dir}/scripts.inc`)).matchAll(
        /^(\w+)::\s*\n\s*trainerbattle_\w+\s+(TRAINER_\w+)/gm,
      ))
        local.set(t[1], t[2]);
    } catch {}
    for (const event of events) {
      const constant = local.get(event.script);
      if (!constant || event.trainer_type === "TRAINER_TYPE_NONE") continue;
      const m = [null, constant];
      const def = trainerDefs[m[1]];
      if (!def || /RIVAL|CHAMPION/.test(m[1])) continue;
      const party = partyOf(def.party);
      if (!party) continue;
      found.set(m[1], {
        id: m[1].replace(/^TRAINER_/, "").toLowerCase().replaceAll("_", "-"),
        name: def.name,
        class: def.cls,
        pic: PIC_FALLBACK[def.pic] || def.pic,
        ...(def.double ? { double: true } : {}),
        party,
      });
    }
  }
  const all = [...found.values()].sort(
    (a, b) => sumOf(a.party) - sumOf(b.party) || a.id.localeCompare(b.id),
  );
  if (!all.length) continue;
  // Every trainer the cartridge places there, weakest first.
  areaTrainers[area.id] = all;
}

// Story battles the cartridge starts from a script rather than a trainer standing in the way.
const STORY = { cave: ["SUPER_NERD_MIGUEL"], "cerulean-city": ["TEAM_ROCKET_GRUNT_5"], "route-24": ["TEAM_ROCKET_GRUNT_6"], "celadon-city": ["BOSS_GIOVANNI"], "route-7": ["BOSS_GIOVANNI_2"] };
for (const [area, constants] of Object.entries(STORY))
  for (const constant of constants) {
    const def = trainerDefs[`TRAINER_${constant}`],
      party = def && partyOf(def.party);
    if (!party) throw Error(`Missing story trainer ${constant}`);
    const id = constant.toLowerCase().replaceAll("_", "-");
    const list = (areaTrainers[area] ??= []);
    if (!list.some((t) => t.id === id)) list.push({ id, name: def.name, class: def.cls, pic: PIC_FALLBACK[def.pic] || def.pic, party });
    list.sort((a, b) => sumOf(a.party) - sumOf(b.party) || a.id.localeCompare(b.id));
  }

// Gym leaders: [gym area, trainer constant, badge id, badge name, Trainer level, Pokédex catches].
const gymConfig = [
  ["pewter-gym", "LEADER_BROCK", "boulder", "Boulder", 3, 3],
  ["cerulean-gym", "LEADER_MISTY", "cascade", "Cascade", 6, 8],
  ["vermilion-gym", "LEADER_LT_SURGE", "thunder", "Thunder", 9, 14],
  ["celadon-gym", "LEADER_ERIKA", "rainbow", "Rainbow", 12, 20],
  ["fuchsia-gym", "LEADER_KOGA", "soul", "Soul", 16, 28],
  ["saffron-gym", "LEADER_SABRINA", "marsh", "Marsh", 20, 36],
  ["cinnabar-gym", "LEADER_BLAINE", "volcano", "Volcano", 24, 45],
  ["viridian-gym", "LEADER_GIOVANNI", "earth", "Earth", 28, 55],
];
const gyms = gymConfig.map(([area, key, badge, badgeName, minTrainerLevel, minDex], i) => {
  const def = trainerDefs[`TRAINER_${key}`],
    party = def && partyOf(def.party);
  if (!party) throw Error(`Missing gym leader ${key}`);
  return {
    id: area,
    area,
    badge,
    badgeName: `${badgeName} Badge`,
    number: i + 1,
    minTrainerLevel,
    minDex,
    class: "Gym Leader",
    name: def.name,
    pic: def.pic,
    party,
  };
});

// Gym trainers: the cartridge trainers inside each Gym, beaten once before the
// leader. Every Gym trainer on the cartridge, weakest first.
const gymTrainerConfig = [
  ["pewter-gym", "PewterCity_Gym", 1],
  ["cerulean-gym", "CeruleanCity_Gym", 2],
  ["vermilion-gym", "VermilionCity_Gym", 3],
  ["celadon-gym", "CeladonCity_Gym", 4],
  ["fuchsia-gym", "FuchsiaCity_Gym", 5],
  ["saffron-gym", "SaffronCity_Gym", 5],
  ["cinnabar-gym", "CinnabarIsland_Gym", 6],
  ["viridian-gym", "ViridianCity_Gym", 6],
];
const gymTrainers = {};
for (const [area, dir] of gymTrainerConfig) {
  const events = JSON.parse(await get(`data/maps/${dir}/map.json`)).object_events;
  const local = new Map(trainerScripts);
  for (const t of (await get(`data/maps/${dir}/scripts.inc`)).matchAll(
    /^(\w+)::\s*\n\s*trainerbattle_\w+\s+(TRAINER_\w+)/gm,
  ))
    local.set(t[1], t[2]);
  const found = new Map();
  for (const event of events) {
    const constant = local.get(event.script);
    if (!constant || event.trainer_type === "TRAINER_TYPE_NONE") continue;
    const def = trainerDefs[constant];
    if (!def || def.double || /LEADER|RIVAL|CHAMPION/.test(constant)) continue;
    const party = partyOf(def.party);
    if (!party) continue;
    found.set(constant, {
      id: constant.replace(/^TRAINER_/, "").toLowerCase().replaceAll("_", "-"),
      name: def.name,
      class: def.cls,
      pic: def.pic,
      party,
    });
  }
  const all = [...found.values()].sort(
    (a, b) => sumOf(a.party) - sumOf(b.party) || a.id.localeCompare(b.id),
  );
  gymTrainers[area] = all;
  console.log(area, `${all.length} on the cartridge`);
}

// The story ladder: the rival (his starter counters the player's), then the
// Elite Four and the Champion at the Pokémon League. Each step is won once, in order.
const rivalSteps = [
  ["rival-1", "route-22", "RIVAL_ROUTE22_EARLY", 3, 0],
  ["rival-2", "cerulean-city", "RIVAL_CERULEAN", 6, 1],
  ["rival-3", "ss-anne", "RIVAL_SS_ANNE", 9, 2],
  ["rival-4", "pokemon-tower", "RIVAL_POKEMON_TOWER", 13, 4],
  ["rival-5", "route-22", "RIVAL_ROUTE22_LATE", 26, 8],
];
const starters = ["BULBASAUR", "CHARMANDER", "SQUIRTLE"];
const rivalOf = (id, area, key, minTrainerLevel, minBadges, extra = {}) => {
  const parties = {};
  for (const s of starters) {
    const def = trainerDefs[`TRAINER_${key}_${s}`],
      party = def && partyOf(def.party);
    if (!party) throw Error(`Missing rival party ${key}_${s}`);
    parties[s.toLowerCase()] = party;
  }
  return {
    id,
    area,
    kind: "rival",
    minTrainerLevel,
    minBadges,
    class: "Rival",
    name: "Blue",
    pic: trainerDefs[`TRAINER_${key}_SQUIRTLE`].pic,
    parties,
    ...extra,
  };
};
const elite = [
  ["elite-lorelei", "ELITE_FOUR_LORELEI", 32],
  ["elite-bruno", "ELITE_FOUR_BRUNO", 33],
  ["elite-agatha", "ELITE_FOUR_AGATHA", 34],
  ["elite-lance", "ELITE_FOUR_LANCE", 35],
].map(([id, key, minTrainerLevel]) => {
  const def = trainerDefs[`TRAINER_${key}`],
    party = def && partyOf(def.party);
  if (!party) throw Error(`Missing Elite Four member ${key}`);
  return {
    id,
    area: "pokemon-league",
    kind: "elite",
    minTrainerLevel,
    minBadges: 8,
    class: "Elite Four",
    name: def.name,
    pic: def.pic,
    party,
  };
});
const rival = [
  ...rivalSteps.map((r) => rivalOf(...r)),
  ...elite,
  rivalOf("champion", "pokemon-league", "CHAMPION_FIRST", 36, 8, {
    kind: "champion",
    champion: true,
    class: "Champion",
  }),
];

const out = {
  notice:
    "Every Kanto route trainer the cartridge places in each location, and the rival, generated from pret/pokefirered with default level-up moves.",
  sources,
  areas: areaTrainers,
  gyms,
  gymTrainers,
  rival,
};
writeFileSync(
  new URL("../shared/data/trainers.json", import.meta.url),
  JSON.stringify(out, null, 1) + "\n",
);
console.log(
  `Trainers: ${Object.values(areaTrainers).flat().length} across ${Object.keys(areaTrainers).length} locations; ${gyms.length} gym leaders; ${rival.length} story fights`,
);
if (missingSpecies.size) console.log("Skipped parties with:", [...missingSpecies]);
