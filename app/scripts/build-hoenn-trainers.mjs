import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { speciesData } from "../shared/game-data.js";
import { NATURES, STAT_KEYS } from "../shared/individuals.js";
const source = "../../work/pokeemerald";
const revision = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
if (revision !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected Emerald source revision");
const h = JSON.parse(await readFile("shared/data/hoenn.json"));
const inputs = {};
function input(path) {
  const value = execFileSync("git", ["-C", source, "show", `HEAD:${path}`], {
    encoding: "utf8",
  });
  inputs[path] = createHash("sha256").update(value).digest("hex");
  return value;
}
const headers = input("src/data/trainers.h");
const parties = new Map(
  [
    ...input("src/data/trainer_parties.h").matchAll(
      /static const struct \w+ (sParty_\w+)\[\] = \{([\s\S]*?)\n\};/g,
    ),
  ].map((m) => [m[1], m[2]]),
);
const names = new Map(
  [
    ...input("src/data/text/species_names.h").matchAll(
      /\[SPECIES_(\w+)\]\s*=\s*_\("([^"]*)"\)/g,
    ),
  ].map((m) => [m[1], m[2]]),
);
const chars = new Map(
  [...input("charmap.txt").matchAll(/^'([^']+)'\s*=\s*([\dA-F]{2})\s*$/gm)].map(
    (m) => [m[1], parseInt(m[2], 16)],
  ),
);
input("src/battle_main.c");
input("src/pokemon.c");
function textHash(text) {
  return [...text].reduce((sum, char) => {
    if (!chars.has(char)) throw Error("Unsupported source character " + char);
    return sum + chars.get(char);
  }, 0);
}
const blocks = new Map(
  [...headers.matchAll(/\[TRAINER_(\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)].map(
    (m) => [m[1].toLowerCase(), m[2]],
  ),
);
const id = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function trainer(t, kind, constant = t.id) {
  const body = blocks.get(constant.toLowerCase());
  if (!body) throw Error("Missing trainer " + constant);
  const pic = body.match(/trainerPic = TRAINER_PIC_(\w+)/)[1].toLowerCase();
  const items = [
    ...(body.match(/\.items = \{([^}]*)\}/)?.[1] || "").matchAll(/ITEM_(\w+)/g),
  ]
    .map((m) => id(m[1]))
    .filter((x) => x !== "none");
  const sourceParty = parties.get(body.match(/\.party = \w+\((\w+)\)/)?.[1]);
  const rows = [
    ...(sourceParty || "").matchAll(
      /\.iv = (\d+),\s*\.lvl = (\d+),\s*\.species = SPECIES_(\w+)/g,
    ),
  ];
  if (rows.length !== t.party.length)
    throw Error("Source party mismatch " + constant);
  const name = body.match(/\.trainerName = _\("([^"]*)"\)/)?.[1];
  let hash = 0;
  const low = /\.doubleBattle = TRUE/.test(body)
    ? 0x80
    : /F_TRAINER_FEMALE/.test(body)
      ? 0x78
      : 0x88;
  return {
    ...t,
    id: "hoenn-" + t.id,
    region: "hoenn",
    kind,
    pic: "hoenn_" + pic,
    sourcePic: pic,
    items,
    party: t.party.map((m, i) => {
      const row = rows[i],
        data = speciesData(m.species);
      if (Number(row[2]) !== m.level || id(names.get(row[3])) !== data.id)
        throw Error("Source species/level mismatch " + constant);
      // CreateNPCTrainerParty accumulates trainer + species name bytes across the
      // party, then CreateMon derives nature, gender and ability from this PID.
      hash += textHash(name) + textHash(names.get(row[3]));
      const personality = ((hash << 8) + low) >>> 0,
        iv = Math.floor((Number(row[1]) * 31) / 255);
      const threshold = data.genderThreshold ?? 255,
        abilitySlot = personality & 1;
      return {
        ...m,
        personality,
        nature: NATURES[personality % 25],
        gender:
          threshold === 255
            ? "N"
            : threshold === 254
              ? "F"
              : low < threshold
                ? "F"
                : "M",
        abilitySlot,
        ability: data.abilities[abilitySlot] || data.abilities[0],
        ivs: Object.fromEntries(STAT_KEYS.map((k) => [k, iv])),
        evs: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
        ...(m.moves?.length
          ? {
              moveIds: m.moves.map((move) =>
                id(move) === "faintattack" ? "feintattack" : id(move),
              ),
            }
          : {}),
        ...(m.item ? { heldItem: id(m.item) } : {}),
      };
    }),
  };
}
const constants = [
  "roxanne_1",
  "brawly_1",
  "wattson_1",
  "flannery_1",
  "norman_1",
  "winona_1",
  "tate_and_liza_1",
  "juan_1",
];
const gyms = h.gyms.map((g, i) => ({
  ...trainer(g, "gym", constants[i]),
  id: g.id,
}));
const gymTrainers = Object.fromEntries(
  Object.entries(h.gymTrainers).map(([g, ts]) => [
    g,
    ts.map((t) => trainer(t, "gymtrainer")),
  ]),
);
const stages = [
  ["route_103", "hoenn-route-103", 0],
  ["rustboro", "hoenn-rustboro-city", 0],
  ["route_110", "hoenn-route-110", 2],
  ["route_119", "hoenn-route-119", 5],
  ["lilycove", "hoenn-lilycove-city", 6],
];
const rivals = stages.map(([stage, area, minBadges], i) => {
  const variants = {};
  for (const starter of ["treecko", "torchic", "mudkip"])
    variants[starter] = trainer(
      h.rival.find((r) => r.id === `may_${stage}_${starter}`),
      "rival",
    );
  return {
    ...variants.treecko,
    id: `rival-hoenn-${i + 1}`,
    area,
    minBadges,
    parties: Object.fromEntries(
      Object.entries(variants).map(([s, t]) => [s, t.party]),
    ),
  };
});
const wally = (key, area, minBadges) => ({
  ...trainer(
    h.rival.find((r) => r.id === key),
    "rival",
  ),
  area,
  minBadges,
});
const before = [
  rivals[0],
  rivals[1],
  wally("wally_mauville", "hoenn-mauville-city", 2),
  ...rivals.slice(2),
  wally("wally_vr_1", "hoenn-victory-road", 8),
];
const league = [
  ...h.eliteFour.map((t) => trainer(t, "elite")),
  { ...trainer(h.champion, "champion"), id: "champion-hoenn" },
].map((t) => ({ ...t, area: "hoenn-pokemon-league", minBadges: 8 }));
const steven = {
  ...trainer(h.steven, "rival"),
  area: "hoenn-meteor-falls",
  minBadges: 8,
};
await writeFile(
  "shared/data/hoenn-trainers.json",
  JSON.stringify(
    {
      provenance: {
        revision,
        inputs,
        trainerAttributes:
          "CreateNPCTrainerParty in battle_main.c and CreateBoxMon in pokemon.c; original fixed IVs, zero EVs and personality-derived nature/gender/ability. Tate/Liza retain their source personality while battles use Rivals singles.",
      },
      gyms,
      gymTrainers,
      rival: before,
      league,
      post: [steven],
    },
    null,
    2,
  ) + "\n",
);
