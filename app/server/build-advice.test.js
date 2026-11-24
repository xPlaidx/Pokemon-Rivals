import test from "node:test";
import assert from "node:assert/strict";
import { buildsFor, buildAdvice, fitFor, finalForms, learnableMoves, CURATED, MAX_BUILDS } from "../shared/build-advice.js";
import { catalog, speciesData } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";

const mon = (species, extra = {}) => ({ species, nature: "Hardy", ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 }, evs: {}, moves: [], ...extra });

test("an unevolved Pokémon is judged by what it grows into, and Eevee shows several Eeveelutions", () => {
  assert.deepEqual(finalForms("Charmander"), ["Charizard"]);
  assert.deepEqual(finalForms("Gengar"), ["Gengar"]);
  assert.ok(finalForms("Eevee").length >= 3);
  const a = buildAdvice(mon("Charmander"));
  assert.match(a.note, /Charizard/);
  assert.ok(a.builds.every((b) => b.form === "Charizard"));
  assert.equal(buildAdvice(mon("Gengar")).note, null);
  const eevee = buildsFor("Eevee");
  assert.ok(new Set(eevee.builds.map((b) => b.form)).size >= 2, "different forms show up");
});

test("every Pokémon gets at most three builds made only of moves it can learn, with real items and abilities", () => {
  let empty = [];
  for (const id of Object.keys(catalog.pokemon)) {
    const name = speciesData(id).name;
    const { builds } = buildsFor(name);
    assert.ok(builds.length <= MAX_BUILDS, name);
    if (!builds.length) empty.push(name);
    for (const b of builds) {
      const legal = learnableMoves(b.form);
      assert.ok(b.moves.length >= 2, `${name} ${b.name} has moves`);
      for (const m of b.moves) assert.ok(legal.has(m) && catalog.moves[m], `${b.form} can learn ${m}`);
      assert.ok(!b.item || ITEMS[b.item], `${name} item ${b.item}`);
      assert.ok(Object.values(b.evs).reduce((n, v) => n + v, 0) <= 510, `${name} EV total`);
      assert.ok(b.natures.length >= 1);
    }
  }
  // Pokémon whose moves are not an attack, a wall or a sweep (Ditto only Transforms; Unown, Wobbuffet, Wynaut and Smeargle have no real set).
  assert.deepEqual(empty.sort(), ["Ditto", "Smeargle", "Unown", "Wobbuffet", "Wynaut"]);
});

test("hand-picked builds only use moves, items and abilities the Pokémon really has", () => {
  for (const [id, list] of Object.entries(CURATED)) {
    const data = speciesData(id);
    const legal = learnableMoves(data.name);
    for (const b of list) {
      for (const m of b.moves) assert.ok(legal.has(m), `${id} can learn ${m}`);
      assert.ok(ITEMS[b.item], `${id} item ${b.item}`);
      assert.ok(data.abilities.includes(b.ability), `${id} ability ${b.ability}`);
    }
  }
});

test("a fitting Gengar scores Great and a mismatched one scores Poor, with reasons", () => {
  const build = buildsFor("Gengar").builds[0];
  const good = fitFor(mon("Gengar", { nature: "Timid", ivs: { hp: 31, atk: 5, def: 20, spa: 31, spd: 20, spe: 31 }, evs: { spa: 252, spe: 252, hp: 4 }, moves: ["shadowball", "thunderbolt", "icepunch", "hypnosis"].map((id) => ({ id })) }), build);
  assert.equal(good.grade, "Great fit");
  const bad = fitFor(mon("Gengar", { nature: "Brave", ivs: { hp: 10, atk: 31, def: 10, spa: 4, spd: 10, spe: 4 }, evs: { atk: 252, hp: 252 }, moves: ["tackle", "bodyslam", "hypnosis"].map((id) => ({ id })) }), build);
  assert.equal(bad.grade, "Poor fit");
  assert.ok(bad.reasons.some((r) => /lowers Speed/.test(r.text)));
  assert.ok(good.score > bad.score + 40);
});

test("physical moves on a special build count against it, and a Nature that lowers the build's stat is called out", () => {
  const build = buildsFor("Gengar").builds[0];
  const wrong = fitFor(mon("Gengar", { nature: "Timid", evs: { spa: 252, spe: 252 }, moves: ["bodyslam", "brickbreak", "doubleedge", "hypnosis"].map((id) => ({ id })) }), build);
  assert.ok(wrong.reasons.some((r) => /other attacking stat/.test(r.text)));
  assert.ok(buildAdvice(mon("Alakazam", { nature: "Adamant" })).builds[0].fit.reasons.some((r) => /lowers Sp. Atk/.test(r.text)));
});
