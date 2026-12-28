import test from "node:test";
import assert from "node:assert/strict";
import "../shared/move-split.js";
import { saveBuild, deleteBuild, saveBuildTeam, deleteBuildTeam, applyBuild, pickBuilds, pruneBuilds, effectiveItem, buildMovePool } from "../shared/builds.js";
import { startTowerRun, towerPlayerTeam, towerEntryProblem, towerOf } from "../shared/battle-tower.js";
import { startHallRun, hallOf, hallBattleSetup, beginHallBattle } from "../shared/frontier-facilities.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { randomTraits } from "../shared/individuals.js";

const mon = (id, species, extra = {}) => ({ id, species, level: 30, xp: 0, ...randomTraits(species, (n) => Math.floor(Math.random() * n)), ...extra });
const toSet = (c) => ({ rivalsId: c.id, name: c.species, species: c.species, level: c.level, moves: c.moveIds || ["tackle"], item: c.heldItem || "" });
const player = (extra = {}) => ({
  name: "T", items: { leftovers: 1, liechiberry: 1 }, tickets: 5, simulated: false, regionsOpen: [], badges: [], money: 0,
  trainerBattles: { rival: { done: ["champion"] } },
  party: [mon("a", "Pikachu", { heldItem: "leftovers" }), mon("b", "Bulbasaur"), mon("c", "Squirtle"), mon("d", "Pikachu")], ...extra,
});
const moves = (p, id) => buildMovePool(p.party.find((c) => c.id === id)).slice(0, 2);

test("a build stores an item and moves and checks both", () => {
  const p = player();
  const b = saveBuild(p, { pokemonId: "a", name: "Sweeper", item: "liechiberry", moves: moves(p, "a") });
  assert.equal(b.item, "liechiberry");
  assert.deepEqual(b.moves, moves(p, "a"));
  assert.throws(() => saveBuild(p, { pokemonId: "a", item: "masterball", moves: moves(p, "a") }), /held item you own/);
  assert.throws(() => saveBuild(p, { pokemonId: "a", item: "cheriberry", moves: moves(p, "a") }), /held item you own/);
  assert.throws(() => saveBuild(p, { pokemonId: "a", moves: ["hyperbeam"] }), /currently available/);
  assert.deepEqual(saveBuild(p, { pokemonId: "a", moves: [] }).moves, []);
  assert.throws(() => saveBuild(p, { pokemonId: "zzz", moves: ["tackle"] }), /collection/);
  // The item can be one a Pokémon already holds: owning it once is enough.
  assert.doesNotThrow(() => saveBuild(p, { pokemonId: "b", item: "leftovers", moves: moves(p, "b") }));
});

test("a build changes only a copy: the real Pokémon and the Bag stay as they are", () => {
  const p = player();
  const before = JSON.stringify(p.party.find((c) => c.id === "a"));
  const bag = JSON.stringify(p.items);
  const b = saveBuild(p, { pokemonId: "a", name: "Berry", item: "liechiberry", moves: moves(p, "a") });
  const worn = applyBuild(p, p.party.find((c) => c.id === "a"), b.id);
  assert.equal(worn.heldItem, "liechiberry");
  assert.deepEqual(worn.moveIds, b.moves);
  assert.equal(JSON.stringify(p.party.find((c) => c.id === "a")), before);
  assert.equal(JSON.stringify(p.items), bag);
  // Unknown ids and another Pokémon's build leave the Pokémon as it is.
  assert.equal(applyBuild(p, p.party[1], b.id), p.party[1]);
  assert.equal(applyBuild(p, p.party[0], "nope"), p.party[0]);
  assert.equal(effectiveItem(p, p.party[0], null), "leftovers");
  assert.equal(effectiveItem(p, p.party[0], b.id), "liechiberry");
});

test("deleting a build and pruning released Pokémon keep teams tidy", () => {
  const p = player();
  const b = saveBuild(p, { pokemonId: "a", name: "One", moves: moves(p, "a") });
  const t = saveBuildTeam(p, { name: "Squad", slots: [{ pokemonId: "a", buildId: b.id }, { pokemonId: "b", buildId: null }] });
  assert.throws(() => saveBuildTeam(p, { name: "Bad", slots: [{ pokemonId: "b", buildId: b.id }] }), /does not belong/);
  assert.throws(() => saveBuildTeam(p, { name: "Dup", slots: [{ pokemonId: "a" }, { pokemonId: "a" }] }), /once/);
  assert.throws(() => saveBuildTeam(p, { name: "Big", slots: ["a", "b", "c", "d", "e", "f", "g"].map((pokemonId) => ({ pokemonId })) }), /1 to 6/);
  deleteBuild(p, b.id);
  assert.equal(p.buildTeams[0].slots[0].buildId, null);
  const b2 = saveBuild(p, { pokemonId: "a", name: "Two", moves: moves(p, "a") });
  p.buildTeams[0].slots[0].buildId = b2.id;
  p.party = p.party.filter((c) => c.id !== "a"); // released
  pruneBuilds(p);
  assert.equal(p.builds.length, 0);
  assert.deepEqual(p.buildTeams[0].slots.map((s) => s.pokemonId), ["b"]);
  deleteBuildTeam(p, t.id);
  assert.equal(p.buildTeams.length, 0);
});

test("a saved Competitive Team keeps all six slots, including the sixth build", () => {
  const p = player();
  p.party.push(mon("e", "Eevee"), mon("f", "Dratini"));
  const preset = saveBuild(p, { pokemonId: "f", moves: moves(p, "f") });
  const slots = p.party.map(({id}) => ({pokemonId: id, buildId: id === "f" ? preset.id : null}));
  const saved = saveBuildTeam(p, {name:"Full roster", slots});
  assert.deepEqual(saved.slots, slots);
  const reordered = saveBuildTeam(p, {id:saved.id, slots:[...slots].reverse()});
  assert.equal(reordered.name, "Full roster");
  assert.deepEqual(p.buildTeams[0].slots, [...slots].reverse());
  pruneBuilds(p);
  assert.equal(p.buildTeams[0].slots.length, 6);
});

test("pickBuilds only accepts builds of the picked Pokémon", () => {
  const p = player();
  const b = saveBuild(p, { pokemonId: "a", moves: moves(p, "a") });
  assert.deepEqual(pickBuilds(p, ["a", "b"], { a: b.id, b: null }), { a: b.id });
  assert.throws(() => pickBuilds(p, ["b"], { a: b.id }), /not on the team/);
  assert.throws(() => pickBuilds(p, ["b"], { b: b.id }), /no longer exists/);
  const empty = saveBuild(p,{pokemonId:"a",name:"Incomplete",moves:[]});
  assert.throws(()=>pickBuilds(p,["a"],{a:empty.id}),/Add at least one move/);
  const fixed=saveBuild(p,{id:empty.id,pokemonId:"a",moves:moves(p,"a")});
  assert.deepEqual(pickBuilds(p,["a"],{a:fixed.id}),{a:fixed.id});
});

test("the Tower wears a build for the streak and never touches the Pokémon", () => {
  const p = player();
  const b = saveBuild(p, { pokemonId: "b", name: "Berry", item: "liechiberry", moves: moves(p, "b") });
  // Without builds, two Pokémon holding the same item cannot go together; with a build the item clause uses what is worn.
  p.party[1].heldItem = "leftovers"; p.items.leftovers = 0;
  assert.match(towerEntryProblem(p, ["a", "b", "c"]), /same item/);
  assert.equal(towerEntryProblem(p, ["a", "b", "c"], Date.now(), { b: b.id }), null);
  startTowerRun(p, ["a", "b", "c"], 1, Date.now(), { b: b.id });
  const run = towerOf(p).run;
  assert.deepEqual(run.team.map((m) => m.build), [undefined, b.id, undefined]);
  const team = towerPlayerTeam(p, run, toSet);
  assert.equal(team[1].item, "liechiberry");
  assert.deepEqual(team[1].moves, b.moves);
  assert.equal(team[0].item, "leftovers");
  assert.equal(p.party[1].heldItem, "leftovers");
  assert.equal(p.party[1].moveIds, undefined);
  assert.throws(() => startTowerRun(player(), ["a", "b", "c"], 1, Date.now(), { b: "nope" }), /no longer exists/);
});

test("the Hall wears a build too", () => {
  const p = player();
  const b = saveBuild(p, { pokemonId: "a", item: "liechiberry", moves: moves(p, "a") });
  startHallRun(p, ["a"], 1, Date.now(), { a: b.id });
  assert.equal(hallOf(p).run.team[0].build, b.id);
});

test("battle-only held items resolve Tower conflicts without changing builds or Pokémon", () => {
  const p = player();
  const build = saveBuild(p, { pokemonId: "b", item: "leftovers", moves: moves(p, "b") });
  const choices = { b: { buildId: build.id, item: "liechiberry" } };
  assert.equal(towerEntryProblem(p, ["a", "b", "c"], Date.now(), choices), null);
  startTowerRun(p, ["a", "b", "c"], 1, Date.now(), choices);
  const team = towerPlayerTeam(p, towerOf(p).run, toSet);
  assert.equal(team[1].item, "liechiberry");
  assert.deepEqual(team[1].moves, build.moves);
  assert.equal(build.item, "leftovers");
  assert.equal(p.party[1].heldItem, undefined);
  assert.equal(applyBuild(p, p.party[0], pickBuilds(p, ["a"], { a: { buildId: null, item: null } }).a).heldItem, null);
  assert.throws(() => pickBuilds(p, ["a"], { a: { buildId: null, item: "masterball" } }), /held item you own/);
  assert.throws(() => pickBuilds(p, ["a"], { a: { buildId: build.id, item: null } }), /no longer exists/);
});
