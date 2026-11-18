import { test } from "node:test";
import assert from "node:assert/strict";
import { releasePokemon, storageSlots } from "../shared/storage.js";

const mon = (id, extra = {}) => ({ id, species: "Pidgey", level: 5, ...extra });
const player = () => ({
  party: [mon("a"), mon("b", { heldItem: "oranberry" }), mon("c"), mon("d")],
  teamIds: ["a", "b"],
  items: { oranberry: 1 },
  pokedex: { caught: ["pidgey"] },
});

test("releasing returns held items, keeps the Pokédex and frees box slots", () => {
  const p = player();
  p.boxSlots = storageSlots(p);
  assert.equal(releasePokemon(p, ["b", "c"]), 2);
  assert.deepEqual(p.party.map((c) => c.id), ["a", "d"]);
  assert.deepEqual(p.teamIds, ["a"]);
  assert.equal(p.items.oranberry, 2);
  assert.deepEqual(p.pokedex.caught, ["pidgey"]);
  assert.ok(!p.boxSlots.includes("c"));
  assert.ok(p.boxSlots.includes("d"));
});

test("release keeps the party, the Day Care and expeditions safe", () => {
  assert.throws(() => releasePokemon(player(), ["a", "b"]), /at least one Pokémon in your party/);
  assert.throws(() => releasePokemon(player(), ["a", "b", "c", "d"]), /every Pokémon/);
  assert.throws(() => releasePokemon(player(), []), /Choose Pokémon/);
  assert.throws(() => releasePokemon(player(), ["c", "c"]), /Choose Pokémon/);
  assert.throws(() => releasePokemon(player(), ["zz"]), /owned/);
  const away = player();
  away.idleExpedition = { team: [mon("c")], away: ["c"] };
  assert.throws(() => releasePokemon(away, ["c"]), /expedition/);
  const league = player();
  league.leagueRun = { active: true };
  assert.throws(() => releasePokemon(league, ["b"]), /League run/);
  assert.doesNotThrow(() => releasePokemon(league, ["c"]));
  const full = player();
  full.items.oranberry = 999;
  assert.throws(() => releasePokemon(full, ["b"]), /Make room/);
  assert.equal(full.party.length, 4);
});

test("held items of the same kind are counted together against the Bag limit", () => {
  const p = player();
  p.party[2].heldItem = "oranberry";
  p.items.oranberry = 998;
  assert.throws(() => releasePokemon(p, ["b", "c"]), /Make room/);
  assert.equal(p.items.oranberry, 998);
  assert.equal(p.party.length, 4);
  p.items.oranberry = 997;
  releasePokemon(p, ["b", "c"]);
  assert.equal(p.items.oranberry, 999);
});
