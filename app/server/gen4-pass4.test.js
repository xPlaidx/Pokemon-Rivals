import { grantRegionHMs } from "../shared/items.js";
import { canLearnTM } from "../shared/mart.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import { speciesData, catalog } from "../shared/game-data.js";
import { levelUpEvolution, evolutionFor } from "../shared/pokemon-growth.js";
import { tradeEvolution } from "../shared/trades.js";
import { speciesAvailable } from "../shared/species-availability.js";
import { baseSpeciesOf, offspringSpecies, inheritedIvs, rewardEggSpecies, BASE_SPECIES } from "../shared/eggs.js";
import { ITEMS } from "../shared/items.js";
import { itemAvailable } from "../shared/region-content.js";
import { ballMultiplier } from "../shared/balls.js";
import { MART } from "../shared/mart-data.js";
import { awardEVs } from "../shared/individuals.js";
import gen4Items from "../shared/data/gen4-items.json" with { type: "json" };

const closed = { name: "QA", party: [], teamIds: [], regionsOpen: ["johto", "hoenn"] };
const open = { ...closed, regionsOpen: ["johto", "hoenn", "sinnoh"] };

test("nothing of Gen 4 is offered before Sinnoh opens", () => {
  assert.equal(speciesData("Magnezone").number, 462);
  assert.equal(Object.keys(catalog.pokemon).length, 493);
  assert.ok(!speciesAvailable(closed, "Turtwig") && speciesAvailable(open, "Turtwig"));
  assert.ok(BASE_SPECIES.includes("Turtwig") && BASE_SPECIES.includes("Snorlax"), "pools hold both; availability gates them");
  assert.ok(!rewardEggSpecies(closed, "rare").includes("Turtwig") && !BASE_SPECIES.includes("Phione"));
  assert.ok(!rewardEggSpecies(closed, "common").some((n) => speciesData(n).number > 386));
  for (const e of gen4Items.items) assert.ok(!itemAvailable(closed, e.id) && itemAvailable(open, e.id), e.id);
});

test("new evolutions of older Pokémon wait for Sinnoh", () => {
  const dusclops = { species: "Dusclops", level: 50, heldItem: "reapercloth", id: "a" };
  assert.equal(tradeEvolution(dusclops, closed), null);
  assert.equal(tradeEvolution(dusclops, open).target, "Dusknoir");
  assert.equal(evolutionFor(dusclops, "linking_cord", open).target, "Dusknoir");
  const togetic = { species: "Togetic", level: 20, id: "b" };
  assert.equal(evolutionFor(togetic, "shiny_stone", closed), undefined);
  assert.equal(evolutionFor(togetic, "shiny_stone", open).target, "Togekiss");
  const kirlia = { species: "Kirlia", level: 40, gender: "M", id: "c" };
  assert.equal(evolutionFor(kirlia, "dawn_stone", open).target, "Gallade");
  assert.equal(evolutionFor({ ...kirlia, gender: "F" }, "dawn_stone", open), undefined);
  const piloswine = { species: "Piloswine", level: 50, moveIds: ["ancientpower"], id: "d" };
  assert.equal(levelUpEvolution(piloswine, 12, closed), undefined);
  assert.equal(levelUpEvolution(piloswine, 12, open).target, "Mamoswine");
  const sneasel = { species: "Sneasel", level: 30, heldItem: "razorclaw", id: "e" };
  assert.equal(levelUpEvolution(sneasel, 23, open).target, "Weavile");
  assert.equal(levelUpEvolution(sneasel, 12, open), undefined);
  // An older evolution is unchanged either way.
  assert.equal(levelUpEvolution({ species: "Magnemite", level: 30 }, 12, closed).target, "Magneton");
});

test("babies need their incense, and share their family", () => {
  assert.equal(baseSpeciesOf("Blissey"), "Chansey");
  assert.equal(baseSpeciesOf("Happiny"), "Chansey");
  const mum = { id: "m", species: "Snorlax", gender: "F" }, dad = { id: "d", species: "Snorlax", gender: "M" };
  assert.equal(offspringSpecies(mum, dad), "Snorlax");
  assert.equal(offspringSpecies({ ...mum, heldItem: "fullincense" }, dad), "Munchlax");
});

test("every Gen 4 held item is known to the battle engine and the Mart", () => {
  const dex = Dex.forGen(4);
  for (const e of gen4Items.items) {
    assert.ok(ITEMS[e.id] && MART[e.id], e.id);
    if (!["stone", "ball"].includes(e.group) && !e.valuable) assert.ok(dex.items.get(ITEMS[e.id].name).exists, e.name);
  }
});

test("Dusk and Quick Balls, and power items", () => {
  assert.equal(ballMultiplier("duskball", { dark: true }), 35);
  assert.equal(ballMultiplier("quickball", { turns: 0 }), 40);
  assert.equal(ballMultiplier("quickball", { turns: 2 }), 10);
  const p = { party: [{ id: "a", species: "Pidgey", heldItem: "powerbracer" }] };
  awardEVs(p, "Rattata", ["a"]);
  assert.equal(p.party[0].evs.atk, 4);
  assert.equal(p.party[0].evs.spe, 1);
  const x = { heldItem: "poweranklet", ivs: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 31 } }, y = { ivs: { hp: 2, atk: 2, def: 2, spa: 2, spd: 2, spe: 2 } };
  for (let i = 0; i < 20; i++) {
    const got = inheritedIvs(x, y, Math.random);
    assert.equal(got.spe, 31);
    assert.equal(Object.keys(got).length, 3);
  }
});

test("the Mart, Oak's Lab and builds show nothing of Gen 4 before Sinnoh", async () => {
  const { martView } = await import("../shared/mart.js");
  const { projectsFor } = await import("../shared/items.js");
  const { buildsFor } = await import("../shared/build-advice.js");
  const p = { name: "QA", party: [], teamIds: [], items: {}, badges: [], regionsOpen: ["johto", "hoenn"], trainer: { xp: 0 }, money: 0 };
  const shown = JSON.stringify(martView(p));
  for (const e of gen4Items.items) assert.ok(!shown.includes(`"${e.id}"`), e.id);
  assert.ok(!projectsFor(p).some((g) => g.region === "sinnoh"));
  assert.deepEqual(buildsFor("Magnemite").finals, ["Magneton"]);
});

test("Platinum's TMs and two HMs belong to Sinnoh and teach their moves", () => {
  const closed = { regionsOpen: ["johto", "hoenn"], badges: ["relic", "icicle"], items: {} };
  const open = { regionsOpen: ["johto", "hoenn", "sinnoh"], badges: ["relic", "icicle"], items: {} };
  assert.ok(!itemAvailable(closed, "tm51") && itemAvailable(open, "tm92"));
  assert.ok(!grantRegionHMs(closed).includes("hm_defog"));
  assert.deepEqual(grantRegionHMs(open).filter((id) => id.startsWith("hm_")).sort(), ["hm_defog", "hm_rockclimb"].concat(open.items.hm_whirlpool ? ["hm_whirlpool"] : []).sort());
  for (const [id, species] of [["tm51", "Staraptor"], ["tm89", "Staraptor"], ["hm_defog", "Staraptor"], ["hm_rockclimb", "Bibarel"], ["tm92", "Bronzong"]])
    assert.ok(canLearnTM(species, id), `${species} ${id}`);
  for (let n = 51; n <= 92; n++) assert.ok(ITEMS[`tm${n}`].move && MART[`tm${n}`].project.startsWith("stm"), `tm${n}`);
});

test("older species carry Platinum's items in Sinnoh and Emerald's elsewhere", async () => {
  const { wildHeldTable } = await import("../shared/wild-held.js");
  assert.deepEqual(wildHeldTable("Chansey").map((s) => s.item), ["luckyegg"]);
  assert.deepEqual(wildHeldTable("Chansey", "sinnoh").map((s) => s.item), ["ovalstone", "luckyegg"]);
  assert.deepEqual(wildHeldTable("Chansey", "hoenn"), wildHeldTable("Chansey"));
});

test("no two items share a name, so two HMs never carry the same number", () => {
  const names = Object.values(ITEMS).map((i) => i.name);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
  const numbers = Object.values(ITEMS).filter((i) => i.kind === "hm").map((i) => i.name.match(/^HM(\d+)/)?.[1]).filter(Boolean);
  assert.equal(new Set(numbers).size, numbers.length);
});
