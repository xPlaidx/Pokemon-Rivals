import assert from "node:assert/strict";
import { test } from "node:test";
import { Dex } from "@pkmn/sim";
import { rng, towerOpponent } from "../shared/battle-tower.js";
import { catalog, speciesData } from "../shared/game-data.js";
import { towerBuild } from "../shared/tower-builds.js";

const dex = Dex.mod("gen4");
const bySeeds = (species) => Array.from({ length: 32 }, (_, i) => towerBuild(species, rng(i + 1)));
const signature = (moves) => [...moves].sort().join(",");

test("the same Tower species gets different actual movesets, not just different move order", () => {
  for (const species of ["Salamence", "Blastoise", "Garchomp", "Starmie", "Skarmory", "Snorlax"]) {
    const builds = bySeeds(species);
    assert.ok(new Set(builds.map(build => signature(build.moves))).size >= 5, species);
    assert.deepEqual(towerBuild(species, rng(917)), towerBuild(species, rng(917)), species);
  }
  const mence = bySeeds("Salamence");
  assert.ok(mence.some(({ moves }) => moves.includes("outrage")), "Outrage is still available to a Dragon");
  assert.ok(mence.some(({ moves }) => !moves.includes("outrage")), "not every Dragon is an Outrage set");
  assert.ok(mence.some(({ moves }) => moves.includes("dragondance")), "a setup build");
  const skarmory = bySeeds("Skarmory");
  assert.ok(skarmory.some(({ moves }) => moves.includes("roost") && moves.some(m => ["spikes", "stealthrock", "toxic"].includes(m))), "a defensive build");
  assert.ok(skarmory.some(({ moves }) => !moves.includes("roost")), "an offensive alternative");
});

function inheritedEggMoves(species, seen = new Set()) {
  if (seen.has(species.name)) return [];
  seen.add(species.name);
  const parents = Object.values(catalog.pokemon).filter(mon => mon.evolutions?.some(e => e.target === species.name));
  return [
    ...(species.gen3Learnable || []).filter(m => m.methods.includes("egg")).map(m => m.move),
    ...parents.flatMap(p => inheritedEggMoves(p, seen)),
  ];
}
test("ordinary trainer builds have legal moves, usable coverage and fitting Choice Band sets", () => {
  let choice = 0;
  for (let seed = 1; seed <= 24; seed++) {
    for (const floor of [1, 14, 34, 49, 69, 77]) {
      const { team } = towerOpponent({ seed }, floor);
      for (const { species, moves, item, level } of team) {
        const data = speciesData(species);
        const legal = new Set([
          ...data.levelUp.filter(m => m.level <= level).map(m => m.move),
          ...inheritedEggMoves(data),
          ...(data.gen3Learnable || []).filter(m => m.methods.includes("tutor") || m.methods.includes("machine")).map(m => m.move),
        ]);
        assert.equal(level, 50);
        assert.equal(new Set(moves).size, 4, species);
        assert.ok(moves.every(id => legal.has(id) && dex.moves.get(id).exists), `${species}: ${moves}`);
        assert.ok(moves.filter(id => catalog.moves[id].category !== "Status").length >= 2, species);
        if (!data.types.includes("Dragon")) assert.ok(!moves.includes("outrage"), species);
        assert.ok(dex.items.get(item).exists, item);
        if (item === "Choice Band") {
          choice++;
          assert.ok(moves.every(id => dex.moves.get(id).category === "Physical"), species);
        }
      }
    }
  }
  assert.ok(choice > 0, "Choice Band remains available on appropriate builds");
});

test("Anabel retains her original teams and the ordinary floor IV tiers and legal EV cap apply", () => {
  const run = { seed: 2026 };
  const silver = towerOpponent(run, 35);
  const gold = towerOpponent(run, 70);
  assert.deepEqual(silver.team.map(x => x.moves), [
    ["thunderpunch", "firepunch", "icepunch", "disable"],
    ["fireblast", "calmmind", "return", "roar"],
    ["bodyslam", "bellydrum", "yawn", "shadowball"],
  ]);
  assert.deepEqual(gold.team.map(x => x.moves), [
    ["thunderbolt", "calmmind", "reflect", "rest"],
    ["psychic", "calmmind", "recover", "dragonclaw"],
    ["curse", "return", "rest", "shadowball"],
  ]);
  assert.deepEqual(towerOpponent(run, 1).team.map(x => [x.ivs.hp, x.evs.hp]), [[8, 4], [8, 4], [8, 4]]);
  assert.deepEqual(towerOpponent(run, 77).team.map(x => [x.ivs.hp, x.evs.hp]), [[31, 85], [31, 85], [31, 85]]);
});
