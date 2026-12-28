import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../shared/game-data.js";
import later from "../shared/data/gen3-later.json" with { type: "json" };

// Johto and Hoenn species are not in the live catalog yet; load them here to prove the evolution rules work
// once the region opens.
let growth, trades, eggs;
before(async () => {
  Object.assign(catalog.pokemon, later.pokemon);
  growth = await import("../shared/pokemon-growth.js");
  trades = await import("../shared/trades.js");
  eggs = await import("../shared/eggs.js");
});
const mon = (species, extra = {}) => ({ species, level: 30, friendship: 70, nature: "Hardy", ...extra });

describe("level-up evolutions from the later regions", () => {
  it("evolves by level", () => {
    assert.equal(growth.levelUpEvolution(mon("Chikorita", { level: 15 })), undefined);
    assert.equal(growth.levelUpEvolution(mon("Chikorita", { level: 16 })).target, "Bayleef");
  });
  it("needs 220 friendship for Golbat, Togepi, the baby Pokémon and Eevee", () => {
    for (const [from, to] of [["Golbat", "Crobat"], ["Togepi", "Togetic"], ["Pichu", "Pikachu"], ["Cleffa", "Clefairy"], ["Igglybuff", "Jigglypuff"]]) {
      assert.equal(growth.levelUpEvolution(mon(from, { friendship: 219 })), undefined, from);
      assert.equal(growth.levelUpEvolution(mon(from, { friendship: 220 })).target, to, from);
    }
  });
  it("evolves Eevee into Espeon by day and Umbreon at night", () => {
    assert.equal(growth.levelUpEvolution(mon("Eevee", { friendship: 220 }), 14).target, "Espeon");
    assert.equal(growth.levelUpEvolution(mon("Eevee", { friendship: 220 }), 22).target, "Umbreon");
    assert.equal(growth.levelUpEvolution(mon("Eevee", { friendship: 100 }), 14), undefined);
  });
  it("splits Tyrogue by Attack against Defense at level 20", () => {
    assert.equal(growth.levelUpEvolution(mon("Tyrogue", { level: 19 })), undefined);
    assert.equal(growth.levelUpEvolution(mon("Tyrogue", { level: 20, nature: "Adamant" })).target, "Hitmonlee");
    assert.equal(growth.levelUpEvolution(mon("Tyrogue", { level: 20, nature: "Bold" })).target, "Hitmonchan");
  });
  it("evolves on a level-up in play", () => {
    const c = mon("Chikorita", { level: 15, xp: 0, ivs: {}, evs: {} });
    const events = [];
    growth.gainExperience({ simulated: true, trainerBattles: { rival: { done: ["champion"] } }, pokedex: { seen: [], caught: [] } }, c, 99999, events, 1);
    assert.ok(["Bayleef", "Meganium"].includes(c.species));
    assert.ok(events.length >= 1);
  });
});

describe("item and trade evolutions from the later regions", () => {
  it("uses the Sun Stone on Sunkern and Gloom", () => {
    assert.equal(growth.evolutionFor(mon("Sunkern"), "sun_stone").target, "Sunflora");
    assert.equal(growth.evolutionFor(mon("Gloom"), "sun_stone").target, "Bellossom");
  });
  it("trades Pokémon that hold the right item", () => {
    assert.equal(trades.tradeEvolution(mon("Onix", { heldItem: "metal_coat" })).target, "Steelix");
    assert.equal(trades.tradeEvolution(mon("Scyther", { heldItem: "metal_coat" })).target, "Scizor");
    assert.equal(trades.tradeEvolution(mon("Seadra", { heldItem: "dragon_scale" })).target, "Kingdra");
    assert.equal(trades.tradeEvolution(mon("Slowpoke", { heldItem: "kings_rock" })).target, "Slowking");
    assert.equal(trades.tradeEvolution(mon("Porygon", { heldItem: "up_grade" })).target, "Porygon2");
    assert.equal(trades.tradeEvolution(mon("Onix", { heldItem: "kings_rock" })), null);
  });
});

describe("baby Pokémon hatch from eggs", () => {
  it("makes Pichu, Cleffa and Igglybuff the first stage of their families", () => {
    assert.equal(eggs.baseSpeciesOf("Pikachu"), "Pichu");
    assert.equal(eggs.baseSpeciesOf("Raichu"), "Pichu");
    assert.equal(eggs.baseSpeciesOf("Clefable"), "Cleffa");
    assert.equal(eggs.baseSpeciesOf("Wigglytuff"), "Igglybuff");
    assert.ok(eggs.BASE_SPECIES.includes("Togepi") || eggs.BASE_SPECIES.includes("Pichu"));
  });
});
