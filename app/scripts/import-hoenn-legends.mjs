// Emerald encounter levels; Rivals chooses fixed research approaches rather than roaming/puzzle maps.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const root = "../../work/pokeemerald",
  commit = execFileSync("git", ["-C", root, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected Emerald revision");
const defs = [
  [
    "Regirock",
    "DesertRuins",
    "hoenn-route-111",
    "Desert Ruins · Route 111",
    "The Desert Seal",
    7,
    ["Rock"],
  ],
  [
    "Regice",
    "IslandCave",
    "hoenn-route-105",
    "Island Cave · Route 105",
    "The Island Seal",
    7,
    ["Ice"],
  ],
  [
    "Registeel",
    "AncientTomb",
    "hoenn-route-120",
    "Ancient Tomb · Route 120",
    "The Ancient Seal",
    7,
    ["Steel"],
  ],
  [
    "Latias",
    null,
    "hoenn-route-110",
    "Route 110",
    "A Red Streak Across Hoenn",
    8,
    ["Dragon", "Psychic"],
    true,
  ],
  [
    "Latios",
    null,
    "hoenn-route-118",
    "Route 118",
    "A Blue Streak Across Hoenn",
    8,
    ["Dragon", "Psychic"],
    true,
  ],
  [
    "Groudon",
    "TerraCave_End",
    "hoenn-route-116",
    "Terra Cave · Route 116",
    "Land Beneath the Heat",
    8,
    ["Ground"],
    true,
  ],
  [
    "Kyogre",
    "MarineCave_End",
    "hoenn-route-127",
    "Marine Cave · Route 127",
    "Rain Over the Sea",
    8,
    ["Water"],
    true,
  ],
  [
    "Rayquaza",
    "SkyPillar_Top",
    "hoenn-sky-pillar",
    "Sky Pillar",
    "The Sky Above Hoenn",
    8,
    ["Dragon", "Flying"],
  ],
];
const sources = new Map(),
  quests = [];
for (const [
  species,
  map,
  area,
  location,
  title,
  minBadges,
  types,
  requiresChampion = false,
] of defs) {
  const path = map ? `data/maps/${map}/scripts.inc` : "src/roamer.c";
  const raw = await readFile(`${root}/${path}`, "utf8");
  sources.set(path, createHash("sha256").update(raw).digest("hex"));
  const level = map
    ? Number(
        raw.match(
          new RegExp(`setwildbattle SPECIES_${species.toUpperCase()}, (\\d+)`),
        )[1],
      )
    : Number(raw.match(/ROAMER->level = (\d+)/)[1]);
  quests.push({
    id: species.toLowerCase(),
    species,
    region: "hoenn",
    title,
    area,
    location,
    level,
    minBadges,
    types,
    requiresChampion,
    source: path,
  });
}
await writeFile(
  "shared/data/hoenn-legendaries.json",
  JSON.stringify(
    {
      commit,
      repository: "https://github.com/pret/pokeemerald",
      notice:
        "Levels are Emerald. Fixed quest approaches and gates are Rivals adaptations. No TV choice, roaming, cave movement, Regi puzzles or event-only encounters are emulated.",
      sources: [...sources].map(([path, sha256]) => ({ path, sha256 })),
      quests,
    },
    null,
    2,
  ) + "\n",
);
