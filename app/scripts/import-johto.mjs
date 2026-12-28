// Generate Johto expedition data (wild encounters, gyms, gym trainers, Elite Four,
// Champion, rival) from the pinned HeartGold decomp. Johto stays LOCKED; this only
// builds the backend data (shared/data/johto.json).
// Usage: node scripts/import-johto.mjs [/path/to/pokeheartgold]
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { catalog } from "../shared/game-data.js";

const source =
  process.argv[2] ||
  fileURLToPath(new URL("../work/decomps/pokeheartgold/", import.meta.url));
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: source,
  encoding: "utf8",
}).trim();
const sources = [];
function read(path) {
  const buf = readFileSync(join(source, path));
  if (!sources.some((s) => s.file === path))
    sources.push({
      file: path,
      sha256: createHash("sha256").update(buf).digest("hex"),
      url: `https://github.com/ctrl-cheeb-del/pokeheartgold/blob/${revision}/${path}`,
    });
  return buf.toString("utf8");
}

// ---- names -------------------------------------------------------------------
const NAME_FIX = {
  "Ss Aqua": "S.S. Aqua",
  "Mt Silver": "Mt. Silver",
  "Mt Mortar": "Mt. Mortar",
  "Mt Moon": "Mt. Moon",
  "Victory Road Jk": "Victory Road",
  "Mt Silver Cave": "Silver Cave",
  "Mt Mortar Area": "Mt. Mortar",
  "Dragons Den": "Dragon’s Den",
  "Digletts Cave": "Diglett’s Cave",
  "Lake Of Rage": "Lake of Rage",
  "Ruins Of Alph": "Ruins of Alph",
  "Cliff Edge Gate": "Cliff Edge Gate",
};
const small = new Set(["of", "the", "and"]);
function titleOf(constant) {
  const s = constant
    .toLowerCase()
    .split("_")
    .map((w, i) => (small.has(w) && i ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
  return NAME_FIX[s] || s;
}
const speciesName = (c) => {
  const id = c.replace("SPECIES_", "").toLowerCase().replaceAll("_", "");
  return { id, name: catalog.pokemon[id]?.name };
};
const properSpecies = (c) =>
  c
    .replace("SPECIES_", "")
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ")
    .replace(/^Nidoran F$/, "Nidoran-F")
    .replace(/^Nidoran M$/, "Nidoran-M");

// ---- map headers: encounter bank -> map section (the player-facing place) -------
const headers = read("src/data/map_headers.h");
const bankToSec = new Map();
for (const m of headers.matchAll(
  /\[(MAP_\w+)\]\s*=\s*\{([\s\S]*?)\n\s*\},/g,
)) {
  const bank = m[2].match(/\.wildEncounterBank\s*=\s*ENCDATA_(\w+)/)?.[1];
  const sec = m[2].match(/\.mapsec\s*=\s*MAPSEC_(\w+)/)?.[1];
  if (bank && sec && bank !== "NA" && !bankToSec.has(bank))
    bankToSec.set(bank, sec);
}

// ---- encounters --------------------------------------------------------------
const encFile = "files/fielddata/encountdata/gs_enc_data.json";
const enc = JSON.parse(read(encFile)).encounters;
const LAND_WEIGHTS = [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1];
const SURF_WEIGHTS = [60, 30, 5, 4, 1];
const ROD_WEIGHTS = [40, 30, 15, 10, 5]; // HGSS EncounterSlot_WildMonSlotRoll_Fishing: 40/30/15/10/5 for every rod
const SMASH_WEIGHTS = [80, 20]; // HGSS rock smash: roll >= 80 picks slot 1
const VERSIONS = ["HEARTGOLD", "SOULSILVER"];
const TIMES = ["morn", "day", "nite"];
const TIME_NAME = { morn: "morning", day: "day", nite: "night" };

function resolve(species, version, time) {
  let s = species;
  if (s && typeof s === "object" && !Array.isArray(s)) {
    if (TIMES.some((t) => t in s)) s = s[time];
    if (s && typeof s === "object") s = s[version];
  }
  return s;
}
const pick = (v, version) => (v && typeof v === "object" ? v[version] : v);
const lv = (l, version) => {
  const v = l && typeof l === "object" && version in l ? l[version] : l;
  if (typeof v === "number") return [v, v];
  return [pick(v.min, version), pick(v.max, version)];
};

const missing = new Map(); // species not yet in the Rivals roster -> where seen
function slotsFor(mons, weights, version, time, where) {
  return mons.flatMap((mon, i) => {
    const c = resolve(mon.species, version, time);
    if (!c) return [];
    const { id, name } = speciesName(c);
    const [minLevel, maxLevel] = lv(mon.level, version);
    if (!name) {
      const entry = missing.get(c) || { id, name: properSpecies(c), places: new Set() };
      entry.places.add(where);
      missing.set(c, entry);
    }
    return [{ species: name || properSpecies(c), minLevel, maxLevel, weight: weights[i] }];
  });
}
const sig = (slots) => JSON.stringify(slots);

// Journey order (map sections). Sections not listed append after, flagged postgame.
const KIND = (sec) =>
  /^ROUTE_/.test(sec)
    ? "Route"
    : /(TOWN|CITY|ISLAND)$/.test(sec) && !/(RUINS|CAVE)/.test(sec)
      ? "City / town"
      : "Landmark";
const ORDER = [
  "NEW_BARK_TOWN", "ROUTE_29", "CHERRYGROVE_CITY", "ROUTE_30", "ROUTE_31",
  "VIOLET_CITY", "SPROUT_TOWER", "VIOLET_GYM", "ROUTE_32", "RUINS_OF_ALPH",
  "UNION_CAVE", "ROUTE_33", "AZALEA_TOWN", "SLOWPOKE_WELL", "ILEX_FOREST",
  "AZALEA_GYM", "ROUTE_34", "GOLDENROD_CITY", "GOLDENROD_GYM", "ROUTE_35",
  "NATIONAL_PARK", "ROUTE_36", "ROUTE_37", "ECRUTEAK_CITY", "BURNED_TOWER",
  "BELL_TOWER", "ECRUTEAK_GYM", "ROUTE_38", "ROUTE_39", "OLIVINE_CITY",
  "OLIVINE_GYM", "ROUTE_40", "ROUTE_41", "WHIRL_ISLANDS", "CIANWOOD_CITY",
  "CIANWOOD_GYM", "ROUTE_42", "MT_MORTAR", "MAHOGANY_TOWN", "MAHOGANY_GYM",
  "LAKE_OF_RAGE", "ROUTE_43", "ROUTE_44", "ICE_PATH", "BLACKTHORN_CITY",
  "DRAGONS_DEN", "BLACKTHORN_GYM", "ROUTE_45", "ROUTE_46", "ROUTE_26",
  "ROUTE_27", "TOHJO_FALLS", "VICTORY_ROAD_JK", "INDIGO_PLATEAU",
];
const GYMS = [
  ["violet-gym", "Violet Gym", "VIOLET_CITY", "Falkner", "zephyr", "Zephyr Badge", "T22GYM", 20],
  ["azalea-gym", "Azalea Gym", "AZALEA_TOWN", "Bugsy", "hive", "Hive Badge", "T23GYM", 21],
  ["goldenrod-gym", "Goldenrod Gym", "GOLDENROD_CITY", "Whitney", "plain", "Plain Badge", "T25GYM", 30],
  ["ecruteak-gym", "Ecruteak Gym", "ECRUTEAK_CITY", "Morty", "fog", "Fog Badge", "T27GYM", 31],
  ["cianwood-gym", "Cianwood Gym", "CIANWOOD_CITY", "Chuck", "storm", "Storm Badge", "T24GYM", 34],
  ["olivine-gym", "Olivine Gym", "OLIVINE_CITY", "Jasmine", "mineral", "Mineral Badge", "T26GYM", 33],
  ["mahogany-gym", "Mahogany Gym", "MAHOGANY_TOWN", "Pryce", "glacier", "Glacier Badge", "T28GYM", 32],
  ["blackthorn-gym", "Blackthorn Gym", "BLACKTHORN_CITY", "Clair", "rising", "Rising Badge", "T30GYM", 35],
];
const gymSecs = new Map(GYMS.map((g) => [g[2], g]));

// Group encounter records by map section. Gym-named sections are optional extras.
const bySec = new Map();
for (const row of enc) {
  const sec = bankToSec.get(row.map);
  if (!sec) continue;
  if (!bySec.has(sec)) bySec.set(sec, []);
  bySec.get(sec).push(row);
}

function tablesForSection(sec) {
  const tables = [];
  for (const row of bySec.get(sec) || []) {
    const where = titleOf(sec);
    const add = (method, field, weights, perTime) => {
      if (!field?.rate || !field.mons?.length) return;
      for (const time of perTime ? TIMES : [null]) {
        const rows = VERSIONS.map((v) => ({
          v,
          slots: slotsFor(field.mons, weights, v, time ?? "day", where),
        }));
        if (!rows[0].slots.length && !rows[1].slots.length) continue;
        tables.push({
          version: "heartgold",
          time: time ? TIME_NAME[time] : "any",
          map: "MAP_" + row.map,
          method,
          encounterRate: field.rate,
          slots: rows[0].slots,
        });
        if (sig(rows[0].slots) !== sig(rows[1].slots))
          tables.push({
            version: "soulsilver",
            time: time ? TIME_NAME[time] : "any",
            map: "MAP_" + row.map,
            method,
            encounterRate: field.rate,
            slots: rows[1].slots,
          });
      }
    };
    add("land", row.land, LAND_WEIGHTS, true);
    add("surf", row.surf, SURF_WEIGHTS, false);
    add("rock-smash", row.rock_smash, SMASH_WEIGHTS, false);
    add("old-rod", row.fishing?.old_rod, ROD_WEIGHTS, false);
    add("good-rod", row.fishing?.good_rod, ROD_WEIGHTS, false);
    add("super-rod", row.fishing?.super_rod, ROD_WEIGHTS, false);
  }
  // Collapse identical morning/day/night tables into one "any" table.
  const out = [];
  const keyOf = (t) => [t.version, t.map, t.method, sig(t.slots)].join("|");
  const seen = new Map();
  for (const t of tables) {
    const k = keyOf(t);
    if (t.method === "land" && seen.has(k)) {
      const first = seen.get(k);
      first.times.push(t.time);
      continue;
    }
    const entry = { t, times: [t.time] };
    if (t.method === "land") seen.set(k, entry.t && entry);
    out.push(entry);
  }
  return out.map(({ t, times }) => {
    if (t.method === "land")
      t.time = times.length === 3 ? "any" : times.length === 1 ? times[0] : times.join("+");
    return t;
  });
}

const areas = [];
const addArea = (sec, id, name, kind, badges, art, postgame = false) => {
  const tables = tablesForSection(sec);
  const slots = tables.flatMap((t) => t.slots);
  const methods = [...new Set(tables.map((t) => t.method))];
  areas.push({
    id,
    name,
    kind,
    region: "johto",
    order: areas.length + 1,
    badges,
    ...(postgame ? { postgame: true, ...(KANTO_SEC.test(sec) ? { subregion: "kanto" } : {}) } : {}),
    art,
    tables,
    methods,
    defaultMethod: methods[0] ?? null,
    minLevel: slots.length ? Math.min(...slots.map((s) => s.minLevel)) : null,
    maxLevel: slots.length ? Math.max(...slots.map((s) => s.maxLevel)) : null,
  });
};
const usedSecs = new Set();
let badgesEarned = 0;
const artFor = (sec) =>
  /ISLAND|WHIRL|LIGHTHOUSE|CIANWOOD|OLIVINE|ROUTE_(40|41)/.test(sec)
    ? "coast"
    : /CAVE|UNION|TOWER|RUINS|PATH|DEN|WELL|FALLS|VICTORY|MORTAR/.test(sec)
      ? "cave"
      : "forest";
for (const sec of ORDER) {
  usedSecs.add(sec);
  if (/_GYM$/.test(sec)) {
    const g = GYMS.find((x) => x[0].split("-")[0].toUpperCase() === sec.split("_")[0]);
    addArea(sec, g[0], g[1], "Landmark", badgesEarned, "forest");
    badgesEarned++;
    continue;
  }
  if (sec === "INDIGO_PLATEAU") {
    addArea(sec, "johto-pokemon-league", "Pokémon League", "Landmark", 8, "cave");
    continue;
  }
  addArea(sec, "johto-" + sec.toLowerCase().replaceAll("_", "-"), titleOf(sec), KIND(sec), badgesEarned, artFor(sec));
}
// Remaining sections with wild encounters (Kanto postgame, etc.) come after, in file order.
const leftovers = [...bySec.keys()].filter((s) => !usedSecs.has(s));
const KANTO_SEC = /^(ROUTE_(1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|24|25)|MT_MOON|SEAFOAM_ISLANDS|PALLET_TOWN|VIRIDIAN_CITY|CERULEAN_CITY|VERMILION_CITY|CELADON_CITY|FUCHSIA_CITY|CINNABAR_ISLAND|ROCK_TUNNEL|DIGLETTS_CAVE|VIRIDIAN_FOREST|CERULEAN_CAVE|VICTORY_ROAD)$/;
for (const sec of leftovers)
  addArea(sec, "johto-" + sec.toLowerCase().replaceAll("_", "-"), titleOf(sec), KIND(sec), 8, artFor(sec), true);

// ---- trainers ------------------------------------------------------------------
const trFile = "files/poketool/trainer/trainers.json";
const trainers = JSON.parse(read(trFile)).trainers;
const trConst = new Map(
  [...read("include/constants/trainers.h").matchAll(/#define (TRAINER_\w+)\s+(\d+)/g)].map((m) => [m[1], +m[2]]),
);
const cleanName = (n) => n.replace("{TRNAME}", "").trim();
const classTitle = (c) =>
  c
    .replace("TRAINERCLASS_", "")
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ")
    .replace("Pkmn Trainer", "Trainer")
    .replace("Leader ", "")
    .replace("Elite Four ", "");
const partyOf = (t) =>
  t.party.map((p) => {
    const c = p.species;
    const { name } = speciesName(c);
    if (!name) {
      const e = missing.get(c) || { id: speciesName(c).id, name: properSpecies(c), places: new Set() };
      e.places.add("trainer: " + cleanName(t.name));
      missing.set(c, e);
    }
    return {
      species: name || properSpecies(c),
      level: p.level,
      ...(p.item && p.item !== "ITEM_NONE" ? { item: p.item.replace("ITEM_", "").toLowerCase() } : {}),
      moves: (p.moves || []).map((m) => m.replace("MOVE_", "").toLowerCase()),
    };
  });
const gyms = GYMS.map(([id, , , leader, badge, badgeName, , index], i) => ({
  id,
  area: id,
  badge,
  badgeName,
  number: i + 1,
  class: "Gym Leader",
  name: leader,
  trainerIndex: index,
  party: partyOf(trainers[index]),
}));
const gymTrainers = {};
const zoneDir = join(source, "files/fielddata/eventdata/zone_event");
const zoneFiles = execFileSync("ls", [zoneDir], { encoding: "utf8" }).split("\n");
for (const [id, , , , , , zone] of GYMS) {
  const seen = new Set();
  gymTrainers[id] = zoneFiles
    .filter((f) => new RegExp(`_${zone}\\d+\\.json$`).test(f))
    .flatMap((f) => JSON.parse(read("files/fielddata/eventdata/zone_event/" + f)).objects)
    .map((o) => String(o.scriptId ?? "").match(/std_trainer\((TRAINER_\w+)\)/)?.[1])
    .filter((c) => c && !seen.has(c) && seen.add(c))
    .map((c) => {
      const index = trConst.get(c);
      const t = trainers[index];
      return {
        id: c.toLowerCase(),
        trainerIndex: index,
        class: classTitle(t.class),
        name: cleanName(t.name),
        party: partyOf(t),
      };
    });
}
const named = (cls, name, index) => ({
  trainerIndex: index,
  class: classTitle(trainers[index].class),
  name,
  party: partyOf(trainers[index]),
});
const eliteFour = [
  named("", "Will", 245),
  named("", "Koga", 247),
  named("", "Bruno", 418),
  named("", "Karen", 246),
];
const champion = named("", "Lance", 244);
// Silver (rival): every cartridge entry, in trainer-table order; the player's starter picks a variant.
const rival = trainers
  .map((t, index) => ({ t, index }))
  .filter(({ t, index }) => t.class === "TRAINERCLASS_RIVAL" && cleanName(t.name) === "Silver" && index < 500)
  .map(({ t, index }) => ({ trainerIndex: index, class: "Rival", name: "Silver", party: partyOf(t) }));
// Kanto leaders as fought in HeartGold's postgame.
const kantoLeaders = [253, 254, 255, 256, 257, 258, 259, 261].map((index) => named("", cleanName(trainers[index].name), index));

const rosterNeeds = [...missing.values()]
  .map((m) => ({ species: m.name, places: [...m.places].sort().slice(0, 6), placeCount: m.places.size }))
  .sort((a, b) => a.species.localeCompare(b.species));

const data = {
  notice:
    "HeartGold/SoulSilver wild encounter slots for Johto (SoulSilver tables are added where they differ; morning/day/night tables collapse into time:\"any\" when identical), the eight Johto Gyms, their trainers, the Elite Four, Lance, Silver and the postgame Kanto leaders. Johto is LOCKED in the app: this data is not used by any live feature yet. Slot weights are the cartridge's standard slot rates (not stored in the decomp data). Species outside the current 151-Pokémon roster keep their cartridge names and are listed in rosterNeeds.",
  region: { id: "johto", name: "Johto", generation: "Gen II", game: "HeartGold / SoulSilver" },
  areas,
  gyms,
  gymTrainers,
  eliteFour,
  champion,
  rival,
  kantoLeaders,
  rosterNeeds,
  sources: [
    ...sources,
  ].map((s) => ({ version: "heartgold+soulsilver", ...s })),
};
writeFileSync(
  new URL("../shared/data/johto.json", import.meta.url),
  JSON.stringify(data, null, 2) + "\n",
);
console.log(
  `Johto: ${areas.length} destinations (${areas.filter((a) => a.tables.length).length} with wild encounters), ${gyms.length} gyms, ${Object.values(gymTrainers).flat().length} gym trainers, ${rosterNeeds.length} species outside the roster`,
);
console.log("Leftover sections:", leftovers.join(", "));
console.log("Sections with no HGSS header:", ORDER.filter((s) => !bySec.has(s) && !/_GYM$/.test(s)).join(", "));
