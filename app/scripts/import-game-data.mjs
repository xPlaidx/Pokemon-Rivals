// Reproducible factual catalog. No Pokémon Database prose, HTML or artwork is copied.
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Dex } from "@pkmn/sim";
const source = process.argv[2];
// Optional: `node scripts/import-game-data.mjs <pokeemerald> 152-386 gen3-later` writes only that national-number
// range to shared/data/gen3-later.json (Johto and Hoenn species, kept out of the live catalog until the region opens).
const [rangeFrom, rangeTo] = (process.argv[3] || "1-151").split("-").map(Number);
const outName = process.argv[4] || "gen3";
const later = outName !== "gen3";
if (!source)
  throw Error(
    "Usage: node scripts/import-game-data.mjs /path/to/pinned/pokeemerald",
  );
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: source,
  encoding: "utf8",
}).trim();
const expected = "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881";
if (revision !== expected) throw Error("Unexpected Emerald revision");
const pokemonPath = "src/data/pokemon/";
const files = [
  ...[
    "level_up_learnsets",
    "evolution",
    "species_info",
    "tmhm_learnsets",
    "tutor_learnsets",
    "egg_moves",
  ].map((name) => pokemonPath + name + ".h"),
  "src/data/battle_moves.h",
  "include/constants/moves.h",
];
const read = (name) =>
  execFileSync("git", ["show", `HEAD:${name}`], {
    cwd: source,
    encoding: "utf8",
  });
const inputs = files.map(read);
const dex = Dex.mod("gen3");
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const speciesKey = (s) => key(s.replace("♀", "f").replace("♂", "m"));
const engineMoves = new Map(
  dex.moves
    .all()
    .filter((m) => m.num > 0)
    .map((m) => [m.num, m]),
);
const moveIds = new Map(
  [...inputs[7].matchAll(/^#define MOVE_(\w+) (\d+)$/gm)]
    .filter(([, , n]) => Number(n) > 0)
    .map(([, token, n]) => [token, engineMoves.get(Number(n))?.id]),
);
const moveId = (token) => {
  const id = moveIds.get(token);
  if (!id) throw Error("Unknown Emerald move " + token);
  return id;
};
const typeName = (type) => type[0] + type.slice(1).toLowerCase();
const physicalTypes = new Set([
  "Normal",
  "Fighting",
  "Flying",
  "Poison",
  "Ground",
  "Rock",
  "Bug",
  "Ghost",
  "Steel",
]);
const statFields = {
  hp: "HP",
  atk: "Attack",
  def: "Defense",
  spa: "SpAttack",
  spd: "SpDefense",
  spe: "Speed",
};
const machine = Object.fromEntries(
  [
    ...inputs[3].matchAll(
      /\[SPECIES_(\w+)\] = \{ \.learnset = \{([\s\S]*?)\} \}/g,
    ),
  ].map(([, species, body]) => [
    key(species),
    [...body.matchAll(/\.(\w+) = TRUE/g)].map(([, token]) => moveId(token)),
  ]),
);
const tutor = Object.fromEntries(
  [...inputs[4].matchAll(/\[SPECIES_(\w+)\]\s*=\s*\(([^;]*?)\),/g)].map(
    ([, species, body]) => [
      key(species),
      [...body.matchAll(/TUTOR\(MOVE_(\w+)\)/g)].map(([, token]) =>
        moveId(token),
      ),
    ],
  ),
);
const egg = Object.fromEntries(
  [...inputs[5].matchAll(/egg_moves\(([A-Z0-9_]+),([^)]*)\)/g)].map(
    ([, species, body]) => [
      key(species),
      [...body.matchAll(/MOVE_(\w+)/g)].map(([, token]) => moveId(token)),
    ],
  ),
);
const learnsets = Object.fromEntries(
  [...inputs[0].matchAll(/s(\w+)LevelUpLearnset\[\] = \{([\s\S]*?)\};/g)].map(
    ([, name, body]) => [
      key(name),
      [...body.matchAll(/LEVEL_UP_MOVE\(\s*(\d+), MOVE_(\w+)\)/g)].map(
        ([, level, move]) => ({ level: Number(level), move: moveId(move) }),
      ),
    ],
  ),
);
const evoBlocks = Object.fromEntries(
  [
    ...inputs[1].matchAll(
      /\[SPECIES_(\w+)\]\s*=\s*\{([\s\S]*?)\},(?=\s*\[|\s*\};)/g,
    ),
  ].map(([, name, body]) => [
    key(name),
    [...body.matchAll(/\{(EVO_\w+),\s*([^,]+),\s*SPECIES_(\w+)\}/g)].map(
      ([, method, parameter, target]) => ({
        method: method.slice(4).toLowerCase(),
        parameter: parameter
          .trim()
          .replace(/^ITEM_/, "")
          .toLowerCase(),
        target: key(target),
      }),
    ),
  ]),
);
const info = Object.fromEntries(
  [
    ...inputs[2].matchAll(/\[SPECIES_(\w+)\]\s*=\s*\{\n([\s\S]*?)\n    \},?\n/g),
  ].map(([, name, body]) => [key(name), body]),
);
const roster = dex.species
  .all()
  .filter((s) => s.num >= rangeFrom && s.num <= rangeTo && !s.forme);
const all = new Map(dex.species.all().map((s) => [speciesKey(s.name), s]));
const moves = Object.fromEntries(
  [...inputs[6].matchAll(/\[MOVE_(\w+)\]\s*=\s*\{([^}]+)\}/g)]
    .filter(([, token]) => token !== "NONE")
    .map(([, token, body]) => {
      const id = moveId(token);
      const engineMove = dex.moves.get(id);
      const name = engineMove.name;
      const field = (name) =>
        body.match(new RegExp(`\\.${name}\\s*=\\s*([^,]+)`))[1].trim();
      const power = Number(field("power"));
      const typeToken = field("type").slice(5);
      const type = typeToken === "MYSTERY" ? "???" : typeName(typeToken);
      return [
        id,
        {
          id,
          name,
          type,
          category:
            power === 0
              ? "Status"
              : physicalTypes.has(type)
                ? "Physical"
                : "Special",
          power: engineMove.basePower === 0 && power > 0 ? 0 : power,
          cartridgePower: power,
          accuracy: Number(field("accuracy")) || true,
          pp: Number(field("pp")),
          priority: Number(field("priority")),
          effect: field("effect"),
          secondaryEffectChance: Number(field("secondaryEffectChance")),
          target: field("target"),
          flags: field("flags").split(" | "),
        },
      ];
    }),
);
const abilities = {},
  items = {};
const pokemon = {};
for (const s of roster) {
  const k = speciesKey(s.name),
    body = info[k];
  const levelUp = learnsets[k];
  if (!levelUp?.length || !body)
    throw Error(`Missing Emerald record: ${s.name}`);
  const num = (field) => {
    const value = body.match(new RegExp(`\\.${field}\\s*=\\s*(\\w+)`))?.[1];
    return value === "STANDARD_FRIENDSHIP" ? 70 : Number(value);
  };
  const genderToken = body.match(/\.genderRatio\s*=\s*([^,]+)/)[1].trim();
  const genderPercent = genderToken.match(/^PERCENT_FEMALE\(([\d.]+)\)$/);
  const genderThreshold = genderPercent
    ? Math.min(254, Math.floor((Number(genderPercent[1]) * 255) / 100))
    : { MON_MALE: 0, MON_FEMALE: 254, MON_GENDERLESS: 255 }[genderToken];
  if (genderThreshold === undefined)
    throw Error(`Unknown gender ratio for ${s.name}`);
  const methods = new Map();
  for (const [method, ids] of [
    ["level", levelUp.map((entry) => entry.move)],
    ["machine", machine[k] || []],
    ["tutor", tutor[k] || []],
    ["egg", egg[k] || []],
  ]) {
    for (const id of new Set(ids)) {
      if (!moves[id]) throw Error(`Missing Emerald move ${id}`);
      if (!methods.has(id)) methods.set(id, []);
      methods.get(id).push(method);
    }
  }
  const learnable = [...methods].map(([move, methods]) => ({ move, methods }));
  const speciesAbilities = [
    ...body
      .match(/\.abilities\s*=\s*\{([^}]+)\}/)[1]
      .matchAll(/ABILITY_(\w+)/g),
  ]
    .map(([, token]) => token)
    .filter((token) => token !== "NONE")
    .map((token) => dex.abilities.get(key(token)));
  if (!speciesAbilities.length || speciesAbilities.some((a) => !a.exists))
    throw Error(`Invalid Emerald ability for ${s.name}`);
  for (const a of speciesAbilities)
    abilities[a.id] = { id: a.id, name: a.name };
  const evolutions = (evoBlocks[k] || []).map((e) => {
    const target = all.get(e.target);
    if (!target) throw Error(`Unknown evolution ${e.target}`);
    if (e.parameter.match(/stone|coat|scale|rock/)) {
      const item = dex.items.get(key(e.parameter));
      items[item.id] = { id: item.id, name: item.name };
    }
    return { ...e, target: target.name, inRoster: !later && target.num <= 151 };
  });
  const slug =
    s.name === "Nidoran♀"
      ? "nidoran-f"
      : s.name === "Nidoran♂"
        ? "nidoran-m"
        : s.name === "Mr. Mime"
          ? "mr-mime"
          : s.id;
  pokemon[s.id] = {
    id: s.id,
    name: s.name,
    number: s.num,
    types: [
      ...new Set(
        [
          ...body.match(/\.types\s*=\s*\{([^}]+)\}/)[1].matchAll(/TYPE_(\w+)/g),
        ].map(([, type]) => typeName(type)),
      ),
    ],
    baseStats: Object.fromEntries(
      Object.entries(statFields).map(([id, field]) => [
        id,
        num("base" + field),
      ]),
    ),
    evYield: Object.fromEntries(
      Object.entries(statFields).map(([id, field]) => [
        id,
        num("evYield_" + field),
      ]),
    ),
    abilities: [...new Set(speciesAbilities.map((a) => a.name))],
    height: s.heightm,
    weight: s.weightkg,
    catchRate: num("catchRate"),
    genderThreshold,
    baseExperience: num("expYield"),
    baseFriendship: num("friendship"),
    growthRate: body
      .match(/\.growthRate\s*=\s*GROWTH_(\w+)/)?.[1]
      .toLowerCase(),
    levelUp,
    gen3Learnable: learnable,
    evolutions,
    reference: `https://pokemondb.net/pokedex/${slug}`,
    learnsetReference: `https://pokemondb.net/pokedex/${slug}/moves/3`,
  };
}
for (const name of [
  "Poke Ball",
  "Great Ball",
  "Ultra Ball",
  "Potion",
  "Super Potion",
  "Rare Candy",
]) {
  const item = dex.items.get(name);
  if (item.exists) items[item.id] = { id: item.id, name: item.name };
}
for (const entry of Object.values(pokemon)) {
  for (const field of ["catchRate", "baseExperience", "baseFriendship"]) {
    if (!Number.isInteger(entry[field]))
      throw Error(`Invalid ${field} for ${entry.name}`);
  }
}
const itemPath = "src/data/items.h";
const itemInput = execFileSync("git", ["show", `HEAD:${itemPath}`], {
  cwd: source,
  encoding: "utf8",
});
for (const [, token, body] of itemInput.matchAll(
  /\[ITEM_(\w+)\]\s*=\s*\{\n([\s\S]*?)\n    \},/g,
)) {
  const name = body.match(/\.name\s*=\s*_\("([^"]+)"\)/)?.[1];
  if (!name || name.includes("?") || token === "NONE") continue;
  const id = key(token);
  items[id] = {
    id,
    name,
    price: Number(body.match(/\.price\s*=\s*(\d+)/)?.[1] || 0),
    pocket: body.match(/\.pocket\s*=\s*POCKET_(\w+)/)?.[1].toLowerCase(),
  };
}
const catalog = {
  schema: 1,
  rules: "emerald",
  generation: 3,
  roster: later ? `national-${rangeFrom}-${rangeTo}` : "national-1-151",
  levelCap: 100,
  provenance: {
    reference: "https://pokemondb.net/",
    referencePolicy: "https://pokemondb.net/about",
    referenceCoverage:
      "Selected facts checked; not a complete Pokémon Database audit or mirror.",
    emeraldRevision: revision,
    inputs: files.map((path, i) => ({
      url: `https://github.com/pret/pokeemerald/blob/${revision}/${path}`,
      sha256: createHash("sha256").update(inputs[i]).digest("hex"),
    })),
    itemSource: {
      url: `https://github.com/pret/pokeemerald/blob/${revision}/${itemPath}`,
      sha256: createHash("sha256").update(itemInput).digest("hex"),
    },
    engine: "@pkmn/sim 0.10.12",
    learnableScope:
      "Emerald level-up, TM/HM, tutor and egg tables. Non-level-up entries describe compatibility.",
  },
  pokemon,
  // The later-region file holds species only; moves and items live in gen3.json.
  ...(later ? { abilities } : { moves, abilities, items }),
};
writeFileSync(
  new URL(`../shared/data/${outName}.json`, import.meta.url),
  JSON.stringify(catalog, null, 2) + "\n",
);
console.log(
  `Catalog: ${Object.keys(pokemon).length} Pokémon, ${Object.keys(moves).length} moves, ${Object.keys(abilities).length} abilities, ${Object.keys(items).length} item records`,
);
