import test from "node:test";
import assert from "node:assert/strict";
import { buildsFor, buildAdvice, fitFor, finalForms, learnableMoves, rulesBuilds, MAX_BUILDS } from "../shared/build-advice.js";
import { catalog, speciesData } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import competitive from "../shared/data/competitive-sets.json" with { type: "json" };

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
  // Gen 4's own species get their builds with Sinnoh.
  for (const id of Object.keys(catalog.pokemon).filter((id) => speciesData(id).number <= 386)) {
    const name = speciesData(id).name;
    const { builds } = buildsFor(name);
    assert.ok(builds.length <= MAX_BUILDS, name);
    if (!builds.length) empty.push(name);
    for (const b of builds) {
      const legal = learnableMoves(b.form);
      assert.ok(b.moves.length >= 1 && b.moves.length <= 4, `${name} ${b.name} has moves`);
      assert.equal(new Set(b.moves).size, b.moves.length, `${name} ${b.name} repeats no move`);
      for (const m of [...b.moves, ...(b.alternatives || [])]) assert.ok(legal.has(m) && catalog.moves[m], `${b.form} can learn ${m}`);
      assert.ok(!b.item || ITEMS[b.item], `${name} item ${b.item}`);
      assert.ok(!b.ability || speciesData(b.form).abilities.includes(b.ability), `${name} ability ${b.ability}`);
      assert.ok(Object.values(b.evs).reduce((n, v) => n + v, 0) <= 510, `${name} EV total`);
    }
  }
  assert.ok(empty.length <= 2, `without a build: ${empty.join(", ")}`);
});

test("Smogon's sets are used where they exist, with moves the split stranded swapped out and named", () => {
  const alakazam = buildsFor("Alakazam").builds;
  assert.ok(alakazam.every((b) => b.source.startsWith("Smogon")));
  const calm = alakazam.find((b) => b.moves.includes("calmmind"));
  assert.ok(!calm.moves.includes("firepunch") && !calm.moves.includes("thunderpunch"), "the punches are physical now");
  assert.match(calm.note, /Fire Punch →/);
  // Gyarados' physical set: Hidden Power is special now, Waterfall became physical.
  const gyarados = buildsFor("Gyarados").builds[0];
  assert.ok(gyarados.moves.includes("waterfall") && !gyarados.moves.includes("hiddenpower"));
  assert.ok(Object.keys(competitive.species).length > 250);
});

test("rule-based builds weigh the right stat, skip weak filler and cover more than one type", () => {
  for (const id of Object.keys(catalog.pokemon)) {
    const data = speciesData(id);
    if (finalForms(data.name)[0] !== data.name) continue;
    for (const b of rulesBuilds(data.name)) {
      if (b.kind !== "physical" && b.kind !== "special") continue;
      const category = b.kind === "physical" ? "Physical" : "Special";
      const attacks = b.moves.filter((m) => catalog.moves[m].category !== "Status");
      assert.ok(attacks.every((m) => catalog.moves[m].category === category), `${data.name} ${b.name} ${b.moves}`);
      assert.ok(!b.moves.includes("rest"), `${data.name} attacker does not rest`);
    }
  }
  const golem = rulesBuilds("Golem").find((b) => b.kind === "physical");
  assert.ok(new Set(golem.moves.map((m) => catalog.moves[m].type)).size >= 3);
});

test("a fitting Gengar scores Great and a mismatched one scores Poor, with reasons", () => {
  const build = buildsFor("Gengar").builds.find((b) => b.category === "Special");
  const good = fitFor(mon("Gengar", { nature: "Timid", ivs: { hp: 31, atk: 5, def: 20, spa: 31, spd: 20, spe: 31 }, evs: { spa: 252, spe: 252, hp: 4 }, moves: ["shadowball", "thunderbolt", "icepunch", "hypnosis"].map((id) => ({ id })) }), build);
  assert.equal(good.grade, "Great fit");
  const bad = fitFor(mon("Gengar", { nature: "Brave", ivs: { hp: 10, atk: 31, def: 10, spa: 4, spd: 10, spe: 4 }, evs: { atk: 252, hp: 252 }, moves: ["tackle", "bodyslam", "hypnosis"].map((id) => ({ id })) }), build);
  assert.equal(bad.grade, "Poor fit");
  assert.ok(bad.reasons.some((r) => /lowers Speed/.test(r.text)));
  assert.ok(good.score > bad.score + 40);
});

test("physical moves on a special build count against it, and a Nature that lowers the build's stat is called out", () => {
  const build = buildsFor("Gengar").builds.find((b) => b.category === "Special");
  const wrong = fitFor(mon("Gengar", { nature: "Timid", evs: { spa: 252, spe: 252 }, moves: ["bodyslam", "brickbreak", "doubleedge", "hypnosis"].map((id) => ({ id })) }), build);
  assert.ok(wrong.reasons.some((r) => /other attacking stat/.test(r.text)));
  assert.ok(buildAdvice(mon("Alakazam", { nature: "Adamant" })).builds[0].fit.reasons.some((r) => /lowers Sp. Atk/.test(r.text)));
});
