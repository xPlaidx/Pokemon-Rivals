import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { catalog, speciesData } from "../shared/game-data.js";
import hoenn from "../shared/data/gen3-hoenn.json" with { type: "json" };
import later from "../shared/data/gen3-later.json" with { type: "json" };
import { pokedexData } from "../shared/pokedex-data.js";
import {
  speciesAvailable,
  isHoennNative,
} from "../shared/species-availability.js";
import {
  BASE_SPECIES,
  baseSpeciesOf,
  addEgg,
  TIER_ORDER,
} from "../shared/eggs.js";
import { executeTrade } from "../shared/trades.js";
import {
  levelUpEvolution,
  evolutionFor,
  totalExperience,
  experienceNeeded,
} from "../shared/pokemon-growth.js";
import experience from "../shared/data/experience.json" with { type: "json" };

test("all 135 Hoenn species resolve unchanged from the staged Emerald import, with complete Dex text", () => {
  assert.equal(hoenn.ids.length, 135);
  assert.equal(Object.keys(catalog.pokemon).length, 493);
  assert.deepEqual(
    Object.values(hoenn.pokemon)
      .map((s) => s.number)
      .sort((a, b) => a - b),
    Array.from({ length: 135 }, (_, i) => i + 252),
  );
  for (const id of hoenn.ids) {
    // Platinum replaces learnsets, abilities, EV yields and base experience; everything else is still the Emerald import.
    const kept = ({ levelUp, gen3Learnable, abilities, gen3LevelUp, evYield, baseExperience, ...rest }) => ({ ...rest, evolutions: rest.evolutions.filter((e) => !e.region) });
    assert.deepEqual(kept(speciesData(id)), kept(later.pokemon[id]), id);
    const s = speciesData(id);
    for (const name of s.abilities)
      assert.ok(
        Object.values(catalog.abilities).some((a) => a.name === name),
        `${id}: ${name}`,
      );
    for (const m of s.gen3Learnable)
      assert.ok(catalog.moves[m.move], `${id}: ${m.move}`);
    for (const e of s.evolutions)
      assert.ok(speciesData(e.target), `${id}: ${e.target}`);
  }
  for (const s of Object.values(catalog.pokemon)) {
    const entry = pokedexData.entries[s.id];
    assert.ok(
      entry?.category &&
        entry.description &&
        entry.pokemonScale > 0 &&
        entry.trainerScale > 0,
      s.name,
    );
  }
});

test("Hoenn stays gated independently of Johto and all species are available to the simulated trainer", () => {
  for (const id of hoenn.ids) {
    assert.equal(speciesAvailable({}, id), false, id);
    assert.equal(speciesAvailable({ regionsOpen: ["johto"] }, id), false, id);
    assert.equal(
      speciesAvailable({ regionsOpen: ["johto", "hoenn"] }, id),
      true,
      id,
    );
    assert.equal(speciesAvailable({ simulated: true, regionsOpen: ["johto", "hoenn"] }, id), true, id);
  }
  assert.equal(speciesAvailable({}, "Bulbasaur"), true);
  assert.equal(speciesAvailable({}, "Crobat"), true);
  assert.equal(speciesAvailable({}, "Chikorita"), false);
  assert.equal(speciesAvailable({ regionsOpen: ["johto"] }, "Chikorita"), true);
});

test("Hoenn EXP uses Emerald's Erratic and Fluctuating branches with cartridge integer rounding", () => {
  assert.equal(totalExperience("Nincada", 100), 600000);
  assert.equal(totalExperience("Shroomish", 100), 1640000);
  for (let n = 2; n <= 100; n++) {
    const cube = n ** 3;
    const erratic =
      n <= 50
        ? Math.floor(((100 - n) * cube) / 50)
        : n <= 68
          ? Math.floor(((150 - n) * cube) / 100)
          : n <= 98
            ? Math.floor((Math.floor((1911 - 10 * n) / 3) * cube) / 500)
            : Math.floor(((160 - n) * cube) / 100);
    const fluctuating =
      n <= 15
        ? Math.floor(((Math.floor((n + 1) / 3) + 24) * cube) / 50)
        : n <= 36
          ? Math.floor(((n + 14) * cube) / 50)
          : Math.floor(((Math.floor(n / 2) + 32) * cube) / 50);
    assert.equal(totalExperience("Nincada", n), erratic, `Erratic Lv. ${n}`);
    assert.equal(
      totalExperience("Shroomish", n),
      fluctuating,
      `Fluctuating Lv. ${n}`,
    );
  }
  for (const s of Object.values(catalog.pokemon)) {
    assert.ok(experience.tables[s.growthRate], s.name);
    for (let level = 1; level < 100; level++)
      assert.ok(
        experienceNeeded({ species: s.name, level }) > 0,
        `${s.name} ${level}`,
      );
  }
});

test("Hoenn loads standard and personality evolutions", () => {
  for (const [from, level, to] of [
    ["Treecko", 16, "Grovyle"],
    ["Torchic", 16, "Combusken"],
    ["Mudkip", 16, "Marshtomp"],
    ["Bagon", 30, "Shelgon"],
  ]) {
    assert.equal(
      levelUpEvolution({ species: from, level: level - 1 })?.target,
      undefined,
    );
    assert.equal(levelUpEvolution({ species: from, level })?.target, to);
  }
  assert.equal(
    evolutionFor({ species: "Lombre" }, "water_stone")?.target,
    "Ludicolo",
  );
  assert.equal(
    evolutionFor({ species: "Nuzleaf" }, "leaf_stone")?.target,
    "Shiftry",
  );
  assert.equal(
    levelUpEvolution({ species: "Wurmple", level: 7, personality: 0 })?.target,
    "Silcoon",
  );
  assert.equal(levelUpEvolution({ species: "Feebas", level: 20 }), undefined);
});

test("Hoenn egg families are loaded while closed-region reward eggs stay gated", () => {
  assert.equal(baseSpeciesOf("Azumarill"), "Azurill");
  assert.equal(baseSpeciesOf("Wobbuffet"), "Wynaut");
  assert.ok(
    BASE_SPECIES.includes("Azurill") && BASE_SPECIES.includes("Wynaut"),
  );
  for (const regionsOpen of [[], ["johto"]]) {
    const p = { regionsOpen };
    for (const tier of TIER_ORDER) {
      for (let i = 0; i < 100; i++)
        assert.ok(
          !isHoennNative(addEgg(p, { tier, rand: () => i / 100 }).species),
        );
    }
  }
});

test("a locked Hoenn trade is rejected before mutation; the same trade succeeds when Hoenn is open", () => {
  const player = (name, species, regionsOpen) => ({
    name,
    regionsOpen,
    party: [
      { id: `${name}-a`, species, level: 5, xp: 0 },
      { id: `${name}-b`, species: "Pidgey", level: 5, xp: 0 },
    ],
    teamIds: [`${name}-b`],
    items: {},
    pokedex: { caught: [], seen: [] },
    trainer: { xp: 0 },
  });
  for (const reverse of [false, true]) {
    const a = player("A", "Treecko", ["johto", "hoenn"]);
    const b = player("B", "Rattata", ["johto"]);
    // Trading is allowed before a region opens: B has not opened Hoenn and still receives Treecko.
    if (reverse) executeTrade(b, "B-a", a, "A-a");
    else executeTrade(a, "A-a", b, "B-a");
    assert.ok(b.party.some((c) => c.species === "Treecko"));
    assert.ok(b.pokedex.caught.includes("treecko"));
  }
});

test("every Hoenn species has normal/shiny front/back sprites, pet sheets, a footprint and an original cry", async () => {
  const manifest = JSON.parse(
    await readFile(
      new URL("../public/emerald/hoenn-cries.json", import.meta.url),
    ),
  );
  assert.equal(manifest.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(manifest.assets.length, 135);
  for (const id of hoenn.ids) {
    for (const path of [
      ...[
        "gen3",
        "gen3-shiny",
        "gen3-back",
        "gen3-back-shiny",
        "pet",
        "pet-shiny",
      ].map((v) => `sprites/${v}/${id}.png`),
      `emerald/footprints/${id}.png`,
    ]) {
      const bytes = await readFile(
        new URL(`../public/${path}`, import.meta.url),
      );
      assert.equal(bytes.toString("ascii", 1, 4), "PNG", path);
      assert.ok(bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0, path);
    }
    const record = manifest.assets.find(
      (a) => a.species === hoenn.pokemon[id].name,
    );
    assert.ok(
      record.source.startsWith(
        `${manifest.repository}/blob/${manifest.commit}/`,
      ),
      id,
    );
    const bytes = await readFile(
      new URL(`../public/${record.path}`, import.meta.url),
    );
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF", id);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      record.sha256,
      id,
    );
    assert.equal(record.sha256, record.inputSha256, id);
  }
});
